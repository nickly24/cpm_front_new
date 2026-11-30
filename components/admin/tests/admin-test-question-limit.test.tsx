// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AdminTestForm } from "./admin-test-form";
import type { AdminTestDetail } from "@/lib/admin/admin-tests-types";
import { updateAdminTest } from "@/lib/admin/admin-tests-api";

vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));
vi.mock("@/lib/admin/admin-tests-api", () => ({
  updateAdminTest: vi.fn(async () => ({ revision: 2 })),
  describeAdminTestRecalc: () => ({ reasons: [] }),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

const detail: AdminTestDetail = {
  _id: "sample", title: "Контрольная", direction: "Право", isAttached: true,
  startDate: "", endDate: "", visible: false, published: false, timeLimitMinutes: 30,
  actions: { can_edit_metadata: false, can_edit_settings: true, can_attach: false, can_copy: false, can_archive: false, can_detach: false, can_manage_bank: false },
  questions: Array.from({length: 3}, (_, i) => ({ questionId: i + 1, text: "Город", type: "text", points: 1, correctAnswers: ["Москва"], answers: [] })),
};
function open(test: AdminTestDetail) {
  return render(<AdminTestForm mode="edit" editingTest={test} directions={[{id: 1, name: "Право"}]} onBack={vi.fn()} onSaved={vi.fn()} />);
}
it("edits the division's count independently of content editing rights and validates it against the bank", async () => {
  open(detail);
  const mode = screen.getByRole("combobox", {name: "Выдача вопросов в этом подразделении"});
  expect((mode as HTMLSelectElement).value).toBe("all");
  fireEvent.change(mode, {target: {value: "random"}});
  const count = screen.getByRole("spinbutton", {name: "Сколько выдать из 3"});
  const form = screen.getByRole("button", {name: "Сохранить изменения"}).closest("form")!;
  for (const invalid of ["", "0", "1.5", "4"]) {
    fireEvent.change(count, {target: {value: invalid}});
    fireEvent.submit(form);
    expect(screen.getByText("Укажите целое число вопросов от 1 до 3.")).toBeTruthy();
    expect(updateAdminTest).not.toHaveBeenCalled();
  }
  fireEvent.change(count, {target: {value: "2"}});
  fireEvent.submit(form);
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await waitFor(() => expect(updateAdminTest).toHaveBeenCalledWith("sample", expect.objectContaining({questionLimit: 2})));
});
it("opens the saved limit and clears it when all questions are selected", async () => {
  open({...detail, questionLimit: 2});
  expect((screen.getByRole("spinbutton", {name: "Сколько выдать из 3"}) as HTMLInputElement).value).toBe("2");
  fireEvent.change(screen.getByRole("combobox", {name: "Выдача вопросов в этом подразделении"}), {target: {value: "all"}});
  expect(screen.queryByRole("spinbutton", {name: "Сколько выдать из 3"})).toBeNull();
  fireEvent.submit(screen.getByRole("button", {name: "Сохранить изменения"}).closest("form")!);
  fireEvent.click(screen.getByRole("button", {name: "Сохранить"}));
  await waitFor(() => expect(updateAdminTest).toHaveBeenCalledWith("sample", expect.objectContaining({questionLimit: null})));
});
