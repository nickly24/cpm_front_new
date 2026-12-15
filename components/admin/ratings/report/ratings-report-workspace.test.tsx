// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { RatingsReportWorkspace } from "./ratings-report-workspace";

const { request, check, chrome } = vi.hoisted(() => ({ request: vi.fn(), check: vi.fn(), chrome: vi.fn() }));
vi.mock("@/contexts/ThemeContext", () => ({ useTheme: () => ({ theme: "light", setTheme: vi.fn() }) }));
vi.mock("@/contexts/cabinet-chrome-context", () => ({ useCabinetChrome: () => ({ setImmersive: chrome }) }));
vi.mock("@/lib/admin/ratings-report-api", () => ({ fetchRatingsReport: request }));
vi.mock("@/lib/admin/admin-ratings-api", () => ({ fetchAdminRatingFreshness: check }));
vi.mock("./ratings-report-grid", () => ({ RatingsReportGrid: () => <div>Все оценки</div> }));

afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const response = { status: true, versionId: "version", columns: [], values: [], students: [{ student_id: 9, full_name: "Ученик" }] };
it("displays the grid before freshness and ignores a stale reply after a refresh", async () => {
  let resolve!: (value: object) => void;
  request.mockResolvedValue(response);
  check.mockReturnValueOnce(new Promise(r => { resolve = r; })).mockRejectedValueOnce(new Error("timeout"));
  render(<RatingsReportWorkspace version="version" onBack={() => {}} />);
  await screen.findByText("Все оценки");
  expect(check.mock.calls[0][0]).toBe("version");
  expect(check.mock.calls[0][1].aborted).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Обновить" }));
  await screen.findByText(/Не удалось проверить актуальность/);
  expect(check.mock.calls[0][1].aborted).toBe(true);
  await act(async () => resolve({ scope: "ratings", isStale: false }));
  expect(screen.getByText(/Не удалось проверить актуальность/)).toBeTruthy();
  expect(screen.getByText("Все оценки")).toBeTruthy();
  expect(request).toHaveBeenCalledTimes(2);
});

it("cancels an in-flight report when the view closes", async () => {
  request.mockReturnValueOnce(new Promise(() => {}));
  const view = render(<RatingsReportWorkspace onBack={() => {}} />);
  await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
  view.unmount();
  expect(request.mock.calls[0][1].aborted).toBe(true);
  expect(check).not.toHaveBeenCalled();
});
