// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { ComponentProps } from "react";
import type { User } from "@/lib/auth/types";
import { getSearchableSections } from "@/lib/navigation/search";
import { contextDestination } from "./cabinet-context";
import { AdminCabinetLayout } from "./admin-cabinet-layout";

const state = vi.hoisted(() => ({
  user: null as User | null,
  immersive: false,
  section: "tests",
  setTheme: vi.fn(),
}));

vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user: state.user }) }));
vi.mock("@/contexts/ThemeContext", () => ({ useTheme: () => ({ theme: "light", setTheme: state.setTheme }) }));
vi.mock("@/contexts/cabinet-chrome-context", () => ({ useCabinetChrome: () => ({ immersive: state.immersive }) }));
vi.mock("next/navigation", () => ({
  usePathname: () => `/cabinet/${state.user?.role}/${state.section}`,
  useRouter: () => ({ replace: vi.fn() }),
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({
  default: ({ prefetch, ...props }: ComponentProps<"a"> & { prefetch?: boolean }) =>
    <a {...props} data-prefetch={prefetch} />,
}));
vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("@/lib/bff/client", () => ({}));

// jsdom lacks the two native dialog methods used by the section picker.
HTMLDialogElement.prototype.showModal ??= function () { this.open = true; };
HTMLDialogElement.prototype.close ??= function () { this.open = false; };

beforeEach(() => {
  state.user = { id: 1, role: "admin", full_name: "Демо Администратор", organization_id: 1, division_id: 2 };
  state.immersive = false;
  state.section = "tests";
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

it("keeps the sidebar and searchable menu in sync without standalone monitoring, archive and results links", () => {
  render(<AdminCabinetLayout role="admin">Каталог</AdminCabinetLayout>);
  const links = getSearchableSections("admin", state.user).map(item => item.href).sort();
  for (const id of ["monitoring", "homework-archive", "test-results"]) {
    expect(links).not.toContain("/cabinet/admin/" + id);
  }
  const sidebar = within(screen.getByRole("navigation", { name: "Разделы кабинета" }));
  expect(sidebar.getAllByRole("link").map(link => link.getAttribute("href")).sort()).toEqual(links);
  expect(sidebar.getByRole("link", { name: "Тесты" }).getAttribute("aria-current")).toBe("page");
  fireEvent.click(screen.getByRole("button", { name: "Открыть меню" }));
  const picker = within(screen.getByRole("dialog"));
  expect(picker.getAllByRole("link").map(link => link.getAttribute("href")).sort()).toEqual(links);
  expect(picker.getByText("Демо Администратор")).toBeTruthy();
  fireEvent.change(picker.getByRole("searchbox"), { target: { value: " ЭКЗА " } });
  expect(picker.getByRole("link").getAttribute("href")).toBe("/cabinet/admin/exams");
  fireEvent.click(picker.getByRole("button", { name: "Закрыть меню" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("continues to scope desktop links, mobile links and the picker for staff", () => {
  state.user = {
    id: 2, role: "staff_admin", full_name: "Демо", role_name: "Куратор",
    permissions: { tests: { view: true, edit: false } },
  };
  render(<AdminCabinetLayout role="staff_admin">Каталог</AdminCabinetLayout>);
  fireEvent.click(screen.getByRole("button", { name: "Открыть меню" }));
  const allowed = getSearchableSections("staff_admin", state.user).map(item => item.href);
  for (const nav of screen.getAllByRole("navigation")) {
    const links = within(nav).getAllByRole("link").map(link => link.getAttribute("href"));
    expect(links).toContain("/cabinet/staff_admin/tests");
    expect(links).not.toContain("/cabinet/staff_admin/access");
    expect(links).not.toContain("/cabinet/staff_admin/users");
    expect(allowed).toEqual(expect.arrayContaining(links));
  }
  expect(within(screen.getByRole("dialog")).getByText(/Куратор/)).toBeTruthy();
});

it("retains the existing preferences and removes the navigation inside fullscreen editors", () => {
  localStorage.setItem("cpm-sidebar-collapsed", "1");
  const layout = <AdminCabinetLayout role="admin">Редактор</AdminCabinetLayout>;
  const { rerender } = render(layout);
  fireEvent.click(screen.getByRole("button", { name: "Развернуть меню" }));
  expect(localStorage.getItem("cpm-sidebar-collapsed")).toBe("0");
  fireEvent.click(screen.getByRole("button", { name: "Включить тёмную тему" }));
  expect(state.setTheme).toHaveBeenCalledWith("dark");
  state.immersive = true;
  rerender(<AdminCabinetLayout role="admin">Редактор</AdminCabinetLayout>);
  expect(screen.getByRole("main").textContent).toBe("Редактор");
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.queryByRole("banner")).toBeNull();
});

it("filters available divisions by organization and name, supports keyboard and keeps the current selection", () => {
  state.user = {
    id: 3, role: "admin", full_name: "Администратор", organization_id: 1, division_id: 2,
    organizations: [
      { id: 1, name: "Школа права", divisions: [{ id: 2, name: "Сборная" }, { id: 3, name: "Резерв" }] },
      { id: 4, name: "Лицей", divisions: [] },
    ],
  };
  render(<AdminCabinetLayout role="admin">Каталог</AdminCabinetLayout>);
  const trigger = screen.getByRole("button", { name: "Переключить кабинет и подразделение" });
  fireEvent.click(trigger);
  const dialog = within(screen.getByRole("dialog", { name: "Кабинет администратора" }));
  const input = dialog.getByRole("combobox");
  expect(dialog.getAllByRole("option")).toHaveLength(3);
  expect(dialog.getByRole("option", { selected:true }).textContent).toContain("Сборная");
  fireEvent.keyDown(input, { key: "ArrowDown" });
  expect(input.getAttribute("aria-activedescendant")).toBe(dialog.getByRole("option", { name:/Резерв/ }).id);
  fireEvent.change(input, { target: { value:"Резерв Лицей" } });
  expect(dialog.getByRole("status").textContent).toContain("не найдено");
  fireEvent.change(input, { target: { value:" СБОР школа " } });
  expect(dialog.getByRole("option").textContent).toContain("Сборная");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(trigger.getAttribute("aria-expanded")).toBe("false");
});

it("retains only the section if it is available in the new division and falls back after a change of permissions", () => {
  const user: User = {
    id: 9, role: "staff_admin", full_name: "Сотрудник", organization_id: 1, division_id: 2,
    permissions: { tests: { view: true, edit: false } },
  };
  const next = { status: true as const, user, organizations: [], context_revision: "fresh" };
  expect(contextDestination("/cabinet/staff_admin/tests", next)).toBe("/cabinet/staff_admin/tests");
  expect(contextDestination("/cabinet/admin/access", next)).toBe("/cabinet/staff_admin/tests");
  expect(contextDestination("/cabinet/admin/train/deck/6", { ...next, user: { ...user, role:"admin" } })).toBe("/cabinet/admin/train");
});


it("opens AI Studio without cabinet chrome and restores it when leaving the studio", () => {
  state.section = "ai-studio";
  const { rerender } = render(<AdminCabinetLayout role="admin">AI студия</AdminCabinetLayout>);
  expect(screen.getByRole("main").textContent).toBe("AI студия");
  expect(screen.queryByRole("navigation")).toBeNull();
  expect(screen.queryByRole("banner")).toBeNull();
  state.section = "tests";
  rerender(<AdminCabinetLayout role="admin">Каталог</AdminCabinetLayout>);
  expect(screen.getByRole("navigation", { name: "Разделы кабинета" })).toBeTruthy();
  expect(screen.getByRole("banner")).toBeTruthy();
});
