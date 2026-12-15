// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MultitestForm } from "./multitest-form";
import { createDomain } from "@/lib/bff/tests-admin";
import { domain } from "@/lib/bff/client";

vi.mock("@/lib/bff/client", () => ({ domain: vi.fn(async () => ({})) }));

vi.mock("@/lib/bff/tests-admin", () => ({
  createDomain: vi.fn(async () => ({ id: "new" })),
  rfcDate: () => null,
  allTestsPages: async () => [
    { test: { id: "a", title: "Первый", direction_id: 1, question_count: 3 } },
    { test: { id: "b", title: "Второй", direction_id: 2, question_count: 4 } },
    {
      test: {
        id: "c",
        title: "Архив",
        direction_id: 1,
        question_count: 10,
        is_archived: true,
      },
    },
  ],
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const settings = () => screen.getByRole("button", { name: "Настройки" });
const collection = () => within(screen.getByRole("navigation")).getByRole("button", { name: /Состав теста/ });
const saveButton = () => screen.getByRole("button", { name: "Сохранить мультитест" }) as HTMLButtonElement;

it("filters eligible sources and submits one quota per selected test", async () => {
  const saved = vi.fn();
  render(
    <MultitestForm
      initial={null}
      directions={[
        { id: 1, name: "Право" },
        { id: 2, name: "История" },
      ]}
      onBack={vi.fn()}
      onSaved={saved}
    />,
  );
  expect(settings().getAttribute("aria-pressed")).toBe("true");
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.change(screen.getByLabelText("Название"), {
    target: { value: "Сборный" },
  });
  expect(screen.getByRole("heading", { name: "Сборный" })).toBeTruthy();
  fireEvent.click(collection());
  await screen.findByRole("option", { name: /Первый/ });
  expect(screen.queryByRole("option", { name: /Второй|Архив/ })).toBeNull();
  const picker = screen.getByLabelText("Добавить тест");
  fireEvent.change(picker, { target: { value: "a" } });
  expect(screen.queryByRole("option", { name: /Первый/ })).toBeNull();
  const count = screen.getByRole("spinbutton", {
    name: "Сколько взять из Первый",
  });
  const submit = screen.getByRole("button", {
    name: "Сохранить мультитест",
  }) as HTMLButtonElement;
  for (const value of ["0", "1.5", "4"]) {
    fireEvent.change(count, { target: { value } });
    expect(submit.disabled).toBe(true);
  }
  fireEvent.change(count, { target: { value: "2" } });
  fireEvent.click(settings());
  fireEvent.change(screen.getByLabelText("Вид мультитеста"), {
    target: { value: "complex" },
  });
  fireEvent.click(collection());
  fireEvent.change(picker, { target: { value: "b" } });
  expect(screen.getByText("Всего вопросов: 3")).toBeTruthy();
  fireEvent.submit(submit.closest("form")!);
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(createDomain).toHaveBeenCalledWith(
    "/tests/multitests",
    expect.objectContaining({
      direction_id: -1,
      definition: {
        mode: "complex",
        sources: [
          { test_id: "a", count: 2 },
          { test_id: "b", count: 1 },
        ],
      },
    }),
  );
});

it("searches eligible tests without losing quotas or selections from another direction", async () => {
  render(
    <MultitestForm
      initial={null}
      directions={[
        { id: 1, name: "Право" },
        { id: 2, name: "История" },
      ]}
      onBack={vi.fn()}
      onSaved={vi.fn()}
    />,
  );
  const type = screen.getByLabelText("Вид мультитеста");
  fireEvent.change(type, { target: { value: "complex" } });
  fireEvent.click(collection());
  await screen.findByRole("option", { name: /Первый/ });
  const search = screen.getByRole("searchbox") as HTMLInputElement;
  const picker = screen.getByLabelText("Добавить тест");
  fireEvent.change(search, { target: { value: "ВТО" } });
  expect(screen.queryByRole("option", { name: /Первый/ })).toBeNull();
  fireEvent.change(picker, { target: { value: "b" } });
  expect(search.value).toBe("");
  expect(screen.getByRole("option", { name: /Первый/ })).toBeTruthy();
  const count = screen.getByLabelText("Сколько взять из Второй") as HTMLInputElement;
  fireEvent.change(count, { target: { value: "3" } });
  fireEvent.click(settings());
  fireEvent.change(type, { target: { value: "thematic" } });
  fireEvent.click(collection());
  expect(screen.getByText("тест из другого направления")).toBeTruthy();
  const submit = screen.getByRole("button", { name: "Сохранить мультитест" }) as HTMLButtonElement;
  expect(submit.disabled).toBe(true);
  fireEvent.click(settings());
  fireEvent.change(type, { target: { value: "complex" } });
  fireEvent.click(collection());
  expect(count.value).toBe("3");
  expect(submit.disabled).toBe(false);
  expect(createDomain).not.toHaveBeenCalled();
});

function renderNew() {
  const onSaved = vi.fn();
  render(
    <MultitestForm initial={null} directions={[{ id: 1, name: "Право" }]} onBack={vi.fn()} onSaved={onSaved} />,
  );
  return onSaved;
}

it("opens the collection for missing sources, then reveals a hidden invalid title without clearing the quota", async () => {
  renderNew();
  const title = screen.getByLabelText("Название") as HTMLInputElement;
  fireEvent.change(title, { target: { value: "Тест" } });
  await waitFor(() => expect(saveButton().disabled).toBe(false));
  fireEvent.click(saveButton());
  expect(collection().getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("alert").textContent).toContain("исходный тест");
  fireEvent.change(screen.getByLabelText("Добавить тест"), { target: { value: "a" } });
  expect(screen.queryByRole("alert")).toBeNull();
  const count = screen.getByLabelText("Сколько взять из Первый") as HTMLInputElement;
  fireEvent.change(count, { target: { value: "2" } });
  fireEvent.click(settings());
  expect(title.value).toBe("Тест");
  fireEvent.change(title, { target: { value: "" } });
  fireEvent.click(collection());
  fireEvent.click(saveButton());
  expect(settings().getAttribute("aria-pressed")).toBe("true");
  expect(count.value).toBe("2");
  expect(createDomain).not.toHaveBeenCalled();
});

it("opens the collection from settings when the selected quota is out of range", async () => {
  renderNew();
  fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Мультитест" } });
  fireEvent.click(collection());
  await screen.findByRole("option", { name: /Первый/ });
  fireEvent.change(screen.getByLabelText("Добавить тест"), { target: { value: "a" } });
  const count = screen.getByLabelText("Сколько взять из Первый") as HTMLInputElement;
  fireEvent.change(count, { target: { value: "5" } });
  fireEvent.click(settings());
  fireEvent.click(saveButton());
  expect(collection().getAttribute("aria-pressed")).toBe("true");
  expect(count.value).toBe("5");
  expect(createDomain).not.toHaveBeenCalled();
});

it("directs save errors to the matching page without resetting edited settings, source search or quotas", async () => {
  const onSaved = renderNew();
  fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Мультитест" } });
  const minutes = screen.getByLabelText("Время, мин") as HTMLInputElement;
  fireEvent.change(minutes, { target: { value: "45" } });
  fireEvent.click(collection());
  await screen.findByRole("option", { name: /Первый/ });
  fireEvent.change(screen.getByLabelText("Добавить тест"), { target: { value: "a" } });
  const count = screen.getByLabelText("Сколько взять из Первый") as HTMLInputElement;
  fireEvent.change(count, { target: { value: "2" } });
  const search = screen.getByRole("searchbox") as HTMLInputElement;
  fireEvent.change(search, { target: { value: "Поиск" } });
  vi.mocked(createDomain)
    .mockRejectedValueOnce(Object.assign(new Error("Проверьте настройки"), { code: "invalid_settings" }))
    .mockRejectedValueOnce(Object.assign(new Error("Проверьте источник"), { code: "invalid_multitest_source" }));
  fireEvent.click(saveButton());
  await screen.findByText("Проверьте настройки");
  expect(settings().getAttribute("aria-pressed")).toBe("true");
  expect(minutes.value).toBe("45");
  fireEvent.click(saveButton());
  await screen.findByText("Проверьте источник");
  expect(collection().getAttribute("aria-pressed")).toBe("true");
  expect(search.value).toBe("Поиск");
  expect(count.value).toBe("2");
  expect(onSaved).not.toHaveBeenCalled();
});

it("preserves an archived source for correction and updates the original test with its revision", async () => {
  const onSaved = vi.fn();
  render(
    <MultitestForm
      initial={{
        _id: "existing", expectedRevision: 11, title: "Ранее созданный", direction: "Право", directionId: 1,
        startDate: "", endDate: "", timeLimitMinutes: 60, published: false, visible: true, questions: [],
        multitest: { mode: "thematic", sources: [{ test_id: "c", count: 2 }] },
      }}
      directions={[{ id: 1, name: "Право" }]}
      onBack={vi.fn()}
      onSaved={onSaved}
    />,
  );
  expect(settings().getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Обновлённый" } });
  await waitFor(() => expect(saveButton().disabled).toBe(false));
  fireEvent.click(saveButton());
  expect(collection().getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("тест в архиве")).toBeTruthy();
  expect((screen.getByLabelText("Сколько взять из Архив") as HTMLInputElement).value).toBe("2");
  expect(domain).not.toHaveBeenCalled();
  fireEvent.click(screen.getByTitle("Убрать «Архив»"));
  fireEvent.change(screen.getByLabelText("Добавить тест"), { target: { value: "a" } });
  fireEvent.click(settings());
  fireEvent.click(saveButton());
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(domain).toHaveBeenCalledWith("/tests/multitests/existing", expect.objectContaining({ method: "PUT" }));
  expect(JSON.parse(String(vi.mocked(domain).mock.calls[0][1]?.body))).toMatchObject({
    title: "Обновлённый", expected_revision: 11, definition: { mode: "thematic", sources: [{ test_id: "a", count: 1 }] },
    settings: { time_limit_minutes: 60, answers_visible: true },
  });
  expect(createDomain).not.toHaveBeenCalled();
});
