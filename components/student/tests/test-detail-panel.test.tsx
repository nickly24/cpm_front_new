// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TestDetailPanel } from "./test-detail-panel";
import type { StudentTestItem } from "@/lib/student/tests-types";
afterEach(cleanup);
function show(test: Partial<StudentTestItem>, withSession = false) {
  const actions = {
    onStartTest: vi.fn(),
    onPractice: vi.fn(),
    onResumeTest: vi.fn(),
    onViewAnswers: vi.fn(),
  };
  render(
    <TestDetailPanel
      test={{ id: "a", status: "available", ...test }}
      session={withSession ? { id: "s", testId: "a", score: 85 } : null}
      {...actions}
    />,
  );
  return actions;
}
const click = (name: string) =>
  fireEvent.click(screen.getByRole("button", { name }));
it("keeps official and practice launches separate", () => {
  const actions = show({ canStart: true, canPractice: true });
  click("Тренироваться");
  expect(actions.onPractice).toHaveBeenCalledWith("a");
  expect(actions.onStartTest).not.toHaveBeenCalled();
  click("Пройти тест");
  expect(actions.onStartTest).toHaveBeenCalledWith("a");
});
it("uses the completed session for permitted review", () => {
  const actions = show(
    {
      status: "completed",
      isCompleted: true,
      canViewResults: true,
      canPractice: true,
    },
    true,
  );
  expect(screen.queryByRole("button", { name: "Пройти тест" })).toBeNull();
  click("Смотреть ответы");
  expect(actions.onViewAnswers).toHaveBeenCalledWith("a", "s");
  click("Тренироваться");
  expect(actions.onPractice).toHaveBeenCalledWith("a");
});
it("hides locked answers even when there is a result", () => {
  show({ status: "completed", isCompleted: true, canPractice: true }, true);
  expect(screen.queryByRole("button", { name: "Смотреть ответы" })).toBeNull();
});
it.each([true, false])(
  "routes an existing attempt back to its owner, expired=%s",
  (expired) => {
    const actions = show({
      canSubmitExpired: expired,
      canResume: !expired,
      activeAttempt: {
        id: "attempt",
        remainingSeconds: 30,
        answeredCount: 1,
        totalQuestions: 2,
      },
    });
    click(expired ? "Отправить сохранённые ответы" : "Продолжить тест");
    expect(actions.onResumeTest).toHaveBeenCalledWith("a", "attempt");
  },
);
