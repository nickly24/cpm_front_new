// @vitest-environment jsdom
import { StrictMode } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminTestsSection } from "./admin-tests-section";
import type { AdminTestDetail } from "@/lib/admin/admin-tests-types";

const { user, fetchDetail, fetchOverview, fetchCatalog, setImmersive } = vi.hoisted(() => ({
  user: {
    role: "staff_admin",
    permissions: { tests: { edit: true, view: true }, "test-results": { view: true } },
  },
  fetchDetail: vi.fn(),
  fetchOverview: vi.fn(),
  fetchCatalog: vi.fn(),
  setImmersive: vi.fn(),
}));

vi.mock("@/lib/config", () => ({ BFF_DEV: true, BFF_EXTERNAL_TESTS_DEV: true }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("@/contexts/cabinet-chrome-context", () => ({ useCabinetChrome: () => ({ setImmersive }) }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("test=42"),
  usePathname: () => "/cabinet/staff_admin/tests",
}));
vi.mock("@/lib/hooks/use-media-query", () => ({ useMediaQuery: () => false }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));
vi.mock("@/lib/bff/client", () => ({ domain: async () => [] }));
vi.mock("@/lib/bff/tests-admin", () => ({ testsCatalogPage: fetchCatalog }));
vi.mock("@/lib/admin/admin-tests-api", () => ({
  fetchAdminTestById: fetchDetail,
  fetchAdminDirections: async () => [{ id: 1, name: "История" }],
  getAdminTestId: (test: { id: string }) => test.id,
  getAdminTestTitle: (test: { title: string }) => test.title,
  isAdminExternalTest: () => false,
}));
vi.mock("@/lib/admin/admin-tests-monitoring-api", () => ({ fetchAdminTestOverview: fetchOverview }));
vi.mock("./admin-test-attempts-panel", () => ({ AdminTestAttemptsPanel: () => null }));
vi.mock("./admin-test-sessions-panel", () => ({ AdminTestSessionsPanel: () => null }));
vi.mock("./admin-test-form", () => ({
  AdminTestForm: ({ mode, editingTest, onBack, onSaved }: {
    mode: string; editingTest: AdminTestDetail; onBack(): void; onSaved(): void;
  }) => mode !== "edit" ? null : <>
    <h1>Редактор {editingTest._id}</h1>
    <button onClick={onBack}>Назад</button><button onClick={onSaved}>Сохранить</button>
  </>,
}));
vi.mock("./multitest-form", () => ({
  MultitestForm: ({ initial, onBack, onSaved }: { initial: AdminTestDetail; onBack(): void; onSaved(): void }) => <>
    <h1>Мультитест {initial._id}</h1>
    <button onClick={onBack}>Назад</button><button onClick={onSaved}>Сохранить</button>
  </>,
}));
vi.mock("./admin-test-draft-editor", () => ({
  AdminTestDraftEditor: ({ sourceTestId, onBack }: { sourceTestId: string; onBack(): void }) => <>
    <h1>Холст {sourceTestId}</h1><button onClick={onBack}>Назад</button>
  </>,
}));

const test = {
  _id: "42", title: "Древний мир", direction: "История", questions: [],
  actions: { can_edit_settings: true, can_edit_metadata: true },
};

beforeEach(() => {
  user.permissions.tests.edit = true;
  user.permissions["test-results"].view = true;
  fetchDetail.mockReset().mockResolvedValue(test);
  fetchOverview.mockReset().mockResolvedValue({ analytics: null });
  fetchCatalog.mockReset().mockResolvedValue({
    items: [{ id: "42", title: test.title, actions: { can_edit_settings: true } }],
    total: 1, limit: 6, offset: 0, statusCounts: { all: 1 },
  });
});
afterEach(cleanup);

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("opens the test editor even if analytics fails, then reloads this test on save", async () => {
  fetchOverview.mockRejectedValueOnce(new Error("Сводка недоступна"));
  render(<AdminTestsSection />);
  await screen.findByText("Сводка недоступна");
  click("Редактировать");
  expect(screen.getByText("Редактор 42")).toBeTruthy();
  fetchDetail.mockResolvedValueOnce({ ...test, title: "Новый заголовок" });
  click("Сохранить");
  await screen.findByRole("heading", { name: "Новый заголовок" });
  expect(fetchDetail).toHaveBeenLastCalledWith("42", expect.any(AbortSignal));
});

it("opens the multitest editor without showing canvas and returns on cancel", async () => {
  fetchDetail.mockResolvedValue({ ...test, multitest: { mode: "complex", sources: [] } });
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  expect(screen.queryByRole("button", { name: "Холст" })).toBeNull();
  click("Редактировать");
  expect(screen.getByText("Мультитест 42")).toBeTruthy();
  click("Назад");
  await screen.findByText(test.title);
});

it("returns from the separate canvas to the test and from a catalogue edit to the list", async () => {
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  click("Холст");
  expect(screen.getByText("Холст 42")).toBeTruthy();
  click("Назад");
  await screen.findByText(test.title);
  click("Назад к списку");
  await screen.findByRole("article");
  click("Редактировать");
  await screen.findByText("Редактор 42");
  click("Назад");
  expect(screen.getByRole("article")).toBeTruthy();
});

it("permits settings-only access without granting content or results", async () => {
  user.permissions["test-results"].view = false;
  fetchDetail.mockResolvedValue({ ...test, actions: { can_edit_settings: true, can_edit_metadata: false } });
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  expect(fetchOverview).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Холст" }).hasAttribute("disabled")).toBe(true);
  click("Редактировать");
  expect(screen.getByText("Редактор 42")).toBeTruthy();
});

it("does not grant editing when the section is read-only", async () => {
  user.permissions.tests.edit = false;
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  expect(screen.queryByRole("button", { name: "Редактировать" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Холст" })).toBeNull();
});

it("disables both editors for a test with no editing permissions", async () => {
  fetchDetail.mockResolvedValue({ ...test, actions: { can_edit_settings: false, can_edit_metadata: false } });
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  for (const name of ["Редактировать", "Холст"]) {
    expect(screen.getByRole("button", { name }).hasAttribute("disabled")).toBe(true);
  }
});

it("shows the summary without waiting for questions or reading the hidden catalog", async () => {
  fetchDetail.mockImplementation(() => new Promise(() => {}));
  fetchOverview.mockResolvedValue({ analytics: {
    sessionsCompleted: 450, attemptsActive: 0, attemptsInProgress: 0, attemptsExpired: 0, averageScore: 72,
  } });
  const { unmount } = render(<StrictMode><AdminTestsSection /></StrictMode>);
  await screen.findByText("450");
  expect(fetchCatalog).not.toHaveBeenCalled();
  expect(fetchDetail).toHaveBeenCalledTimes(1);
  expect(fetchOverview).toHaveBeenCalledTimes(1);
  unmount();
  expect(fetchDetail.mock.calls[0][1].aborted).toBe(true);
  expect(fetchOverview.mock.calls[0][1].aborted).toBe(true);
});

it.each([
  [58.25, "58,25%"],
  [0, "0%"],
  [100, "100%"],
  [null, "—"],
] as const)("shows the exact average score %s or a dash if there are no results", async (averageScore, expected) => {
  fetchOverview.mockResolvedValue({ analytics: {
    sessionsCompleted: 268, attemptsActive: 3, attemptsInProgress: 2, attemptsExpired: 1,
    calculationsQueued: 5, calculationsFailed: 2, averageScore,
  } });
  render(<AdminTestsSection />);
  await screen.findByText(test.title);
  const value = (await screen.findByText("Средний балл")).nextElementSibling;
  expect(value?.textContent).toBe(expected);
  const arc = value?.querySelector("circle + circle");
  if (averageScore) expect(arc?.getAttribute("stroke-dasharray")).toBe(`${averageScore} 100`);
  else expect(arc).toBeNull();
  expect(screen.getByText("Ошибок 2")).toBeTruthy();
});
