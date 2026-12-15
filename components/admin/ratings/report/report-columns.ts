import type { RatingsReportColumn } from "@/lib/admin/ratings-report-types";

export type ReportBand = "summary" | "homework" | "exam" | "test";
export interface GridColumn extends RatingsReportColumn {
  band: ReportBand;
  fold?: { name: string; count: number };
  parentKey?: string;
}

const titles = {
  summary: "Сводка", homework: "Домашние задания", exam: "Экзамены", test: "Тесты",
};

function directionName(column: RatingsReportColumn) {
  // The current report names the average itself. Older reports call it
  // "Среднее" and carry the subject in group_label on both columns.
  return column.group_label?.trim() || (column.kind === "test_direction" ? column.label.trim() : "");
}

// Reorder only the grid. Each value (including an average) still belongs
// to its original published key, and the workbook keeps all its columns.
export function organizeColumns(source: RatingsReportColumn[]): GridColumn[] {
  const result: GridColumn[] = [];
  function append(band: ReportBand, column: RatingsReportColumn, parentKey?: string) {
    result.push({ ...column, band, parentKey });
  }
  function section(band: ReportBand, name: string, average: RatingsReportColumn | undefined, details: RatingsReportColumn[]) {
    if (average) {
      const label = band === "test" ? name : "Средний балл";
      result.push({ ...average, label, band, fold: details.length ? { name, count: details.length } : undefined });
    }
    // Details with no published average must remain accessible.
    for (const column of details) append(band, column, average?.key);
  }

  const totals = new Map(source.filter(c => c.kind === "summary").map(c => [c.key, c]));
  for (const column of totals.values()) {
    if (!["sum_homework", "sum_exams", "sum_tests"].includes(column.key)) append("summary", column);
  }
  for (const kind of ["homework", "exam"] as const) {
    const average = totals.get(kind === "homework" ? "sum_homework" : "sum_exams");
    section(kind, titles[kind], average, source.filter(c => c.kind === kind));
  }
  const overall = totals.get("sum_tests");
  if (overall) append("test", { ...overall, label: "Средний балл" });

  const directions = source.filter(c => c.kind === "test_direction");
  const byName = new Map(directions.map(c => [directionName(c).toLowerCase(), c.key]));
  const byGroup = new Map(directions.filter(c => c.group_key).map(c => [c.group_key, c.key]));
  const tests = new Map<string | undefined, RatingsReportColumn[]>();
  for (const column of source) {
    if (column.kind !== "test") continue;
    const key = byGroup.get(column.group_key) ?? byName.get(directionName(column).toLowerCase());
    const list = tests.get(key) ?? [];
    list.push(column);
    tests.set(key, list);
  }
  for (const average of directions) {
    section("test", directionName(average), average, tests.get(average.key) ?? []);
  }
  for (const column of tests.get(undefined) ?? []) append("test", column);
  return result;
}

export function groupColumns(columns: GridColumn[]) {
  const groups: {
    kind: ReportBand;
    label: string;
    firstColumnKey: string;
    count: number;
    toggleKey?: string;
  }[] = [];
  for (const column of columns) {
    const last = groups.at(-1);
    const kind = column.band;
    const detail = kind === "test" && column.kind === "test";
    const subject = detail && directionName(column);
    const label = subject ? `Тесты · ${subject}` : titles[kind];
    const toggleKey = kind !== "test" && column.fold ? column.key : column.parentKey;
    if (last && last.label === label && last.toggleKey === toggleKey) {
      last.count++;
    } else {
      groups.push({ kind, label, firstColumnKey: column.key, count: 1, toggleKey });
    }
  }
  return groups;
}
