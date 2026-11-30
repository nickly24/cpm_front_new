import styles from "./admin-tests.module.css";

interface QuestionLimitFieldProps {
  limit?: number | null;
  total: number;
  disabled?: boolean;
  onChange: (value: number | null) => void;
}

export function QuestionLimitField({ limit, total, disabled, onChange }: QuestionLimitFieldProps) {
  return (
    <div className={styles.fieldRow}>
      <label className={styles.field}>
        <span className={styles.fieldLabel}>Выдача вопросов в этом подразделении</span>
        <select
          className={styles.select}
          value={limit == null ? "all" : "random"}
          disabled={disabled}
          onChange={event => onChange(event.target.value === "all" ? null : Math.max(1, total))}
        >
          <option value="all">Все вопросы</option>
          <option value="random" disabled={total === 0}>Случайные вопросы</option>
        </select>
      </label>
      {limit != null && (
        <label className={styles.field}>
          <span className={styles.fieldLabel}>Сколько выдать из {total}</span>
          <input
            className={styles.input}
            type="number"
            min={1}
            max={total}
            step={1}
            required
            value={limit || ""}
            disabled={disabled}
            onChange={event => onChange(Number(event.target.value))}
          />
        </label>
      )}
    </div>
  );
}
