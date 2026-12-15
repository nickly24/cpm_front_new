// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { StaffJournalWithReport } from "./journal";

const session = vi.hoisted(() => ({
  read: vi.fn(),
  execute: vi.fn(),
  user: {
    role: "admin", organization_admin: true, organization_id: 1, account_id: 31, division_id: 2,
    organizations: [{ id: 1, divisions: [{ id: 2, name: "Сборная", permissions: { attendance: { view: true, edit: false } } }] }],
  },
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: session.user }) }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: vi.fn() }));
vi.mock("@/lib/bff/attendance", async original => ({
  ...await original<typeof import("@/lib/bff/attendance")>(), readAttendance: session.read,
}));
vi.mock("./shared", async original => ({
  ...await original<typeof import("./shared")>(),
  useAction: () => ({ busy: false, pending: null, execute: session.execute, recovery: "idle" }),
  ActionNotice: () => null,
}));
vi.mock("@tanstack/react-virtual", () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getVirtualItems: () => Array.from({ length: count }, (_, index) => ({ index, start: index * 60, end: (index + 1) * 60 })),
    getTotalSize: () => count * 60,
  }),
}));

const student = { account_id: 41, full_name: "Ученик А", group_id: 8, group_name: "А", school_id: 7, school_name: "Школа", class: 9 };
const present = { id: 4, name: "Присутствовал", code: "present", mark: "П", is_active: true, color: "#228844", counts_as_present: true };
const archived = { ...present, id: 5, name: "По заявлению", is_active: false, mark: "З" };
const day = { id: 3, date: "2026-12-01", comment: "", lesson_ids: [], division_id: 2, has_history: true };
const byName = (name: string) => screen.getByRole("button", { name });
beforeEach(() => {
  vi.clearAllMocks();
  session.user.role = "admin";
  session.read.mockResolvedValue({
    revision: 21,
    value: {
      journal: {
        organization_id: 1, division_id: 2, days: [day], counts_by_type_code: {}, unmarked_is_absent: false,
        entries: [{ id: 20, account_id: 41, full_name: student.full_name, class_day_id: 3, type: archived, zap_id: 5 }],
      },
      students: [student, { ...student, account_id: 42, full_name: "Ученик Б", class: 10 }],
      types: [present, archived],
    },
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("keeps active filters removable after collapsing and combines them with name search", async () => {
  render(<StaffJournalWithReport/>);
  await screen.findByText(student.full_name);
  fireEvent.click(byName("Фильтры"));
  fireEvent.change(screen.getByLabelText("Класс"), { target: { value: "9" } });
  fireEvent.click(byName("Фильтры"));
  expect(screen.queryByText("Ученик Б")).toBeNull();
  fireEvent.change(screen.getByLabelText("Поиск ученика"), { target: { value: "ученик б" } });
  expect(screen.getByText("По выбранным фильтрам учеников нет.")).toBeTruthy();
  fireEvent.click(byName("Убрать фильтр «Класс · 9»"));
  expect(screen.getByText("Ученик Б")).toBeTruthy();
  expect(screen.queryByText(student.full_name)).toBeNull();
  expect(session.read).toHaveBeenCalledTimes(1);
});

it("preserves archived entries linked to leave and prevents removal of days with history", async () => {
  render(<StaffJournalWithReport/>);
  const linked = await screen.findByLabelText("Отметка Ученик А 2026-12-01") as HTMLSelectElement;
  expect(linked.disabled).toBe(true);
  expect(linked.selectedOptions[0].text).toBe("По заявлению · архив");
  fireEvent.click(screen.getByRole("button", { name: /День занятий,/ }));
  expect((byName("Удалить день") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(byName("Закрыть"));
  fireEvent.change(screen.getByLabelText("Отметка Ученик Б 2026-12-01"), { target: { value: "4" } });
  expect(session.execute).toHaveBeenCalledTimes(1);
  expect(session.execute.mock.calls[0][0]).toMatchObject({
    revision: 21, path: "/divisions/2/class-days/3/attendance", method: "POST",
    data: { account_id: 42, attendance_type_id: 4 },
  });
});

it("shows existing marks and type descriptions to a delegated viewer without write controls", async () => {
  session.user.role = "staff_admin";
  render(<StaffJournalWithReport/>);
  await screen.findByText(student.full_name);
  expect(screen.queryByRole("button", { name: "Создать день занятий" })).toBeNull();
  expect(screen.queryByLabelText(/Отметка Ученик/)).toBeNull();
  fireEvent.click(byName("Типы посещений"));
  const dialog = within(screen.getByRole("dialog", { name: "Типы посещений" }));
  expect(dialog.getByText("Присутствовал")).toBeTruthy();
  expect(dialog.queryByRole("button", { name: /Создать тип|Изменить тип|Архивировать тип/ })).toBeNull();
  expect(session.execute).not.toHaveBeenCalled();
});
