"use client";

import { useEffect, useRef } from "react";
import { formatAttemptDeadline } from "@/lib/student/test-attempt-catalog";
import styles from "@/components/student/tests/tests.module.css";
import detail from "./test-detail-desktop.module.css";
import {
  formatTestDate,
  formatTestScore,
  getExternalScore,
  getTestDirectionLabel,
  getTestTitle,
  isExternalTest,
} from "@/lib/student/tests-api";
import type { StudentTestItem, TestSession } from "@/lib/student/tests-types";
import { TestStatus } from "./test-status";
import {
  Play,
  Dumbbell,
  Eye,
  Send,
  ChevronDown,
  ListChecks,
  ArrowLeft,
  CalendarRange,
  CheckCircle2,
  Clock3,
  Target,
  Timer,
} from "lucide-react";

interface TestDetailPanelProps {
  test: StudentTestItem | null;
  session: TestSession | null;
  onStartTest: (testId: string) => void;
  onResumeTest: (testId: string, attemptId: string) => void;
  onPractice: (testId: string) => void;
  onViewAnswers: (testId: string, sessionId: string) => void;
  variant?: "inline" | "sheet" | "page";
  onClose?: () => void;
}

function testWindow(test: StudentTestItem) {
  const start = Date.parse(test.startDate ?? "");
  const end = Date.parse(test.endDate ?? "");
  if (!Number.isFinite(start) || !Number.isFinite(end) || start > end)
    return (
      [test.startDate, test.endDate]
        .filter(Boolean)
        .map(formatTestDate)
        .join(" — ") || "—"
    );
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Moscow",
  }).formatRange(start, end);
}

export function TestDetailPanel({
  test,
  session,
  onStartTest,
  onResumeTest,
  onPractice,
  onViewAnswers,
  variant = "inline",
  onClose,
}: TestDetailPanelProps) {
  const drag = useRef<{ x: number; y: number } | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (variant !== "sheet") return;
    const previous = document.activeElement as HTMLElement | null;
    panelRef.current
      ?.querySelector<HTMLButtonElement>("button")
      ?.focus({ preventScroll: true });
    return () => previous?.focus({ preventScroll: true });
  }, [variant]);
  if (!test) {
    if (variant === "sheet") {
      return null;
    }

    return (
      <aside className={styles.detailPane}>
        <div className={styles.detailEmpty}>
          <p>Выберите тест из списка</p>
        </div>
      </aside>
    );
  }

  const external = isExternalTest(test);
  const testId = String(test.id);
  const isSheet = variant === "sheet";
  const isPage = variant === "page";
  const remainingSeconds = Math.max(
    0,
    Math.floor(test.activeAttempt?.remainingSeconds || 0),
  );
  const remainingLabel =
    remainingSeconds >= 60
      ? `${Math.floor(remainingSeconds / 60)} мин${remainingSeconds % 60 ? ` ${remainingSeconds % 60} сек` : ""}`
      : `${remainingSeconds} сек`;
  const score = external
    ? getExternalScore(test)
    : session?.score != null
      ? Math.round(Number(session.score))
      : null;

  const official =
    test.canStart ||
    (test.activeAttempt && (test.canSubmitExpired || test.canResume));
  const reviewId =
    test.canViewResults && test.isCompleted ? session?.id : undefined;
  const direction = getTestDirectionLabel(test);
  return (
    <aside
      ref={panelRef}
      role={isSheet ? "dialog" : undefined}
      aria-modal={isSheet ? true : undefined}
      aria-label={isSheet ? "Карточка теста" : undefined}
      onKeyDown={(event) => {
        if (!isSheet) return;
        if (event.key === "Escape") onClose?.();
        if (event.key === "Tab") {
          const buttons = panelRef.current?.querySelectorAll<HTMLButtonElement>(
            "button:not(:disabled), summary",
          );
          if (!buttons?.length) return;
          const first = buttons[0],
            last = buttons[buttons.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }
      }}
      className={`${styles.detailPane} ${detail.panel} ${isSheet ? styles.detailPaneSheet : isPage ? styles.detailPanePage : ""}`}
    >
      <div
        className={detail.banner}
        onPointerDown={(e) => {
          if (!isSheet || !e.isPrimary || e.button !== 0) return;
          drag.current = { x: e.clientX, y: e.clientY };
          if (e.target === e.currentTarget)
            e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
        onPointerUp={(e) => {
          const start = drag.current;
          drag.current = null;
          if (
            start &&
            e.clientY - start.y > 65 &&
            e.clientY - start.y > Math.abs(e.clientX - start.x)
          )
            onClose?.();
        }}
      >
        {(isSheet || isPage) && (
          <button type="button" aria-label="К списку тестов" onClick={onClose}>
            {isSheet ? <ChevronDown /> : <ArrowLeft />}
          </button>
        )}
      </div>
      <div className={detail.body}>
        <header className={detail.header}>
          <p className={detail.context}>
            {direction && <span>{direction}</span>}
            <TestStatus status={external ? "external" : test.status} />
          </p>
          <h2>{getTestTitle(test)}</h2>
          {score != null && (
            <p className={detail.score}>
              {external ? "Рейтинговый балл" : "Балл"}{" "}
              <strong>{formatTestScore(score)}</strong>
            </p>
          )}
        </header>
        {external ? (
          <div className={detail.block}>
            <div className={detail.fact}>
              <CalendarRange />
              Дата<strong>{formatTestDate(test.date)}</strong>
            </div>
            <p className={styles.mutedNote}>
              Тест проводился вне платформы CPM-LMS. Здесь доступен только
              просмотр результата.
            </p>
            {score == null && (
              <p className={styles.mutedNote}>
                {test.hasResult
                  ? "Результат добавлен, балл пока не указан"
                  : "Результат пока не добавлен"}
              </p>
            )}
          </div>
        ) : (
          <div className={detail.block}>
            {test.questionCount != null && (
              <div className={detail.fact}>
                <ListChecks />
                Вопросов<strong>{test.questionCount}</strong>
              </div>
            )}
            <div className={detail.fact}>
              <Clock3 />
              На прохождение
              <strong>
                {test.timeLimitMinutes != null
                  ? test.timeLimitMinutes + " мин"
                  : "—"}
              </strong>
            </div>
            <div className={detail.fact}>
              <CalendarRange />
              Срок сдачи
              <strong>{testWindow(test)}</strong>
            </div>
            {test.canRequestHelp && test.activeAttempt ? (
              <div className={styles.attemptBannerExpired} role="status">
                <p className={styles.attemptTitleExpired}>
                  Срок отправки истёк
                </p>
                <p className={styles.attemptMeta}>
                  Самостоятельная отправка больше недоступна. Сохранённые на
                  устройстве ответы не удалены.
                </p>
                <details>
                  <summary>Как получить помощь</summary>
                  <p className={styles.attemptMeta}>
                    Обратитесь к администратору и передайте название теста,
                    номер попытки {test.activeAttempt.id} и срок отправки{" "}
                    {formatAttemptDeadline(test.activeAttempt.uploadDeadline)}.
                    Сохраните данные этого браузера до решения вопроса.
                  </p>
                </details>
              </div>
            ) : null}

            {test.canResume && test.activeAttempt ? (
              <div className={styles.attemptBanner}>
                <p className={styles.attemptTitle}>
                  Продолжите с того же места
                </p>
                <div className={styles.attemptProgressMeta}>
                  <span>
                    {test.activeAttempt.answeredCount} из{" "}
                    {test.activeAttempt.totalQuestions} ответов
                  </span>
                  <span>
                    <Clock3 size={14} />
                    {remainingLabel}
                  </span>
                </div>
                <progress
                  className={styles.attemptProgress}
                  value={test.activeAttempt.answeredCount}
                  max={Math.max(1, test.activeAttempt.totalQuestions)}
                  aria-label="Прогресс ответов"
                />
                <div className={styles.attemptDeadlines}>
                  <p>
                    <span>Ответить до</span>
                    <strong>
                      {formatAttemptDeadline(test.activeAttempt.expiresAt)}
                    </strong>
                  </p>
                  <p>
                    <span>Отправить до</span>
                    <strong>
                      {formatAttemptDeadline(test.activeAttempt.uploadDeadline)}
                    </strong>
                  </p>
                </div>
              </div>
            ) : null}

            {test.canSubmitExpired && test.activeAttempt ? (
              <div className={styles.attemptBannerExpired}>
                <p className={styles.attemptTitleExpired}>
                  Время ответов истекло
                </p>
                <p className={styles.attemptMeta}>
                  Сохранено ответов: {test.activeAttempt.answeredCount} из{" "}
                  {test.activeAttempt.totalQuestions}
                </p>
                <p className={styles.attemptMeta}>
                  Новые ответы добавить нельзя — можно отправить уже
                  сохранённые.
                </p>
              </div>
            ) : null}

            {test.activeAttempt && !test.canResume ? (
              <div className={styles.attemptDeadlines}>
                <p>
                  <span>Ответить до</span>
                  <strong>
                    {formatAttemptDeadline(test.activeAttempt.expiresAt)}
                  </strong>
                </p>
                <p>
                  <span>Отправить до</span>
                  <strong>
                    {formatAttemptDeadline(test.activeAttempt.uploadDeadline)}
                  </strong>
                </p>
              </div>
            ) : null}

            {session?.stats ? (
              <div className={styles.statsGrid}>
                <div className={styles.statItem}>
                  <CheckCircle2 size={18} className={styles.statIcon} />
                  <div className={styles.statText}>
                    <span className={styles.statLabel}>Верных ответов</span>
                    <span className={styles.statValue}>
                      {session.stats.correctAnswers ?? 0} /{" "}
                      {session.stats.totalQuestions ?? 0}
                    </span>
                  </div>
                </div>

                <div className={styles.statItem}>
                  <Target size={18} className={styles.statIcon} />
                  <div className={styles.statText}>
                    <span className={styles.statLabel}>Точность</span>
                    <span className={styles.statValue}>
                      {session.stats.accuracy ?? 0}%
                    </span>
                  </div>
                </div>

                <div className={styles.statItem}>
                  <Timer size={18} className={styles.statIcon} />
                  <div className={styles.statText}>
                    <span className={styles.statLabel}>Время</span>
                    <span className={styles.statValue}>
                      {session.timeSpentMinutes ?? 0} мин
                    </span>
                  </div>
                </div>
              </div>
            ) : null}

            {!test.isCompleted && test.status === "upcoming" ? (
              <p className={styles.mutedNote}>
                Тест откроется {formatTestDate(test.startDate)}
              </p>
            ) : null}

            {!test.isCompleted &&
            test.status === "missed" &&
            !test.activeAttempt ? (
              <p className={styles.mutedNote}>
                Окно сдачи закрылось {formatTestDate(test.endDate)}
              </p>
            ) : null}

            {test.status === "checking" ? (
              <p className={styles.attemptBanner} role="status">
                {test.calculationStatus === "processing"
                  ? "Ответы проверяются."
                  : test.calculationStatus === "retrying"
                    ? "Проверка будет повторена автоматически."
                    : "Ответы приняты и ожидают проверки в очереди."}{" "}
                Результат появится после проверки.
              </p>
            ) : null}

            {test.status === "calculation_failed" ? (
              <p className={styles.attemptBannerExpired} role="alert">
                Проверку пока не удалось завершить. Ответы сохранены. Обратитесь
                к администратору.
              </p>
            ) : null}

            {test.isCompleted &&
            test.status === "completed" &&
            !test.canViewResults ? (
              <p className={styles.mutedNote}>
                Просмотр ответов откроется после разрешения преподавателя
              </p>
            ) : null}

            {!test.isCompleted &&
            test.status === "missed" &&
            !test.canPractice ? (
              <p className={styles.mutedNote}>
                Тренировка станет доступна после публикации ответов
                преподавателем
              </p>
            ) : null}
          </div>
        )}
      </div>
      {!external && (official || test.canPractice || reviewId) && (
        <div
          className={detail.dock}
          role="group"
          aria-label="Действия с тестом"
        >
          {test.activeAttempt && (test.canSubmitExpired || test.canResume) ? (
            <button
              type="button"
              className={detail.primary}
              aria-label={
                test.canSubmitExpired
                  ? "Отправить сохранённые ответы"
                  : "Продолжить тест"
              }
              onClick={() => onResumeTest(testId, test.activeAttempt!.id)}
            >
              <span>
                {test.canSubmitExpired ? (
                  <Send />
                ) : (
                  <Play fill="currentColor" />
                )}
              </span>
              {test.canSubmitExpired ? "Отправить" : "Продолжить"}
            </button>
          ) : test.canStart ? (
            <button
              type="button"
              className={detail.primary}
              aria-label="Пройти тест"
              onClick={() => onStartTest(testId)}
            >
              <span>
                <Play fill="currentColor" />
              </span>
              Пройти тест
            </button>
          ) : null}
          {test.canPractice && (
            <button
              type="button"
              className={official ? "" : detail.practice}
              aria-label="Тренироваться"
              onClick={() => onPractice(testId)}
            >
              <span>
                {official ? <Dumbbell /> : <Play fill="currentColor" />}
              </span>
              Тренировка
            </button>
          )}
          {reviewId && (
            <button
              type="button"
              aria-label="Смотреть ответы"
              onClick={() => onViewAnswers(testId, reviewId)}
            >
              <span>
                <Eye />
              </span>
              Ответы
            </button>
          )}
        </div>
      )}
    </aside>
  );
}
