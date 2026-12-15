"use client";

import {
  ArrowLeft,
  ArrowRight,
  FileText,
  Layers,
  ListChecks,
  Save,
  Search,
  SlidersHorizontal,
  Timer,
} from "lucide-react";
import { useRef, useState, type FormEventHandler, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import ui from "./test-editor.module.css";

export type EditorPage = "settings" | "collection";

interface EditorFrameProps {
  title: string;
  testName?: string;
  embedded?: boolean;
  published: boolean;
  onBack: () => void;
  hasChanges?: () => boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  saveLabel?: string;
  disabled?: boolean;
  error?: string | null;
  info: ReactNode;
  settings: ReactNode;
  collection: "Вопросы" | "Исходные тесты";
  count: number;
  tools?: ReactNode;
  children: ReactNode;
  page: EditorPage;
  onPageChange: (page: EditorPage) => void;
  summary?: ReactNode;
}

export function TestEditorFrame({
  title,
  testName,
  embedded,
  published,
  onBack,
  hasChanges,
  onSubmit,
  saveLabel,
  disabled,
  error,
  info,
  settings,
  collection,
  count,
  tools,
  children,
  page,
  onPageChange,
  summary,
}: EditorFrameProps) {
  const [leaving, setLeaving] = useState(false);
  const firstInvalid = useRef<HTMLElement | null>(null);
  const isMulti = collection === "Исходные тесты";
  const ListIcon = isMulti ? Layers : ListChecks;
  const label = isMulti ? "Состав теста" : "Состав вопросов";

  return (
    <form
      className={embedded ? ui.embedded : ui.editor}
      onChange={() => setLeaving(false)}
      onSubmit={(event) => {
        setLeaving(false);
        onSubmit(event);
      }}
      onInvalidCapture={(event) => {
        // Native validation also checks the other page. Reveal the first error before focusing.
        const field = event.target as HTMLElement;
        if (firstInvalid.current) {
          event.preventDefault();
          return;
        }
        firstInvalid.current = field;
        const other = field.closest<HTMLElement>("[data-editor-page][hidden]");
        if (other) {
          event.preventDefault();
          onPageChange(other.dataset.editorPage as EditorPage);
        }
        requestAnimationFrame(() => {
          firstInvalid.current = null;
          if (other && field.isConnected && !field.closest("[hidden]")) {
            field.focus();
            if (
              field instanceof HTMLInputElement ||
              field instanceof HTMLSelectElement ||
              field instanceof HTMLTextAreaElement
            )
              field.reportValidity();
          }
        });
      }}
    >
      {!embedded && (
        <header className={ui.header}>
          <button
            type="button"
            className={ui.back}
            onClick={() => (hasChanges?.() ? setLeaving(true) : onBack())}
            aria-label="Назад"
            title="Назад"
          >
            <ArrowLeft size={20} aria-hidden />
          </button>
          <div className={ui.heading}>
            {testName?.trim() && <span>{title}</span>}
            <h1 title={testName}>{testName?.trim() || title}</h1>
          </div>
          <span className={ui.status} data-published={published}>
            {published ? "Опубликован" : "Скрыт от учеников"}
          </span>
          {saveLabel && (
            <Button type="submit" disabled={disabled}>
              <Save size={17} aria-hidden />
              {saveLabel}
            </Button>
          )}
        </header>
      )}
      <nav className={ui.tabs} aria-label="Разделы редактора">
        <button type="button" aria-pressed={page === "settings"} onClick={() => onPageChange("settings")}>
          <SlidersHorizontal size={17} aria-hidden />
          Настройки
        </button>
        <button type="button" aria-pressed={page === "collection"} onClick={() => onPageChange("collection")}>
          <ListIcon size={19} aria-hidden />
          {label}
          <span>{count}</span>
        </button>
      </nav>
      {leaving && (
        <div role="alert" className={ui.exit}>
          <span>В тесте есть несохранённые изменения.</span>
          <button type="button" className={ui.edit} onClick={() => setLeaving(false)}>
            Продолжить редактирование
          </button>
          <button type="button" className={ui.remove} onClick={onBack}>
            Выйти без сохранения
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className={ui.alert}>
          {error}
        </p>
      )}
      <div className={ui.details} data-editor-page="settings" hidden={page !== "settings"}>
        <div className={ui.grid}>
          <div className={ui.stack}>
            <section className={ui.section}>
              <h3>
                <FileText size={21} aria-hidden />
                Основная информация
              </h3>
              {info}
            </section>
            <button type="button" className={ui.jump} onClick={() => onPageChange("collection")}>
              <ListIcon size={24} aria-hidden />
              <span>
                <strong>{label}</strong>
                <small>{summary ?? <>Исходных тестов — {count}</>}</small>
              </span>
              <ArrowRight size={21} aria-hidden />
            </button>
          </div>
          <section className={ui.section}>
            <h3>
              <Timer size={22} aria-hidden />
              Условия прохождения
            </h3>
            {settings}
          </section>
        </div>
      </div>
      <div data-editor-page="collection" hidden={page !== "collection"} className={ui.collection}>
        {isMulti ? (
          <section className={ui.sources}>
            <div className={ui.tools}>
              <h3>
                <ListIcon size={22} aria-hidden />
                {collection}
                <span>{count}</span>
              </h3>
              {tools}
            </div>
            <div className={ui.items}>{children}</div>
          </section>
        ) : (
          children
        )}
      </div>
    </form>
  );
}

export function EditorSearch({
  value,
  onChange,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
}) {
  return (
    <label className={ui.search}>
      <Search size={17} aria-hidden />
      <input
        type="search"
        value={value}
        aria-label={label}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.preventDefault();
        }}
      />
    </label>
  );
}
