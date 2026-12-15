"use client";

import { useEffect, useRef, useState } from "react";
import { RefreshCw, Settings2, X } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { domain } from "@/lib/bff/client";
import { useContextGuard } from "@/lib/bff/use-context-guard";
import { useBackdropDismiss } from "@/components/ui/dismissible-overlay";
import { Toggle } from "@/components/ui/toggle";
import { Button } from "@/components/ui/button";
import styles from "./admin-tests.module.css";

type TestSettings = { revision: number; recalculate_on_test_change: boolean };
const path = "/core/organization/test-settings";

export function AdminTestCalculationSettings() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  if (user?.organization_admin !== true) return null;

  return <>
    <button type="button" className={styles.headerGhostBtn} aria-haspopup="dialog" onClick={() => setOpen(true)}>
      <Settings2 size={16} aria-hidden /> Настройки
    </button>
    {open && <CalculationDialog onClose={() => setOpen(false)} />}
  </>;
}

function CalculationDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [settings, setSettings] = useState<TestSettings | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  const backdrop = useBackdropDismiss<HTMLDialogElement>(busy ? null : onClose);
  useContextGuard(busy);

  useEffect(() => {
    const node = dialog.current;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    node?.showModal();
    return () => {
      node?.close();
      document.body.style.overflow = previous;
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    void domain<TestSettings>(path, { signal }).then(value => {
      if (!signal.aborted) setSettings(value);
    }).catch(err => {
      if (!signal.aborted) setError(err instanceof Error ? err.message : "Не удалось загрузить настройку");
    }).finally(() => {
      if (!signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [reload]);

  const change = async (enabled: boolean) => {
    if (!settings || busy || loading) return;
    setBusy(true);
    setError("");
    try {
      setSettings(await domain<TestSettings>(path, {
        method: "PUT",
        body: JSON.stringify({ expected_revision: settings.revision, recalculate_on_test_change: enabled }),
      }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Настройка не сохранена");
    } finally {
      setBusy(false);
    }
  };

  return <dialog ref={dialog} className={styles.calculationDialog} aria-labelledby="test-settings-title"
    onCancel={event => { event.preventDefault(); if (!busy) onClose(); }} {...backdrop}>
    <div className={styles.calculationBody}>
      <header>
        <h2 id="test-settings-title">Настройки тестов</h2>
        <button type="button" aria-label="Закрыть настройки" disabled={busy} onClick={onClose}><X size={20} /></button>
      </header>
      <h3>Пересчёт сдач при изменении теста</h3>
      {settings && <Toggle label="Пересчитывать ранее принятые сдачи" variant="success"
        checked={settings.recalculate_on_test_change} disabled={busy || loading} onChange={value => void change(value)} />}
      <p>Настройка действует для всей организации. При изменении ключей, весов или состава вопросов новые баллы рассчитываются в очереди. Включение настройки само по себе не меняет прошлые баллы.</p>
      {error && <p role="alert" className={styles.errorText}>{error}</p>}
      <footer>
        <Button type="button" size="sm" variant="secondary" disabled={busy || loading}
          onClick={() => { setLoading(true); setError(""); setReload(value => value + 1); }}>
          <RefreshCw size={15} aria-hidden /> Обновить настройку
        </Button>
        <span role="status">{loading ? "Загрузка настройки…" : busy ? "Сохранение…" : ""}</span>
      </footer>
    </div>
  </dialog>;
}
