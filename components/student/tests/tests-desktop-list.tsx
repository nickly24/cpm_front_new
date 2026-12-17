import { useId } from "react";
import {
  getExternalScore,
  getTestDirectionLabel,
  getTestId,
  getTestTitle,
  isExternalTest,
  formatTestPeriod,
  formatTestDateCompact,
  formatTestScore,
} from "@/lib/student/tests-api";
import type { StudentTestItem, TestSession } from "@/lib/student/tests-types";
import { TestStatus } from "./test-status";
import styles from "../shared/desktop-catalog.module.css";

export function getCatalogTestScore(
  test: StudentTestItem,
  session?: TestSession,
): number | null {
  if (isExternalTest(test)) return getExternalScore(test);
  if (
    test.status !== "completed" ||
    (session?.calculationStatus && session.calculationStatus !== "ready")
  )
    return null;
  return typeof session?.score === "number" && Number.isFinite(session.score)
    ? session.score
    : null;
}
export function TestsDesktopList({
  tests,
  sessions,
  onSelect,
}: {
  tests: StudentTestItem[];
  sessions: Map<string, TestSession>;
  onSelect: (id: string) => void;
}) {
  const prefix = useId();
  return (
    <div className={styles.testsList}>
      <div className={styles.columns} aria-hidden>
        <span>Тест</span>
        <span>Период</span>
        <span>Статус</span>
        <span>Балл</span>
      </div>
      {tests.map((test) => {
        const id = getTestId(test),
          external = isExternalTest(test),
          status = external ? "external" : test.status;
        const statusId = prefix + id;
        const score = getCatalogTestScore(test, sessions.get(id));
        return (
          <article className={styles.row} key={id}>
            <button
              type="button"
              className={styles.rowButton}
              aria-label={getTestTitle(test)}
              aria-describedby={statusId}
              onClick={() => onSelect(id)}
            >
              <span className={styles.title}>
                <small>{getTestDirectionLabel(test)}</small>
                <strong>{getTestTitle(test)}</strong>
                {test.canResume ? <em>Есть незавершённая попытка</em> : null}
              </span>
              <span className={styles.meta}>
                {external
                  ? formatTestDateCompact(test.date)
                  : formatTestPeriod(test.startDate, test.endDate)}
              </span>
              <TestStatus id={statusId} status={status} />
              <span className={styles.score}>
                {score !== null ? (
                  <>
                    <strong>{formatTestScore(score)}</strong>
                    <small>/ 100</small>
                  </>
                ) : (
                  <span aria-label="Результат пока недоступен">—</span>
                )}
              </span>
            </button>
          </article>
        );
      })}
    </div>
  );
}
