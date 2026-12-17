import { useId } from "react";
import styles from "@/components/student/tests/tests.module.css";
import {
  formatTestDateCompact,
  formatTestPeriod,
  getTestDirectionLabel,
  getTestId,
  getTestTitle,
  isExternalTest,
} from "@/lib/student/tests-api";
import type { StudentTestItem } from "@/lib/student/tests-types";
import { TestStatus } from "./test-status";
import { CalendarRange } from "lucide-react";

interface TestsListItemProps {
  test: StudentTestItem;
  selected: boolean;
  onSelect: (testId: string) => void;
  showDirection?: boolean;
}

export function TestsListItem({
  test,
  selected,
  onSelect,
  showDirection = false,
}: TestsListItemProps) {
  const statusId = useId();
  const external = isExternalTest(test);
  const testId = getTestId(test);
  const directionLabel =
    showDirection || test.multiMode ? getTestDirectionLabel(test) : null;
  const dateLine = external
    ? formatTestDateCompact(test.date)
    : formatTestPeriod(test.startDate, test.endDate);

  return (
    <article className={styles.testCard}>
      <button
        type="button"
        className={`${styles.listItem} ${selected ? styles.listItemSelected : ""}`.trim()}
        onClick={() => onSelect(testId)}
        aria-label={getTestTitle(test)}
        aria-describedby={statusId}
      >
        <span className={styles.itemHeading}>
          {directionLabel && (
            <span className={styles.listItemDirection}>{directionLabel}</span>
          )}
          <TestStatus
            id={statusId}
            status={external ? "external" : test.status}
          />
        </span>

        <span className={styles.listItemTitle}>{getTestTitle(test)}</span>

        <div className={styles.listItemMetaRows}>
          <span className={styles.listItemMetaLine}>
            <CalendarRange size={13} className={styles.listItemMetaIcon} />
            {dateLine}
          </span>
        </div>

        {external ? (
          <span className={styles.listItemMeta}>
            Результат вне платформы CPM
          </span>
        ) : test.canResume ? (
          <span className={styles.listItemMetaAccent}>
            Есть незавершённая попытка
          </span>
        ) : null}
      </button>
    </article>
  );
}
