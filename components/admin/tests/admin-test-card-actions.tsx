"use client";

import { EditOnly } from "@/components/admin/admin-section-access";

import styles from "@/components/admin/tests/admin-tests.module.css";
import { cn } from "@/lib/cn";
import { ExternalLink, FilePenLine, Pencil, Trash2, Wand2 } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";

interface AdminTestCardActionsProps {
  external?: boolean;
  canEditClassic?: boolean;
  canEditNew?: boolean;
  canDelete?: boolean;
  canOpenExternal?: boolean;
  onOpen?: () => void;
  onEditClassic?: () => void;
  onEditNew?: () => void;
  onDelete: () => void;
}

export function AdminTestCardActions({
  external = false,
  canEditClassic = true,
  canEditNew = true,
  canDelete = true,
  canOpenExternal = false,
  onOpen,
  onEditClassic,
  onEditNew,
  onDelete,
}: AdminTestCardActionsProps) {
  const hasChoice = canEditClassic && canEditNew;
  const [menu, setMenu] = useState<"hover" | "pinned" | null>(null);
  const menuOpen = hasChoice && menu !== null;
  const trigger = useRef<HTMLButtonElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);

  const clearCloseTimer = () => {
    if (closeTimer.current != null) {
      window.clearTimeout(closeTimer.current);
      closeTimer.current = null;
    }
  };

  const openMenu = () => {
    clearCloseTimer();
    setMenu((current) => current ?? "hover");
  };

  const scheduleClose = () => {
    clearCloseTimer();
    if (menu === "hover") {
      closeTimer.current = window.setTimeout(() => setMenu(null), 160);
    }
  };

  const onMenuKeyDown = (event: ReactKeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    clearCloseTimer();
    setMenu("pinned");
    const step = event.key === "ArrowDown" ? 1 : -1;
    requestAnimationFrame(() => {
      const items = Array.from(
        wrapRef.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [],
      );
      if (!items.length) return;
      const active = items.findIndex((item) => item === document.activeElement);
      const start = active < 0 && step < 0 ? 0 : active;
      items[(start + step + items.length) % items.length].focus();
    });
  };

  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (event: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target as Node)) {
        setMenu(null);
      }
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (wrapRef.current?.contains(document.activeElement)) trigger.current?.focus();
        setMenu(null);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  useEffect(
    () => () => {
      clearCloseTimer();
    },
    [],
  );

  if (external) {
    return (
      <div className={styles.listCardActions}>
        {canOpenExternal ? (
          <button type="button" className={styles.openBtn} onClick={onOpen}>
            <ExternalLink size={14} aria-hidden />
            Открыть
          </button>
        ) : null}
        {canDelete ? (
          <EditOnly>
            <button
              type="button"
              className={cn(styles.iconAction, styles.iconActionDanger)}
              aria-label="Удалить"
              title="Удалить"
              onClick={onDelete}
            >
              <Trash2 size={16} aria-hidden />
            </button>
          </EditOnly>
        ) : null}
      </div>
    );
  }

  return (
    <div className={styles.listCardActions}>
      <button type="button" className={styles.openBtn} onClick={onOpen}>
        <ExternalLink size={14} aria-hidden />
        Открыть
      </button>

      {canEditClassic || canEditNew ? (
        <div
          className={styles.editMenuWrap}
          ref={wrapRef}
          onMouseEnter={hasChoice ? openMenu : undefined}
          onMouseLeave={hasChoice ? scheduleClose : undefined}
          onKeyDown={hasChoice ? onMenuKeyDown : undefined}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) setMenu(null);
          }}
        >
          <EditOnly>
            <button
              type="button"
              className={cn(styles.iconAction, menuOpen && styles.iconActionActive)}
              aria-label="Редактировать"
              ref={trigger}
              aria-expanded={hasChoice ? menuOpen : undefined}
              aria-haspopup={hasChoice ? "menu" : undefined}
              title="Редактировать"
              onClick={() => {
                if (!hasChoice) {
                  if (canEditClassic) onEditClassic?.();
                  else if (canEditNew) onEditNew?.();
                  return;
                }
                clearCloseTimer();
                setMenu((current) => (current === "pinned" ? null : "pinned"));
              }}
            >
              <Pencil size={16} aria-hidden />
            </button>
          </EditOnly>

          {menuOpen ? (
            <div className={styles.editMicroMenu} role="menu" aria-label="Вариант редактирования">
              {canEditClassic ? (
                <EditOnly>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.editMicroItem}
                    onClick={() => {
                      setMenu(null);
                      onEditClassic?.();
                    }}
                  >
                    <span className={styles.editMicroIcon}>
                      <FilePenLine size={14} aria-hidden />
                    </span>
                    Редактор теста
                  </button>
                </EditOnly>
              ) : null}
              {canEditNew ? (
                <EditOnly>
                  <button
                    type="button"
                    role="menuitem"
                    className={styles.editMicroItem}
                    onClick={() => {
                      setMenu(null);
                      onEditNew?.();
                    }}
                  >
                    <span className={cn(styles.editMicroIcon, styles.editMicroIconAccent)}>
                      <Wand2 size={14} aria-hidden />
                    </span>
                    Холст
                  </button>
                </EditOnly>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {canDelete ? (
        <EditOnly>
          <button
            type="button"
            className={cn(styles.iconAction, styles.iconActionDanger)}
            aria-label="Удалить"
            title="Удалить"
            onClick={onDelete}
          >
            <Trash2 size={16} aria-hidden />
          </button>
        </EditOnly>
      ) : null}
    </div>
  );
}
