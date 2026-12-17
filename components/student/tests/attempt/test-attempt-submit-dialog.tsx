"use client";

import styles from "@/components/student/tests/attempt/test-attempt.module.css";
import { DismissibleOverlay } from "@/components/ui/dismissible-overlay";
import { AlertCircle, Send } from "lucide-react";
import { useLayoutEffect, useRef } from "react";

export type SubmitDialogMode = "confirm" | "error" | "exit";

interface TestAttemptSubmitDialogProps {
  mode: SubmitDialogMode;
  isPractice: boolean;
  timeExpired: boolean;
  loading?: boolean;
  errorDescription?: string | null;
  descriptionOverride?: string | null;
  onCancel: () => void;
  onConfirm: () => void;
  onRetry: () => void;
}

export function TestAttemptSubmitDialog({
  mode,
  isPractice,
  timeExpired,
  loading = false,
  errorDescription,
  descriptionOverride,
  onCancel,
  onConfirm,
  onRetry,
}: TestAttemptSubmitDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialogRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus({ preventScroll: true });
    return () => {
      if (!(previous instanceof HTMLTextAreaElement)) previous?.focus({ preventScroll: true });
    };
  }, []);
  const isExit = mode === "exit";
  const isConfirm = mode !== "error";

  const title = isExit ? "Выйти из теста?" : isConfirm
    ? isPractice
      ? "Завершить тренировку?"
      : timeExpired
        ? "Отправить сохранённые ответы?"
        : "Завершить тест?"
    : "Не удалось отправить";

  const description = descriptionOverride || (isConfirm
    ? isPractice
      ? "Результат тренировки не засчитается в официальный балл."
      : timeExpired
        ? "Новые ответы добавить уже нельзя. На проверку уйдут ответы, сохранённые на устройстве и на сервере."
        : "После отправки изменить ответы будет нельзя. Сначала все ответы синхронизируются с сервером."
    : errorDescription ||
      "Все ответы и итоговый результат сохранены на этом устройстве. Отвечать заново не нужно." );

  return (
    <DismissibleOverlay
      className={styles.submitDialogOverlay}
      role="presentation"
      onDismiss={onCancel}
      disabled={loading}
    >
      <div
        ref={dialogRef}
        data-test-modal
        className={styles.submitDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="submit-dialog-title"
        aria-describedby="submit-dialog-description"
        onClick={(event) => event.stopPropagation()}
        onKeyDown={event => { if (event.key === "Escape" && !loading) { event.stopPropagation(); onCancel(); } }}
      >
        {isConfirm ? null : (
          <div className={styles.submitDialogIconWrap}>
            <AlertCircle size={28} className={styles.submitDialogIconError} />
          </div>
        )}

        <h2 id="submit-dialog-title" className={styles.submitDialogTitle}>
          {title}
        </h2>
        <p id="submit-dialog-description" className={styles.submitDialogText}>{description}</p>

        <div className={styles.submitDialogActions}>
          <button
            type="button"
            className={styles.submitDialogBtnSecondary}
            disabled={loading}
            onClick={onCancel}
          >
            {isConfirm ? "Отмена" : "Закрыть"}
          </button>

          {isConfirm ? (
            <button
              type="button"
              className={styles.submitDialogBtnPrimary}
              disabled={loading}
              onClick={onConfirm}
            >
              {!isExit && <Send size={16} />}
              {isExit ? "Выйти" : loading ? "Отправка…" : isPractice ? "Завершить" : "Отправить"}
            </button>
          ) : (
            <button
              type="button"
              className={styles.submitDialogBtnPrimary}
              disabled={loading}
              onClick={onRetry}
            >
              <Send size={16} />
              {loading ? "Отправка…" : "Повторить отправку"}
            </button>
          )}
        </div>
      </div>
    </DismissibleOverlay>
  );
}
