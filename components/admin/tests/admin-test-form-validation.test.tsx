// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminTestForm } from "./admin-test-form";
import type { AdminTestDetail } from "@/lib/admin/admin-tests-types";

vi.mock("@/lib/config", () => ({ BFF_DEV: true }));
vi.mock("@/lib/bff/use-context-guard", () => ({ useContextGuard: () => {} }));
vi.mock("@/lib/admin/admin-tests-api", () => ({
  createAdminTest: vi.fn(),
  updateAdminTest: vi.fn(),
  describeAdminTestRecalc: () => ({ kind: "success", title: "Тест сохранён", reasons: [] }),
}));
import { createAdminTest, updateAdminTest } from "@/lib/admin/admin-tests-api";

const detail: AdminTestDetail = {
  _id: "a".repeat(24),
  title: "Тест",
  direction: "Право",
  startDate: "",
  endDate: "",
  timeLimitMinutes: 30,
  visible: false,
  published: false,
  actions: {
    can_edit_metadata: true,
    can_edit_settings: true,
    can_attach: false,
    can_copy: true,
    can_detach: false,
    can_archive: true,
    can_manage_bank: true,
  },
  questions: [
    {
      questionId: 7,
      type: "text",
      text: "Введите ответ",
      points: 1,
      answers: [],
      correctAnswers: ["Москва", " МОСКВА "],
    },
  ],
};

const openQuestions = () => fireEvent.click(screen.getByRole("button", { name: /^Состав вопросов [0-9]/ }));
beforeEach(() => vi.clearAllMocks());
afterEach(cleanup);

describe("test editor text alias recovery", () => {
  it("allows another choice after 62 imported options", () => {
    const questions: AdminTestDetail["questions"] = [
      {
        questionId: 20,
        type: "multiple",
        text: "Выберите",
        points: 1,
        answers: Array.from({ length: 62 }, (_, i) => ({
          id: `opt_${i + 1}`,
          text: `Ответ ${i + 1}`,
          isCorrect: i === 39 || i === 60,
        })),
        correctAnswers: [],
      },
    ];
    render(
      <AdminTestForm
        mode="edit"
        editingTest={{ ...detail, questions }}
        directions={[{ id: 1, name: "Право" }]}
        onBack={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    openQuestions();
    const button = screen.getByRole("button", { name: "Добавить вариант" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThanOrEqual(62);
    fireEvent.click(button);
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThanOrEqual(63);
  });
  it("allows another accepted text answer after 62 aliases", () => {
    const questions: AdminTestDetail["questions"] = [
      { ...detail.questions[0], correctAnswers: Array.from({ length: 62 }, (_, i) => `Ответ ${i + 1}`) },
    ];
    render(
      <AdminTestForm
        mode="edit"
        editingTest={{ ...detail, questions }}
        directions={[{ id: 1, name: "Право" }]}
        onBack={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    openQuestions();
    const button = screen.getByRole("button", { name: "Добавить ответ" }) as HTMLButtonElement;
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(screen.getByRole("textbox", { name: "Правильный ответ 63" })).toBeTruthy();
  });
  it("opens the offending question before sending a save, then permits removing the duplicate", () => {
    render(
      <AdminTestForm
        mode="edit"
        editingTest={detail}
        directions={[{ id: 1, name: "Право" }]}
        onBack={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    fireEvent.submit(screen.getByRole("button", { name: "Сохранить изменения" }).closest("form")!);
    expect(screen.getByText(/Вопрос №1, ответ №2/)).toBeTruthy();
    const input = screen.getByRole("textbox", { name: "Правильный ответ 2" });
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(updateAdminTest).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Удалить правильный ответ 2" }));
    expect(screen.queryByRole("alert")).toBeNull();

    fireEvent.submit(screen.getByRole("button", { name: "Сохранить изменения" }).closest("form")!);
    expect(screen.getByRole("dialog", { name: "Сохранить изменения?" })).toBeTruthy();
    expect(createAdminTest).not.toHaveBeenCalled();
  });
  it("blocks a new empty text alias and clears the error after entering a valid one", () => {
    render(
      <AdminTestForm
        mode="create"
        directions={[{ id: 1, name: "Право" }]}
        onBack={vi.fn()}
        onSaved={vi.fn()}
      />,
    );
    openQuestions();
    fireEvent.click(screen.getByRole("button", { name: "Добавить первый вопрос" }));
    fireEvent.click(screen.getAllByRole("button", { name: "Текст" }).at(-1)!);
    expect(screen.getByRole("alert").textContent).toContain("пустой вариант");
    fireEvent.change(screen.getByRole("textbox", { name: "Текст вопроса" }), { target: { value: "Столица?" } });
    fireEvent.change(screen.getByRole("textbox", { name: "Правильный ответ 1" }), {
      target: { value: "Москва" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

it("edits and removes the original question while filtering by type, number or text", () => {
  const questions: AdminTestDetail["questions"] = [
    { ...detail.questions[0], text: "Столица", correctAnswers: ["Москва"] },
    { ...detail.questions[0], questionId: 18, text: "Планета", correctAnswers: ["Марс"] },
  ];
  render(
    <AdminTestForm
      mode="edit"
      editingTest={{ ...detail, questions }}
      directions={[]}
      onBack={vi.fn()}
      onSaved={vi.fn()}
    />,
  );
  openQuestions();
  const search = screen.getByRole("searchbox");
  fireEvent.change(search, { target: { value: "план" } });
  expect(screen.queryByRole("button", { name: /Столица/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Планета/ }));
  fireEvent.change(screen.getByLabelText("Текст вопроса"), { target: { value: "Планета №2" } });
  expect(screen.queryByRole("dialog")).toBeNull();
  fireEvent.change(search, { target: { value: "2" } });
  expect(screen.getByRole("button", { name: /Планета №2/ })).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Один ответ" })[0]);
  expect(screen.getByText("Вопросы не найдены")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: "Текст" })[0]);
  fireEvent.click(screen.getByRole("button", { name: "Удалить вопрос" }));

  expect(screen.getByRole("button", { name: /Столица/ })).toBeTruthy();
  expect(screen.queryByText("Планета №2")).toBeNull();
  expect(updateAdminTest).not.toHaveBeenCalled();
});

it("keeps search available without edit actions in embedded read-only mode", () => {
  render(
    <AdminTestForm
      mode="view"
      embedded
      editingTest={detail}
      directions={[]}
      onBack={vi.fn()}
      onSaved={vi.fn()}
    />,
  );
  expect(screen.getByRole("searchbox")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Редактировать|Сохранить|Удалить|Текстовый/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  expect(screen.getByText("Название теста").nextElementSibling?.textContent).toBe(detail.title);
  expect(screen.getAllByText("Не указана")).toHaveLength(2);
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.queryByRole("combobox")).toBeNull();
});

it("shows readable Moscow dates only in the settings preview, preserving editable values", () => {
  const props = {
    editingTest: {
      ...detail, startDate: "2026-09-13T21:45:00Z", endDate: "2026-09-18T17:30:00Z",
      passingScore: 0, questionLimit: 1,
    },
    directions: [], onBack: vi.fn(), onSaved: vi.fn(),
  };
  const { container, rerender } = render(<AdminTestForm {...props} mode="view" embedded />);
  fireEvent.click(screen.getByRole("button", { name: "Настройки" }));
  const dates = container.querySelectorAll("time");
  expect(dates).toHaveLength(2);
  expect(dates[0].dateTime).toBe("2026-09-14T00:45");
  expect(dates[0].textContent).toContain("14 сентября 2026");
  expect(dates[0].textContent).toContain("00:45");
  expect(dates[1].textContent).toContain("18 сентября 2026");
  expect(dates[1].textContent).toContain("20:30");
  expect(screen.getByText("0%")).toBeTruthy();
  expect(screen.getByText("Случайные вопросы · 1 из 1")).toBeTruthy();
  expect(container.querySelector('input[type="datetime-local"]')).toBeNull();

  rerender(<AdminTestForm {...props} mode="edit" />);
  const start = screen.getByLabelText("Дата начала") as HTMLInputElement;
  const end = screen.getByLabelText("Дата окончания") as HTMLInputElement;
  expect([start.type, end.type]).toEqual(["datetime-local", "datetime-local"]);
  expect([start.value, end.value]).toEqual(["2026-09-14T00:45", "2026-09-18T20:30"]);
  expect(start.disabled || end.disabled).toBe(false);
});

const mixed = {
  ...detail,
  maxQuestionId: 22,
  questions: [
    { ...detail.questions[0], correctAnswers: ["Москва"] },
    {
      ...detail.questions[0],
      questionId: 17,
      type: "single" as const,
      text: "Дважды два?",
      correctAnswers: [],
      answers: [
        { id: "a", text: "3", isCorrect: true },
        { id: "b", text: "4", isCorrect: false },
      ],
    },
  ],
};

function editMixed() {
  const onBack = vi.fn();
  render(
    <AdminTestForm
      mode="edit"
      editingTest={mixed}
      directions={[{ id: 1, name: "Право" }]}
      onBack={onBack}
      onSaved={vi.fn()}
    />,
  );
  return onBack;
}

const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

it("keeps edits in both sections with a single combined save and no question dialogs", async () => {
  vi.mocked(updateAdminTest).mockResolvedValueOnce({ revision: 2, message: "OK", testId: mixed._id });
  editMixed();
  expect(screen.queryByRole("searchbox")).toBeNull();
  fireEvent.change(screen.getByRole("textbox", { name: "Название теста" }), {
    target: { value: "Проверка знаний" },
  });
  openQuestions();
  fireEvent.change(screen.getByLabelText("Правильный ответ 1"), { target: { value: "Омск" } });
  click("Следующий вопрос");
  click("Скрыть список");
  fireEvent.click(screen.getByRole("radio", { name: "Правильный вариант 2" }));
  fireEvent.change(screen.getByRole("spinbutton", { name: "Баллы" }), { target: { value: "5" } });
  click("Предыдущий вопрос");
  expect(screen.getByDisplayValue("Омск")).toBeTruthy();
  click("Настройки");
  expect(screen.getByDisplayValue("Проверка знаний")).toBeTruthy();
  openQuestions();
  click("Следующий вопрос");
  expect(screen.getByDisplayValue("5")).toBeTruthy();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(updateAdminTest).not.toHaveBeenCalled();
  click("Сохранить изменения");
  click("Сохранить");
  expect(updateAdminTest).toHaveBeenCalledTimes(1);
  expect(updateAdminTest).toHaveBeenCalledWith(
    mixed._id,
    expect.objectContaining({
      title: "Проверка знаний",
      questions: [
        { ...mixed.questions[0], correctAnswers: ["Омск"] },
        {
          ...mixed.questions[1],
          points: 5,
          answers: [
            { id: "a", text: "3", isCorrect: false },
            { id: "b", text: "4", isCorrect: true },
          ],
        },
      ],
    }),
  );
  await screen.findByText("Понятно");
});

it("finds an invalid question outside the active filter and keeps the draft when going back", () => {
  const onBack = editMixed();
  openQuestions();
  click("Следующий вопрос");
  fireEvent.change(screen.getByRole("textbox", { name: "Вариант 1" }), { target: { value: "" } });
  click("Предыдущий вопрос");
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "1" } });
  click("Настройки");
  click("Сохранить изменения");
  expect(screen.getByText(/Вопрос №2, ответ №1/)).toBeTruthy();
  expect(screen.getByRole("textbox", { name: "Вариант 1" }).getAttribute("aria-invalid")).toBe("true");
  expect(screen.queryByRole("dialog")).toBeNull();
  click("Назад");
  expect(onBack).not.toHaveBeenCalled();
  click("Продолжить редактирование");
  click("Назад");
  click("Выйти без сохранения");
  expect(onBack).toHaveBeenCalledOnce();
  expect(updateAdminTest).not.toHaveBeenCalled();
});

it("restores deleted questions in sequence and duplicates with a fresh id", async () => {
  editMixed();
  openQuestions();
  click("Удалить вопрос");
  click("Удалить вопрос");
  expect(screen.getByText("Вопросов пока нет")).toBeTruthy();
  click("Вернуть");
  click("Вернуть");
  click("Дублировать вопрос");
  fireEvent.change(screen.getByLabelText("Правильный ответ 1"), { target: { value: "Копия" } });
  click("Сохранить изменения");
  vi.mocked(updateAdminTest).mockResolvedValueOnce({revision: 2, message: "OK", testId: mixed._id});
  click("Сохранить");
  expect(updateAdminTest).toHaveBeenCalledWith(
    mixed._id,
    expect.objectContaining({
      questions: [...mixed.questions, { ...mixed.questions[0], questionId: 23, correctAnswers: ["Копия"] }],
    }),
  );
  await screen.findByText("Понятно");
});
