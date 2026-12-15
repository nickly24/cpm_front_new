// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { User } from "@/lib/auth/types";
import { todayISO } from "@/lib/schedule/utils";
import { ADMIN_SECTION_DESCRIPTIONS } from "@/lib/navigation/admin-sections";
import { AdminDashboardSection } from "./admin-dashboard-section";

const mocks = vi.hoisted(() => ({
  user: null as User | null,
  summary: vi.fn(),
  queue: vi.fn(),
  domain: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("@/lib/bff/client", () => ({ domain: mocks.domain }));
vi.mock("@/lib/homework-files/api", () => ({ homeworkFilesApi: { queue: mocks.queue } }));
vi.mock("@/lib/bff/core-admin", () => ({ coreDashboard: mocks.summary, coreError: (e: Error) => e }));
vi.mock("next/link", () => ({ default: (props: ComponentProps<"a">) => <a {...props} /> }));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user = { id: 7, role: "admin", organization_admin: true, organization_id: 8, division_id: 9, full_name: "Демо Администратор" };
  mocks.summary.mockResolvedValue({ division_name: "Учебная", totals: { students: 0, staff: null, schools: null, groups: 3 } });
  mocks.queue.mockResolvedValue({ items: [{ id: 11, student_name: "Ученик", homework_name: "Работа", state: "submitted" }], total: 27 });
  const event = { id: 1, organization_id: 8, division_id: 9, date: todayISO(), start_time: "12:00", end_time: "13:00", lesson_name: "Занятие группы" };
  mocks.domain.mockImplementation(async (path: string) => path === "/attendance/calendars"
    ? { value: [{ division_id: 9 }] }
    : { value: { organization_id: 8, events: [event, { ...event, id: 2, division_id: 10, lesson_name: "Другая группа" }] } });
});
afterEach(cleanup);

it("shows only visible admin entries, the filtered totals, the refresh control and the eight shortcuts", async () => {
  render(<AdminDashboardSection />);
  const menu = within(screen.getByRole("navigation", { name: "Быстрый доступ" }));
  expect(menu.getAllByRole("link")).toHaveLength(8);
  expect(menu.getByText("Пользователи").closest("a")?.getAttribute("href")).toBe("/cabinet/admin/users");
  for (const [id, description] of Object.entries(ADMIN_SECTION_DESCRIPTIONS)) {
    if (["telegram-bot", "monitoring", "homework-archive", "test-results"].includes(id)) expect(screen.queryByText(description)).toBeNull();
    else expect(screen.getByText(description).closest("a")?.getAttribute("href")).toBe("/cabinet/admin/" + id);
  }
  const summary = await screen.findByRole("region", { name: "Данные выбранного подразделения" });
  expect(summary.textContent).toContain("Ученики: 0");
  expect(summary.textContent).not.toContain("Персонал");
  fireEvent.click(within(summary).getByRole("button", { name: "Обновить данные" }));
  expect(mocks.summary).toHaveBeenCalledTimes(2);
  await screen.findByText("Ученик");
  expect(mocks.queue).toHaveBeenCalledWith({ limit: 5 });
  await screen.findByText("Занятие группы");
  expect(screen.queryByText("Другая группа")).toBeNull();
  expect(mocks.domain.mock.calls[1][0]).toMatch(/^\/attendance\/schedule\?division_ids=9&date_from=/);
  fireEvent.click(screen.getByRole("button", { name: "Следующая неделя" }));
  await screen.findByText("На этот день нет занятий.");
});

it("keeps staff navigation scoped and does not read previews without active permissions", async () => {
  mocks.user = {
    id: 3, role: "staff_admin", organization_id: 8, division_id: 9, full_name: "Сотрудник",
    permissions: { dashboard: { view: true, edit: false }, tests: { view: true, edit: false } },
  };
  render(<AdminDashboardSection />);
  await screen.findByText("Учебная");
  const links = within(screen.getByRole("navigation")).getAllByRole("link");
  expect(links.map(link => link.getAttribute("href"))).toEqual(["/cabinet/staff_admin/tests", "/cabinet/staff_admin/schedule"]);
  expect(screen.queryByText("Очередь работ")).toBeNull();
  expect(screen.queryByText("Доступ и роли")).toBeNull();
  expect(mocks.domain).not.toHaveBeenCalled();
  expect(mocks.queue).not.toHaveBeenCalled();
});

it("does not open a different division calendar when this one is unavailable", async () => {
  mocks.domain.mockResolvedValueOnce({ value: [{ division_id: 10 }] });
  mocks.queue.mockRejectedValueOnce(new Error("denied"));
  render(<AdminDashboardSection />);
  await screen.findByText("В этом подразделении нет доступного календаря.");
  await waitFor(() => expect(screen.getByText("Не удалось загрузить очередь.")).toBeTruthy());
  expect(mocks.domain).toHaveBeenCalledTimes(1);
  expect(screen.queryByText("В очереди пока нет работ.")).toBeNull();
});
