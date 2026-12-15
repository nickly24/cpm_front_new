// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminTestSessionsPanel } from "./admin-test-sessions-panel";
import { AdminTestAttemptsPanel } from "./admin-test-attempts-panel";

const { sessions, attempts, details, review } = vi.hoisted(() => ({
  sessions: vi.fn(), attempts: vi.fn(), details: vi.fn(), review: vi.fn(),
}));
vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));
vi.mock("@/components/admin/admin-section-access", () => ({ useAdminSectionAccess: () => ({ canEdit: false }) }));
vi.mock("@/lib/bff/tests-admin", () => ({
  calculationLabel: (v: string) => v, testsCalculationHistory: async () => [],
}));
vi.mock("@/lib/admin/admin-tests-monitoring-api", () => ({
  fetchAdminTestSessions: sessions, fetchAdminSessionDetail: details, fetchAdminTestAttempts: attempts,
}));
vi.mock("@/lib/student/test-review-api", () => ({ fetchTestSessionReview: review }));

const pagination = { page: 1, limit: 10, total: 2, totalPages: 1, hasNext: false, hasPrev: false };
const row = { sessionId: "s", studentId: 1, studentFullName: "Ученик 1", calculationStatus: "ready", revision: 2 };
function list(status: string) {
  return { pagination, sessions: [row, {
    ...row, sessionId: "other", studentId: 2, studentFullName: "Ученик 2", calculationStatus: status,
  }] };
}
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval"] });
  vi.resetAllMocks();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

it("polls one page until a terminal status, without reopening another student's review", async () => {
  sessions.mockResolvedValueOnce(list("processing")).mockResolvedValue(list("failed"));
  details.mockResolvedValue({ studentFullName: row.studentFullName, session: { calculationStatus: "ready" } });
  review.mockResolvedValue({ success: true, review: { items: [] } });
  await act(async () => { render(<StrictMode><AdminTestSessionsPanel testId="t" /></StrictMode>); });
  expect(sessions).toHaveBeenCalledTimes(1);
  await act(async () => { fireEvent.click(screen.getAllByRole("button", {name: "Детали"})[0]); });
  expect(details).toHaveBeenCalledWith("s", row);
  await act(async () => { await vi.advanceTimersByTimeAsync(5000); });
  expect(sessions).toHaveBeenCalledTimes(2);
  expect(review).toHaveBeenCalledTimes(1);
  await act(async () => { await vi.advanceTimersByTimeAsync(15000); });
  expect(sessions).toHaveBeenCalledTimes(2);
  expect(details).toHaveBeenCalledTimes(1);
});

it("renders compact active attempts and requests the next page exactly once", async () => {
  attempts.mockImplementation(async (_: string, {page}: {page: number}) => ({
    pagination: { ...pagination, page, total: 11, totalPages: 2, hasNext: page === 1, hasPrev: page === 2 },
    attempts: [{ attemptId: "a", studentFullName: "Ученик " + page,
      answeredCount: 3, totalQuestions: 10, status: "expired_pending_upload", timeExpired: true }],
  }));
  await act(async () => { render(<StrictMode><AdminTestAttemptsPanel testId="t" /></StrictMode>); });
  expect(screen.getByText("Время вышло")).toBeTruthy();
  expect(screen.getByText("3/10")).toBeTruthy();
  await act(async () => { fireEvent.click(screen.getByRole("button", {name: "Вперёд →"})); });
  expect(screen.getByText("Ученик 2")).toBeTruthy();
  expect(attempts.mock.calls.map(([, q]) => [q.page, q.status])).toEqual([[1,"active"], [2,"active"]]);
});

it.each(["sessions", "attempts"] as const)("keeps the %s pager mounted while the next page is pending", async kind => {
  const api = kind === "sessions" ? sessions : attempts;
  const Panel = kind === "sessions" ? AdminTestSessionsPanel : AdminTestAttemptsPanel;
  const pageData = (page: number) => ({
    pagination: { ...pagination, page, total: 11, totalPages: 2, hasNext: page === 1, hasPrev: page === 2 },
    [kind]: Array.from({ length: page === 1 ? 10 : 1 }, (_, i) => ({
      ...row, sessionId: String(i), attemptId: String(i), studentFullName: "Ученик " + ((page - 1) * 10 + i + 1),
      answeredCount: 3, totalQuestions: 10, status: "in_progress",
    })),
  });
  let release!: (page: ReturnType<typeof pageData>) => void;
  api.mockResolvedValueOnce(pageData(1)).mockReturnValueOnce(new Promise(resolve => { release = resolve; }));
  await act(async () => { render(<Panel testId="t" />); });
  const next = screen.getByRole("button", { name: "Вперёд →" });
  const pager = screen.getByRole("navigation", { name: "Страницы" });
  const table = screen.getByRole("table");
  expect(table.querySelectorAll("tbody tr")).toHaveLength(10);
  await act(async () => { fireEvent.click(next); });
  expect(screen.getByRole("table")).toBe(table);
  expect(table.getAttribute("aria-busy")).toBe("true");
  expect(table.querySelectorAll('tbody tr[aria-hidden="true"]')).toHaveLength(10);
  expect(screen.queryByRole("button", { name: "Детали" })).toBeNull();
  expect(screen.getByRole("navigation", { name: "Страницы" })).toBe(pager);
  expect(pager.querySelector('[aria-current="page"]')?.textContent).toBe("2");
  expect(screen.getByRole("button", { name: "Вперёд →" })).toBe(next);
  await act(async () => { release(pageData(2)); });
  expect(table.getAttribute("aria-busy")).toBe("false");
  expect(table.querySelectorAll("tbody tr")).toHaveLength(1);
  expect(screen.getByText("Ученик 11")).toBeTruthy();
  expect(screen.getByText("11–11 из 11")).toBeTruthy();
  expect(screen.getByRole("navigation", { name: "Страницы" })).toBe(pager);
  expect(api).toHaveBeenCalledTimes(2);
});
