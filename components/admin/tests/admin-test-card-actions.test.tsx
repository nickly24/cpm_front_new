// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { type ReactNode } from "react";
import { AdminTestCardActions } from "./admin-test-card-actions";

vi.mock("@/components/admin/admin-section-access", () => ({
  EditOnly: ({ children }: { children: ReactNode }) => children,
}));

afterEach(cleanup);

it("opens the only available editor without an intermediate menu", () => {
  const classic = vi.fn();
  const advanced = vi.fn();
  render(
    <AdminTestCardActions
      canEditNew={false}
      onDelete={vi.fn()}
      onEditClassic={classic}
      onEditNew={advanced}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Редактировать" }));
  expect(screen.queryByRole("menu")).toBeNull();
  expect(classic).toHaveBeenCalledOnce();
  expect(advanced).not.toHaveBeenCalled();
});

it("keeps the menu open on click after hover and supports keyboard navigation", async () => {
  const classic = vi.fn();
  render(<AdminTestCardActions onDelete={vi.fn()} onEditClassic={classic} />);
  const trigger = screen.getByRole("button", { name: "Редактировать" });
  fireEvent.mouseEnter(trigger);
  fireEvent.click(trigger);
  const first = screen.getByRole("menuitem", { name: "Редактор теста" });
  fireEvent.keyDown(trigger, { key: "ArrowDown" });
  await waitFor(() => expect(document.activeElement).toBe(first));
  fireEvent.keyDown(first, { key: "Escape" });
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(classic).not.toHaveBeenCalled();
});
