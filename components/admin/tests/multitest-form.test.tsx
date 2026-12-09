// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { MultitestForm } from "./multitest-form";
import { createDomain } from "@/lib/bff/tests-admin";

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
  await screen.findByRole("option", { name: /Первый/ });
  expect(screen.queryByRole("option", { name: /Второй|Архив/ })).toBeNull();
  fireEvent.change(screen.getByLabelText("Название"), {
    target: { value: "Сборный" },
  });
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
  fireEvent.change(screen.getByLabelText("Вид мультитеста"), {
    target: { value: "complex" },
  });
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
