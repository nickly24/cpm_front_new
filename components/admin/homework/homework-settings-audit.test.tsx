// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { AdminHomeworkSection } from "./admin-homework-section";

const { user, domain } = vi.hoisted(() => ({
  user: {
    role: "staff_admin", account_id: 1, organization_id: 2, division_id: 3, organization_admin: false,
    permissions: { assignments: { view: false, edit: true } },
  },
  domain: vi.fn(),
}));
vi.mock("@/contexts/AuthContext", () => ({ useAuth: () => ({ user }) }));
vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("next/navigation", () => ({ usePathname: () => "/cabinet/staff_admin/assignments" }));
vi.mock("@/contexts/cabinet-chrome-context", () => ({ useCabinetChrome: () => ({ setImmersive: vi.fn() }) }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));
vi.mock("@/lib/bff/client", () => ({ domain, getIdentity: () => ({ user, context_revision: "x" }) }));
vi.mock("@/lib/bff/use-homework-types", () => ({ useHomeworkTypes: () => ({ names: ["Зачёт"] }) }));
vi.mock("@/lib/bff/homework", () => ({ homeworkTypes: async () => [{ id: 12, name: "Зачёт" }] }));
vi.mock("@/lib/admin/admin-homework-api", () => ({ fetchAdminHomeworks: async () => ({ status: true, res: [] }) }));
vi.mock("./admin-homework-form", () => ({ AdminHomeworkForm: () => null }));
vi.mock("./admin-homework-workspace", () => ({ AdminHomeworkWorkspace: () => null }));

beforeEach(() => {
  user.role = "staff_admin";
  user.organization_admin = false;
  user.permissions.assignments = { view: false, edit: true };
  domain.mockReset().mockResolvedValue({
    max_source_bytes: 100, max_output_bytes: 100, max_pages: 20, dpi: 150, jpeg_quality: 85,
    presign_ttl_seconds: 100, upload_stale_seconds: 300,
  });
});
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function openSettings() {
  render(<AdminHomeworkSection />);
  expect(screen.queryByLabelText("Тип для изменения")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
}

it("allows a type editor without upload settings access to create, rename and archive", async () => {
  openSettings();
  expect(screen.queryByText("Загрузка и обработка файлов")).toBeNull();
  expect(domain).not.toHaveBeenCalled();
  const select = screen.getByLabelText("Тип для изменения");
  const input = screen.getByLabelText("Название типа");
  fireEvent.change(input, { target: { value: "Контрольная" } });
  fireEvent.click(screen.getByRole("button", { name: "Добавить тип" }));
  await screen.findByText("Тип добавлен.");
  fireEvent.change(select, { target: { value: "Зачёт" } });
  fireEvent.change(input, { target: { value: "Отчёт" } });
  fireEvent.click(screen.getByRole("button", { name: "Переименовать" }));
  await screen.findByText("Тип переименован.");
  vi.spyOn(window, "confirm").mockReturnValue(true);
  fireEvent.change(select, { target: { value: "Зачёт" } });
  fireEvent.click(screen.getByRole("button", { name: "Архивировать" }));
  await screen.findByText("Тип архивирован.");
  expect(domain.mock.calls).toEqual([
    ["/homework/types", { method: "POST", body: JSON.stringify({ name: "Контрольная" }) }],
    ["/homework/types/12", { method: "PUT", body: JSON.stringify({ name: "Отчёт" }) }],
    ["/homework/types/12", { method: "DELETE" }],
  ]);
  fireEvent.click(screen.getByRole("button", { name: "К заданиям" }));
  expect(screen.getByText("Домашние задания")).toBeTruthy();
});

it("allows a delegated viewer to read limits only", async () => {
  user.permissions.assignments = { view: true, edit: false };
  openSettings();
  const pages = await screen.findByLabelText("Количество страниц");
  expect(pages.hasAttribute("disabled")).toBe(true);
  expect(screen.queryByLabelText("Тип для изменения")).toBeNull();
  expect(screen.queryByText("Сохранить настройки")).toBeNull();
});

it("keeps both editors available to an organization administrator", async () => {
  user.role = "admin";
  user.organization_admin = true;
  openSettings();
  expect(screen.getByLabelText("Тип для изменения")).toBeTruthy();
  await waitFor(() => expect(screen.getByLabelText("Количество страниц").hasAttribute("disabled")).toBe(false));
  expect(screen.getByText("Сохранить настройки")).toBeTruthy();
});

it("guards the page-level back button for unsaved limits and type changes", async () => {
  user.role = "admin";
  user.organization_admin = true;
  openSettings();
  const pages = await screen.findByLabelText("Количество страниц");
  const back = screen.getByRole("button", { name: "К заданиям" });
  expect(back.parentElement).toBe(screen.getByRole("heading", { level: 1 }).parentElement?.parentElement);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  fireEvent.change(pages, { target: { value: "35" } });
  fireEvent.click(back);
  expect(confirm).toHaveBeenLastCalledWith("Отменить несохранённые изменения настроек?");
  expect(screen.getByDisplayValue("35")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Отменить изменения" }));
  fireEvent.change(screen.getByLabelText("Название типа"), { target: { value: "Проект" } });
  fireEvent.click(back);
  expect(confirm).toHaveBeenLastCalledWith("Отменить несохранённые изменения типа работы?");
  expect(screen.getByDisplayValue("Проект")).toBeTruthy();
  confirm.mockReturnValue(true);
  fireEvent.click(back);
  expect(screen.getByText("Домашние задания")).toBeTruthy();
});
