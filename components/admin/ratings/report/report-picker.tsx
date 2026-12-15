"use client";

import { cn } from "@/lib/cn";
import { Check, ChevronDown, Search, type LucideIcon } from "lucide-react";
import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import styles from "./report-picker.module.css";

interface ReportPickerProps {
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  icon: LucideIcon;
  className?: string;
  placeholder?: string;
}

function normalize(text: string) {
  return text.trim().toLowerCase().replaceAll("ё", "е");
}

export function ReportPicker({ label, value, options, onChange, icon: Icon, className, placeholder }: ReportPickerProps) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);

  const selected = options.find(option => option.value === value) ?? options[0];
  const caption = placeholder ?? selected?.label ?? label;
  const searchable = options.length > 7;
  const filter = searchable ? normalize(query) : "";
  const items = filter ? options.filter(option => normalize(option.label).includes(filter)) : options;
  const active = Math.min(index, items.length - 1);
  const activeId = active < 0 ? undefined : `${id}-${active}`;

  useLayoutEffect(() => {
    const panel = menu.current;
    if (!open || !panel) return;
    const viewport = window.visualViewport;
    // Keep the menu in the top layer, clear of the grid's sticky cells and overflow.
    function position() {
      const anchor = trigger.current?.getBoundingClientRect();
      if (!anchor || !panel) return;
      const left = (viewport?.offsetLeft ?? 0) + 8;
      const top = (viewport?.offsetTop ?? 0) + 8;
      const width = (viewport?.width ?? window.innerWidth) - 16;
      const height = (viewport?.height ?? window.innerHeight) - 16;
      const menuWidth = Math.min(width, Math.max(anchor.width, searchable ? 310 : 200));
      const above = anchor.top - top - 6;
      const below = top + height - anchor.bottom - 6;
      const up = below < 260 && above > below;
      const maxHeight = Math.min(340, height, Math.max(140, up ? above : below));
      panel.style.width = `${menuWidth}px`;
      panel.style.maxHeight = `${maxHeight}px`;
      panel.style.left = `${Math.max(left, Math.min(anchor.left, left + width - menuWidth))}px`;
      const y = up ? anchor.top - panel.offsetHeight - 6 : anchor.bottom + 6;
      panel.style.top = `${Math.max(top, Math.min(y, top + height - panel.offsetHeight))}px`;
    }
    function outside(event: Event) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    panel.showPopover?.();
    position();
    (search.current ?? list.current)?.focus({ preventScroll: true });
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(position);
    observer?.observe(panel);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    document.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    viewport?.addEventListener("resize", position);
    viewport?.addEventListener("scroll", position);
    return () => {
      observer?.disconnect();
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("scroll", position, true);
      window.removeEventListener("resize", position);
      viewport?.removeEventListener("resize", position);
      viewport?.removeEventListener("scroll", position);
      if (panel.isConnected) panel.hidePopover?.();
    };
  }, [open, searchable]);

  useLayoutEffect(() => {
    if (open && activeId) document.getElementById(activeId)?.scrollIntoView?.({ block: "nearest" });
  }, [open, activeId, filter]);

  function show() {
    setQuery("");
    setIndex(Math.max(0, options.indexOf(selected)));
    setOpen(true);
  }

  function close() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  function choose(next: string) {
    close();
    onChange(next);
  }

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.nativeEvent.isComposing) return;
    const key = event.key;
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        show();
      }
      return;
    }
    if (key === "Tab") {
      close();
      return;
    }
    if (key === "Escape") {
      event.stopPropagation();
      close();
    } else if (key === "ArrowDown" || key === "ArrowUp") {
      setIndex(Math.max(0, Math.min(items.length - 1, active + (key === "ArrowDown" ? 1 : -1))));
    } else if (key === "Enter" || (!searchable && key === " ")) {
      if (items[active]) choose(items[active].value);
    } else if (!searchable && (key === "Home" || key === "End")) {
      setIndex(key === "Home" ? 0 : items.length - 1);
    } else return;
    event.preventDefault();
  }

  return (
    <div className={cn(styles.root, className)} ref={root} onKeyDown={handleKey}>
      <button
        type="button" className={styles.trigger} ref={trigger}
        aria-label={label} aria-expanded={open} aria-haspopup="listbox"
        aria-controls={open ? id : undefined} aria-describedby={`${id}-caption`}
        data-filtered={!placeholder && !!selected && selected.value !== "all"}
        disabled={!options.length} title={caption}
        onClick={() => open ? close() : show()}
      >
        <Icon className={styles.icon} size={16} aria-hidden />
        <span id={`${id}-caption`}>{caption}</span>
        <ChevronDown className={styles.chevron} size={15} aria-hidden />
      </button>
      {open && (
        <div ref={menu} className={styles.menu} popover="manual">
          {searchable && (
            <div className={styles.search}>
              <Search size={16} aria-hidden />
              <input
                ref={search} role="combobox" autoComplete="off" aria-autocomplete="list"
                aria-expanded="true" aria-controls={id} aria-activedescendant={activeId}
                aria-label={`Поиск — ${label.toLowerCase()}`} placeholder="Поиск…"
                value={query} onChange={event => { setQuery(event.target.value); setIndex(0); }}
              />
            </div>
          )}
          <div id={id} ref={list} className={styles.list} role="listbox"
            aria-label={`Варианты — ${label.toLowerCase()}`} tabIndex={-1}
            aria-activedescendant={searchable ? undefined : activeId}
          >
            {items.map((item, i) => (
              <button
                type="button" role="option" key={item.value} id={`${id}-${i}`} tabIndex={-1}
                className={styles.option} aria-selected={item.value === value} data-current={i === active}
                onMouseDown={event => event.preventDefault()} onClick={() => choose(item.value)}
              >
                <span>{item.label}</span>
                {item.value === value && <Check size={16} aria-hidden />}
              </button>
            ))}
          </div>
          {!items.length && <p className={styles.empty} role="status">Ничего не найдено</p>}
        </div>
      )}
    </div>
  );
}
