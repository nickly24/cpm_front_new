// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminTestCalculationSettings } from "./admin-test-calculation-settings";

const { user, domain } = vi.hoisted(() => ({ user: { organization_admin: true }, domain: vi.fn() }));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("@/lib/bff/client", () => ({ domain }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));

beforeEach(() => {
  // JSDOM does not implement the two native dialog methods.
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; };
  user.organization_admin = true;
  domain.mockReset().mockResolvedValue({ revision: 11, recalculate_on_test_change: false });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps organization settings private and loads them only when opened", async () => {
  user.organization_admin = false;
  const { rerender } = render(<AdminTestCalculationSettings />);
  expect(screen.queryByRole("button")).toBeNull();
  user.organization_admin = true;
  rerender(<AdminTestCalculationSettings />);
  expect(domain).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  const dialog = screen.getByRole("dialog", { name: "Настройки тестов" });
  const checkbox = await screen.findByRole("checkbox", { name: "Пересчитывать ранее принятые сдачи" });
  expect(domain.mock.calls[0][0]).toBe("/core/organization/test-settings");
  domain.mockResolvedValueOnce({ revision: 12, recalculate_on_test_change: true });
  fireEvent.click(checkbox);
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.getByRole("dialog")).toBeTruthy();
  await waitFor(() => expect((checkbox as HTMLInputElement).checked).toBe(true));
  expect(domain.mock.calls[1]).toEqual(["/core/organization/test-settings", {
    method: "PUT", body: JSON.stringify({ expected_revision: 11, recalculate_on_test_change: true }),
  }]);
  fireEvent.click(screen.getByRole("button", { name: "Обновить настройку" }));
  await waitFor(() => expect((checkbox as HTMLInputElement).checked).toBe(false));
  fireEvent.click(screen.getByRole("button", { name: "Закрыть настройки" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});
