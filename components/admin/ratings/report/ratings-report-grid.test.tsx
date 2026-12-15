// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import type { RatingsReportColumn, RatingsReportStudent } from "@/lib/admin/ratings-report-types";
import { buildValueMap } from "@/lib/admin/ratings-report-utils";
import { RatingsReportGrid } from "./ratings-report-grid";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function setup(width: number) {
  const columns: RatingsReportColumn[] = Array.from({ length: 160 }, (_, index) => ({
    key: `column_${index}`,
    kind: index < 40 ? "test_direction" : "test",
    label: `Столбец ${index}`,
  }));
  // jsdom has no layout. Supply just the sizes, leaving the real virtualizers
  // and their scroll handlers active.
  vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(width);
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(300);
  const students: RatingsReportStudent[] = Array.from({ length: 425 }, (_, index) => ({
    student_id: index + 1, rating_id: index + 1, place: index + 1, full_name: `Ученик ${index + 1}`,
    class: 10, group_id: null, group_name: null, school_id: null, school_name: null,
    school_short_name: null, homework: 0, exams: 0, tests: 0, final: 0,
  }));
  const valueMap = buildValueMap([
    { student_id: 1, column_key: "column_0", score: 0, status: "Первый результат" },
    { student_id: 1, column_key: "column_40", score: 72.25, status: "Тест" },
    { student_id: 425, column_key: "column_159", score: 100, status: "Последний результат" },
  ]);
  const props = {
    students, columns, valueMap, filterOptions: null,
    sortKey: "final" as const, sortDir: "desc" as const, onSort: vi.fn(),
    searchFio: "", onSearchFioChange: vi.fn(),
    classFilter: "all", onClassFilterChange: vi.fn(),
    schoolFilter: "all", onSchoolFilterChange: vi.fn(),
    groupFilter: "all", onGroupFilterChange: vi.fn(),
  };
  const { container, rerender } = render(<RatingsReportGrid {...props} />);
  const table = container.querySelector("table")!;
  const scroll = (left: number, top = 0) => {
    const wrap = table.parentElement!;
    wrap.scrollLeft = left;
    wrap.scrollTop = top;
    fireEvent.scroll(wrap);
  };
  return { props, table, scroll, rerender };
}

it("renders a window of scores, keeping all headers and the full column span on both axes", () => {
  const { table, scroll } = setup(900);
  expect(screen.getByTitle("0 · Первый результат")).toBeTruthy();
  expect(screen.queryByTitle("72.25 · Тест")).toBeNull();
  expect(table.tHead!.rows[1].cells).toHaveLength(160);
  expect(table.tBodies[0].rows.length).toBeLessThan(50);
  function checkSpan() {
    const row = table.querySelector<HTMLTableRowElement>("tbody tr[data-index]")!;
    expect(row.cells.length).toBeLessThan(40);
    expect(Array.from(row.cells).reduce((sum, cell) => sum + cell.colSpan, 0)).toBe(165);
  }
  checkSpan();
  scroll(598 + 40 * 136);
  expect(screen.queryByTitle("0 · Первый результат")).toBeNull();
  expect(screen.getByTitle("72.25 · Тест")).toBeTruthy();
  checkSpan();
  scroll(598 + 40 * 136 + 120 * 112 - 900, 425 * 44 - 300);
  expect(screen.getByTitle("100 · Последний результат")).toBeTruthy();
  checkSpan();
  scroll(0);
  expect(screen.getByTitle("0 · Первый результат")).toBeTruthy();
});

it("keeps controls and group bands available on narrow screens and after filtering", () => {
  const { table, props, scroll, rerender } = setup(390);
  scroll(598 + 40 * 136);
  expect(screen.getByTitle("72.25 · Тест")).toBeTruthy();
  expect(table.tHead!.rows[0].cells[5].colSpan).toBe(160);
  fireEvent.click(screen.getByRole("button", { name: "ФИО" }));
  expect(props.onSort).toHaveBeenCalledWith("fio");
  fireEvent.change(screen.getByLabelText("Поиск по ФИО"), { target: { value: "Уч" } });
  expect(props.onSearchFioChange).toHaveBeenCalledWith("Уч");
  rerender(<RatingsReportGrid {...props} students={[]} />);
  expect(screen.getByText("Нет учеников по выбранным фильтрам")).toBeTruthy();
  expect(screen.getByLabelText("Фильтр по группе")).toBeTruthy();
});

it("keeps filters outside the scrolling pane and clears all selections together", () => {
  const { table, props, rerender } = setup(900);
  const reset = screen.getByRole("button", { name: "Сбросить фильтры" }) as HTMLButtonElement;
  expect(reset.disabled).toBe(true);
  const controls = screen.getByRole("group", { name: "Фильтры отчёта" });
  expect(table.parentElement!.contains(controls)).toBe(false);
  rerender(<RatingsReportGrid {...props} searchFio="Ученик" groupFilter="1" schoolFilter="2" classFilter="10" />);
  fireEvent.click(reset);
  expect(props.onSearchFioChange).toHaveBeenCalledWith("");
  expect(props.onGroupFilterChange).toHaveBeenCalledWith("all");
  expect(props.onSchoolFilterChange).toHaveBeenCalledWith("all");
  expect(props.onClassFilterChange).toHaveBeenCalledWith("all");
});

it("locates a score column, keeping the row and reserving room for rank and name", () => {
  const { table, scroll } = setup(900);
  const pane = table.parentElement!;
  const column = table.tHead!.rows[1].cells[84];
  Object.defineProperty(column, "offsetLeft", { value: 5000 });
  scroll(0, 1650);
  const jump = screen.getByRole("button", { name: "Перейти к столбцу" });
  fireEvent.click(jump);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "столбец 84" } });
  fireEvent.click(screen.getByRole("option", { name: "Столбец 84" }));
  expect(column.dataset.target).toBe("true");
  expect(pane.scrollLeft).toBe(5000 - 294);
  expect(pane.scrollTop).toBe(1650);
  fireEvent.click(jump);
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "в начало" } });
  fireEvent.click(screen.getByRole("option", { name: "В начало таблицы" }));
  expect(pane.scrollLeft).toBe(0);
  expect(pane.scrollTop).toBe(1650);
});

it("keeps the published score on fold and opens the matching section for a jump", () => {
  const { table, props, rerender } = setup(1250);
  const columns: RatingsReportColumn[] = [
    { key: "sum_homework", kind: "summary", label: "ДЗ" },
    { key: "hw", kind: "homework", label: "Задание" },
    { key: "dir", kind: "test_direction", label: "Уголовное право" },
    { key: "test", kind: "test", group_label: "Уголовное право", label: "Тест 1" },
  ];
  const valueMap = buildValueMap([
    { student_id: 1, column_key: "sum_homework", score: 87.5 },
    { student_id: 1, column_key: "hw", score: 100 },
    { student_id: 1, column_key: "dir", score: 59.75 },
    { student_id: 1, column_key: "test", score: 0 },
  ]);
  rerender(<RatingsReportGrid {...props} columns={columns} valueMap={valueMap} />);
  const scores = () => Array.from(table.querySelectorAll('tr[data-index="0"] td > div')).map(td => td.textContent);
  expect(scores()).toEqual(["87.50", "59.75"]);
  fireEvent.click(screen.getByRole("button", { name: "Домашние задания" }));
  expect(scores()).toEqual(["87.50", "100", "59.75"]);
  fireEvent.click(screen.getByRole("button", { name: "Перейти к столбцу" }));
  fireEvent.click(screen.getByRole("option", { name: /Тест 1/ }));
  expect(scores()).toEqual(["87.50", "100", "59.75", "0"]);
  const direction = screen.getByRole("button", { name: "Уголовное право · Средний балл" });
  expect(direction.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(direction);
  expect(scores()).toEqual(["87.50", "100", "59.75"]);
  fireEvent.click(screen.getByRole("button", { name: "Свернуть всё" }));
  expect(scores()).toEqual(["87.50", "59.75"]);
  fireEvent.click(screen.getByRole("button", { name: "Развернуть всё" }));
  expect(scores()).toEqual(["87.50", "100", "59.75", "0"]);
});
