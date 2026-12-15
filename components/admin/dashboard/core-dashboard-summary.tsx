"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { coreDashboard, coreError, type CoreDashboard } from "@/lib/bff/core-admin";
import styles from "./admin-dashboard.module.css";

const LABELS = { students: "Ученики", staff: "Персонал", groups: "Группы", schools: "Школы организации" };

export function CoreDashboardSummary() {
  const [data, setData] = useState<CoreDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    void coreDashboard(controller.signal).then(value => {
      if (!controller.signal.aborted) {
        setData(value);
        setError(null);
      }
    }).catch(reason => {
      if (!controller.signal.aborted) setError(coreError(reason).message);
    });
    return () => controller.abort();
  }, [reload]);

  return (
    <section aria-label="Данные выбранного подразделения" className={styles.summary}>
      <div className={styles.context} aria-live="polite">
        {data ? <p>Подразделение: <strong>{data.division_name}</strong></p> :
          !error && <p>Загрузка данных подразделения…</p>}
        {data && (Object.keys(LABELS) as (keyof typeof LABELS)[]).map(key => (
          data.totals[key] !== null && <span key={key}>{LABELS[key]}: <strong>{data.totals[key]}</strong></span>
        ))}
        {error && <p role="alert">{error}</p>}
      </div>
      <button type="button" className={styles.action} onClick={() => setReload(value => value + 1)}>
        <RefreshCw size={15} aria-hidden />Обновить данные
      </button>
    </section>
  );
}
