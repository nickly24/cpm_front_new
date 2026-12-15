import { expect, it } from "vitest";
import type { RatingsReportColumn } from "@/lib/admin/ratings-report-types";
import { groupColumns, organizeColumns } from "./report-columns";

it("pairs published averages with their own work without reordering the source workbook", () => {
  const source: RatingsReportColumn[] = [
    { key: "sum_homework", label: "ДЗ", kind: "summary" },
    { key: "sum_exams", label: "Экзамены", kind: "summary" },
    { key: "sum_tests", label: "Тесты", kind: "summary" },
    { key: "sum_final", label: "Итог", kind: "summary" },
    { key: "hw_4", label: "Задание", kind: "homework" },
    { key: "exam_9", label: "Экзамен", kind: "exam" },
    { key: "exam_repeat_2_9", label: "Пересдача", kind: "exam" },
    { key: "dir_a", label: "Право", kind: "test_direction" },
    { key: "dir_b", label: "История", kind: "test_direction" },
    { key: "test_internal_1", label: "Первый", kind: "test", group_label: "История" },
    { key: "test_internal_2", label: "Второй", kind: "test", group_label: "Право" },
    { key: "test_external_1", label: "Третий", kind: "test", group_label: " история " },
  ];
  const before = structuredClone(source);
  const columns = organizeColumns(source);
  expect(source).toEqual(before);
  expect(columns.map(c => c.key)).toEqual([
    "sum_final", "sum_homework", "hw_4", "sum_exams", "exam_9", "exam_repeat_2_9",
    "sum_tests", "dir_a", "test_internal_2", "dir_b", "test_internal_1", "test_external_1",
  ]);
  const folded = columns.filter(c => !c.parentKey);
  expect(folded.map(c => c.fold?.count)).toEqual([undefined, 1, 2, undefined, 1, 2]);
  expect(groupColumns(folded).map(g => [g.label, g.count])).toEqual([
    ["Сводка", 1], ["Домашние задания", 1], ["Экзамены", 1], ["Тесты", 3],
  ]);
});

it("handles legacy averages and preserves tests without a matching average", () => {
  const columns = organizeColumns([
    { key: "td_a", kind: "test_direction", label: "Среднее", group_label: "История", group_key: "group_a" },
    { key: "ts_a", kind: "test", label: "А", group_key: "group_a" },
    { key: "ts_b", kind: "test", label: "Б", group_label: "Другое" },
    { key: "ts_c", kind: "test", label: "В" },
  ]);
  expect(columns[0].label).toBe("История");
  expect(columns[1].parentKey).toBe("td_a");
  expect(columns.filter(c => !c.parentKey).map(c => c.key)).toEqual(["td_a", "ts_b", "ts_c"]);
});
