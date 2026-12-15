// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminHomeworkSection } from "./admin-homework-section";
import { AdminHomeworkWorkspace } from "./admin-homework-workspace";
import { fetchAdminHomeworks } from "@/lib/admin/admin-homework-api";
import { fetchProctorHomeworks } from "@/lib/proctor/proctor-api";

const { user, domain, setImmersive } = vi.hoisted(() => ({
  user: { role: "staff_admin", permissions: { assignments: { view: true, edit: true } } },
  domain: vi.fn(),
  setImmersive: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("next/navigation", () => ({ usePathname: () => "/cabinet/staff_admin/assignments" }));
vi.mock("@/contexts/cabinet-chrome-context", () => ({ useCabinetChrome: () => ({ setImmersive }) }));
vi.mock("@/lib/bff/client", () => ({ domain }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));

const homework = { id: 9, type_name: "Зачёт", deadline: "2026-11-12T00:00:00Z", name: "Основы права", published: 1 };
const analytics = { total_students: 425, submitted: 170, in_progress: 0, overdue: 255, average_score: 82.5 };
const path = "/homework/assignments/9/students";
const summary = path + "?view=summary";

beforeEach(() => {
  user.permissions.assignments.edit = true;
  domain.mockReset().mockImplementation(async (url: string) => {
    const { pathname, searchParams: params } = new URL(url, "http://localhost");
    if (url === "/homework/types") return { items: [{ id: 1, name: homework.type_name }] };
    if (url === summary) return { homework, analytics };
    if (pathname === "/homework/assignments" && params.get("view") === "admin") {
      const page = Number(params.get("page"));
      return {
        items: [{ ...homework, name: "Задание " + page }],
        pagination: { current_page: page, total_pages: 43, total_items: 425, items_per_page: 10 },
      };
    }
    if (pathname === path && params.get("view") === "compact") {
      const offset = Number(params.get("offset"));
      const graded = params.get("status") === "submitted";
      return {
        items: [{
          account_id: 12, full_name: "Ученик " + (offset + 1), submission_state: graded ? "graded" : "in_review",
          legacy_result: graded ? { id: 20, result: 0, status: 1, date_pass: "2026-11-13" } : null,
        }],
        deadline: homework.deadline, total: graded ? 170 : 425, has_more: true, limit: 10, offset,
      };
    }
    throw new Error("Лишний запрос " + url);
  });
});
afterEach(cleanup);

it("requests one catalog page and one summary in StrictMode, refreshes and edits from the returned data", async () => {
  render(<StrictMode><AdminHomeworkSection /></StrictMode>);
  await screen.findByText("Задание 1");
  expect(domain.mock.calls.map(([url]) => url).sort()).toEqual([
    "/homework/assignments?view=admin&page=1&limit=10&status=all", "/homework/types",
  ]);
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  await screen.findByText("Задание 2");
  expect(domain).toHaveBeenCalledTimes(3);
  expect(domain.mock.lastCall?.[0]).toContain("page=2&limit=10");
  fireEvent.click(screen.getByRole("button", { name: "Открыть" }));
  await screen.findByText("82.5");
  expect(screen.getByText("425")).toBeTruthy();
  expect(screen.getByText("255")).toBeTruthy();
  expect(domain).toHaveBeenCalledTimes(4);
  expect(domain.mock.lastCall?.[0]).toBe(summary);
  domain.mockResolvedValueOnce({ homework: { ...homework, name: "Обновлённое" }, analytics });
  fireEvent.click(screen.getByRole("button", { name: "Обновить" }));
  await screen.findByRole("heading", { name: "Обновлённое" });
  expect(domain).toHaveBeenCalledTimes(5);
  fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
  await screen.findByText("Редактирование домашнего задания");
  await waitFor(() => expect(screen.getByDisplayValue("Обновлённое")).toBeTruthy());
  expect(screen.getByDisplayValue("2026-11-12")).toBeTruthy();
  expect(screen.getByDisplayValue("Зачёт")).toBeTruthy();
});

it("paginates the student list on demand and resets to the first page on a filter change", async () => {
  user.permissions.assignments.edit = false;
  render(<StrictMode><AdminHomeworkWorkspace homeworkId={9} onBack={vi.fn()} onEdit={vi.fn()} /></StrictMode>);
  await screen.findByText("82.5");
  expect(screen.queryByRole("button", { name: "Редактировать" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Студенты" }));
  await screen.findByText("Ученик 1");
  expect(screen.getByText("На проверке")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "2" }));
  await screen.findByText("Ученик 11");
  fireEvent.change(screen.getByLabelText("Статус задания"), { target: { value: "submitted" } });
  await screen.findByText("сдано");
  expect(screen.getByText("0")).toBeTruthy();
  expect(screen.getByText("170 записей")).toBeTruthy();
  expect(domain.mock.calls.map(([url]) => url)).toEqual([
    summary, path + "?view=compact&limit=10&offset=0", path + "?view=compact&limit=10&offset=10",
    path + "?view=compact&limit=10&offset=0&status=submitted",
  ]);
  expect(domain.mock.calls[1][1].signal.aborted).toBe(true);
});

it("offers retry on a failed summary without falling back to all cursor pages", async () => {
  domain.mockRejectedValueOnce(new Error("Сводка недоступна"));
  render(<AdminHomeworkWorkspace homeworkId={9} onBack={vi.fn()} onEdit={vi.fn()} />);
  expect((await screen.findByRole("alert")).textContent).toBe("Сводка недоступна");
  expect(screen.getByRole("button", { name: "Редактировать" }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Обновить" }));
  await screen.findByText("82.5");
  expect(domain.mock.calls.map(([url]) => url)).toEqual([summary, summary]);
});

it("forwards admin filters and cancellation without changing the proctor catalog", async () => {
  const { signal } = new AbortController();
  await fetchAdminHomeworks({ page: 3, type: "Зачёт", status: "hidden", search: " Один % " }, signal);
  const [url, options] = domain.mock.calls[0];
  expect(Object.fromEntries(new URL(url, "http://local").searchParams)).toEqual({
    view: "admin", page: "3", limit: "10", status: "hidden", search: "Один %", type: "Зачёт",
  });
  expect(options.signal).toBe(signal);
  domain.mockResolvedValueOnce({ items: [homework], has_more: false });
  await fetchProctorHomeworks();
  expect(domain.mock.lastCall?.[0]).toBe("/homework/assignments?limit=200");
});
