"use client";

import { Grid2X2, LockKeyhole, X } from "lucide-react";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import styles from "./test-player.module.css";

export interface QuestionPage {
  id: number;
  status: "empty" | "answered" | "correct" | "incorrect";
  disabled?: boolean;
}

export function QuestionProgress({
  pages,
  currentIndex,
  compact = true,
  children,
}: {
  pages: QuestionPage[];
  currentIndex: number;
  compact?: boolean;
  children?: ReactNode;
}) {
  return (
    <div className={styles.pageBar} data-compact={compact || undefined}>
      <div>
        <strong aria-live="polite">
          {!compact && "Вопрос "}
          {currentIndex + 1} <span>из {pages.length}</span>
        </strong>
      </div>
      {compact && (
        <div className={styles.track} aria-hidden="true">
          {pages.length <= 24 ? (
            pages.map((page, i) => (
              <span
                key={page.id}
                data-result={page.status}
                data-current={i === currentIndex}
              />
            ))
          ) : (
            <span
              style={{ width: ((currentIndex + 1) / pages.length) * 100 + "%" }}
              data-current="true"
            />
          )}
        </div>
      )}
      {children}
    </div>
  );
}

export function QuestionPagination({
  pages,
  currentIndex,
  onSelect,
  compact = false,
  disabled = false,
}: {
  pages: QuestionPage[];
  currentIndex: number;
  onSelect: (index: number) => void | Promise<void>;
  disabled?: boolean;
  summary: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    if (open) dialog.current?.showModal();
    else dialog.current?.close();
  }, [open]);
  const labels = {
    empty: "Без ответа",
    answered: "Ответ зафиксирован",
    correct: "Верно",
    incorrect: "Неверно",
  };
  return (
    <>
      <QuestionProgress
        pages={pages}
        currentIndex={currentIndex}
        compact={compact}
      >
        <button
          type="button"
          aria-label="Все вопросы"
          className={styles.mapButton}
          onClick={() => setOpen(true)}
          disabled={disabled}
          aria-haspopup="dialog"
        >
          <Grid2X2 size={17} />
          {!compact && "Все вопросы"}
        </button>
      </QuestionProgress>
      <dialog
        ref={dialog}
        className={styles.questionDialog}
        aria-labelledby={titleId}
        onCancel={() => setOpen(false)}
        onClose={() => setOpen(false)}
      >
        <div className={styles.dialogHead}>
          <h2 id={titleId}>Вопросы теста</h2>
          <button
            type="button"
            className={styles.iconButton}
            onClick={() => setOpen(false)}
            aria-label="Закрыть вопросы"
          >
            <X size={20} />
          </button>
        </div>

        <nav className={styles.questionGrid} aria-label="Вопросы теста">
          {pages.map((page, index) => (
            <button
              type="button"
              key={page.id}
              disabled={disabled || page.disabled}
              aria-label={`Вопрос ${index + 1}. ${page.disabled ? "Пока недоступен" : labels[page.status]}`}
              aria-current={index === currentIndex ? "step" : undefined}
              className={`${styles.questionNumber} ${styles[page.status]}`}
              onClick={() => {
                void Promise.resolve(onSelect(index)).then(() =>
                  setOpen(false),
                );
              }}
            >
              {index + 1}
              {page.disabled ? <LockKeyhole size={10} aria-hidden /> : null}
            </button>
          ))}
        </nav>
      </dialog>
    </>
  );
}
