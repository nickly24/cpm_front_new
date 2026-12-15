"use client";

import { useState } from "react";
import { Archive, Plus, Tags } from "lucide-react";
import { domain } from "@/lib/bff/client";
import { useHomeworkTypes } from "@/lib/bff/use-homework-types";
import { homeworkTypes } from "@/lib/bff/homework";
import { useContextGuard } from "@/lib/bff/use-context-guard";
import { Button } from "@/components/ui/button";
import styles from "./homework-settings-audit.module.css";

interface HomeworkTypesProps {
  busy: boolean;
  setBusy: (value: boolean) => void;
  setDirty: (value: boolean) => void;
}

export function HomeworkTypes({ busy, setBusy, setDirty }: HomeworkTypesProps) {
  const { names, error: loadError } = useHomeworkTypes();
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useContextGuard(Boolean(name) || busy);

  const choose = (value: string) => {
    setSelected(value);
    setName(value);
    setDirty(false);
    setError("");
    setNotice("");
  };

  const save = async (action: "create" | "rename" | "archive") => {
    if (busy) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const types = await homeworkTypes();
      const id = types.find(t => t.name === selected)?.id;
      if (action !== "create" && !id) throw new Error("Выберите тип");
      if (action === "archive" && !window.confirm("Архивировать тип? У существующих домашних работ он сохранится.")) return;
      const path = action === "create" ? "/homework/types" : `/homework/types/${id}`;
      await domain(path, {
        method: action === "create" ? "POST" : action === "rename" ? "PUT" : "DELETE",
        ...(action === "archive" ? {} : { body: JSON.stringify({ name }) }),
      });
      choose("");
      setNotice({ create: "Тип добавлен.", rename: "Тип переименован.", archive: "Тип архивирован." }[action]);
      window.dispatchEvent(new Event("bff-types-updated"));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось сохранить тип");
    } finally {
      setBusy(false);
    }
  };

  return <section className={styles.types}>
    <h2><Tags size={20} aria-hidden />Типы домашних работ этого подразделения</h2>
    <form className={styles.typeFields} onSubmit={event => {
      event.preventDefault();
      if (name.trim()) void save(selected ? "rename" : "create");
    }}>
      <label className={styles.field}>
        <span>Тип для изменения</span>
        <select aria-label="Тип для изменения" value={selected} onChange={event => choose(event.target.value)} disabled={busy}>
          <option value="">Новый тип</option>
          {names.map(n => <option key={n}>{n}</option>)}
        </select>
      </label>
      <label className={styles.field}>
        <span>Название типа</span>
        <input aria-label="Название типа" placeholder="Название типа" value={name} maxLength={100}
          onChange={event => { setName(event.target.value); setDirty(event.target.value !== selected); setNotice(""); }}
          disabled={busy} />
      </label>
      <div className={styles.actions}>
        <Button type="submit" disabled={busy || !name.trim()}>
          {selected ? "Переименовать" : <><Plus size={16} aria-hidden /> Добавить тип</>}
        </Button>
        {selected && <Button type="button" variant="ghost" disabled={busy} onClick={() => void save("archive")}>
          <Archive size={16} aria-hidden /> Архивировать
        </Button>}
      </div>
    </form>
    {notice && <p role="status">{notice}</p>}
    {(loadError || error) && <p role="alert">{loadError || error}</p>}
  </section>;
}
