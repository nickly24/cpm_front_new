"use client";

import { Check, ChevronDown, ChevronRight, Layers, LoaderCircle, School, Search, X } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import type { User } from "@/lib/auth/types";
import { ROLE_LABELS } from "@/lib/auth/roles";
import styles from "./admin-context-picker.module.css";

interface PickerProps {
  user: User;
  value: string;
  busy: boolean;
  error: string;
  onSelect: (value: string) => Promise<void>;
  onDismiss: () => void;
}

function normalize(value: string) {
  return value.toLocaleLowerCase("ru-RU").replaceAll("ё", "е").trim();
}

export function AdminContextPicker({ user, value, busy, error, onSelect, onDismiss }: PickerProps) {
  const trigger = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const org = user.organizations?.find(o => o.id === user.organization_id);
  const current = org?.divisions.find(d => d.id === user.division_id);
  const terms = normalize(query).split(/\s+/);
  const choices = (user.organizations ?? []).flatMap(o => {
    const divisions = o.divisions.length ? o.divisions : [{ id: null, name: o.name }];
    return divisions.map(d => ({
      key: `${o.id}:${d.id ?? ""}`,
      name: d.name,
      organization: o.name,
      orgId: o.id,
    }));
  }).filter(item => {
    const label = normalize(item.organization + " " + item.name);
    return terms.every(term => label.includes(term));
  });
  const index = Math.max(0, Math.min(cursor, choices.length - 1));

  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!open || !panel) return;
    const position = () => {
      const anchor = trigger.current?.getBoundingClientRect();
      if (anchor) {
        panel.style.setProperty("--anchor-top", anchor.bottom + 8 + "px");
        panel.style.setProperty("--anchor-left", anchor.left + "px");
      }
    };
    position();
    panel.showModal();
    if (window.innerWidth > 700) search.current?.focus();
    window.addEventListener("resize", position);
    return () => {
      window.removeEventListener("resize", position);
      panel.close();
    };
  }, [open]);

  useLayoutEffect(() => {
    if (open) list.current?.querySelector('[data-focus="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [open, index, query]);

  function close() {
    if (busy) return;
    setOpen(false);
    onDismiss();
  }

  function select(key: string) {
    if (busy) return;
    if (key === value) close();
    else void onSelect(key);
  }

  function keyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (e.nativeEvent.isComposing || !choices.length) return;
    if (e.key === "Enter") {
      e.preventDefault();
      select(choices[index].key);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      setCursor((index + (e.key === "ArrowDown" ? 1 : -1) + choices.length) % choices.length);
    }
  }

  return <div className={styles.root}>
    <button type="button" ref={trigger} className={styles.trigger}
      aria-label="Переключить кабинет и подразделение" aria-describedby={id + "-current"}
      aria-expanded={open} aria-haspopup="dialog" disabled={busy}
      onClick={() => {
        setQuery("");
        setCursor(Math.max(0, choices.findIndex(item => item.key === value)));
        setOpen(true);
      }}>
      <School size={21} aria-hidden/>
      <span id={id + "-current"}>
        <span title={org?.name}>{org?.name}</span>
        <ChevronRight size={15} aria-hidden/>
        <strong title={current?.name}>{current?.name || "Выбрать кабинет"}</strong>
      </span>
      <ChevronDown size={16} aria-hidden/>
    </button>

    {open && <dialog ref={dialog} className={styles.panel} aria-labelledby={id + "-title"}
      onCancel={e => { e.preventDefault(); close(); }}
      onClick={e => { if (e.target === e.currentTarget) close(); }}>
      <div className={styles.body}>
        <header>
          <h2 id={id + "-title"}>Кабинет {ROLE_LABELS[user.role]}</h2>
          <button type="button" aria-label="Закрыть выбор подразделения" onClick={close} disabled={busy}><X size={18}/></button>
        </header>
        <div className={styles.search}>
          <Search size={18} aria-hidden/>
          <input ref={search} type="text" role="combobox" aria-expanded="true" aria-controls={id + "-list"}
            aria-activedescendant={choices.length ? id + "-" + index : undefined} aria-autocomplete="list"
            aria-label="Поиск организации или подразделения" placeholder="Найти подразделение…" autoComplete="off"
            value={query} onKeyDown={keyDown} disabled={busy}
            onChange={e => { setQuery(e.target.value); setCursor(0); if (list.current) list.current.scrollTop = 0; }}/>
          {query && <button type="button" aria-label="Очистить поиск" disabled={busy}
            onClick={() => { setQuery(""); setCursor(0); search.current?.focus(); }}><X size={16}/></button>}
        </div>
        {error && <p role="alert" className={styles.error}>{error}</p>}
        <div ref={list} className={styles.options} role="listbox" id={id + "-list"} aria-label="Подразделения" aria-busy={busy}>
          {choices.map((item, i) => <div key={item.key} role="presentation">
            {item.orgId !== choices[i - 1]?.orgId && <div aria-hidden className={styles.organization}>
              <School size={16}/>{item.organization}
            </div>}
            <button type="button" role="option" tabIndex={-1} id={id + "-" + i}
              aria-label={item.name + " · " + item.organization} aria-selected={item.key === value}
              disabled={busy} data-focus={index === i} onClick={() => select(item.key)}
              onMouseDown={e => e.preventDefault()}>
              <Layers size={17} aria-hidden/><span>{item.name}</span>
              {item.key === value && <Check size={18} aria-hidden/>}
            </button>
          </div>)}
        </div>
        {!choices.length && <p className={styles.empty} role="status">Подразделений не найдено</p>}
        {busy && <div className={styles.empty} role="status"><LoaderCircle size={18}/> Переключаем кабинет…</div>}
      </div>
    </dialog>}
  </div>;
}
