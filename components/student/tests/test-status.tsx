import {
  TESTS_STATUS_LABELS,
  type TestStatus as Status,
} from "@/lib/student/tests-types";
import styles from "./tests.module.css";

export function TestStatus({ status, id }: { status: Status; id?: string }) {
  return (
    <span id={id} className={styles.testStatus} data-status={status}>
      {TESTS_STATUS_LABELS[status]}
    </span>
  );
}
