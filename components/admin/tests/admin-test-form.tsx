"use client";
import { QuestionLimitField } from "./question-limit-field";
import { questionLimitError } from "@/lib/admin/admin-tests-utils";
import { BFF_DEV } from "@/lib/config";
import { useContextGuard } from "@/lib/bff/use-context-guard";

import { TestEditorFrame, type EditorPage } from "./test-editor-frame";
import { TestQuestionWorkspace, questionIssue } from "./test-question-workspace";
import ui from "./test-editor.module.css";
import { TestConditionsView, TestInfoView } from "./test-settings-view";
import { AdminTestSaveRecalcDialog } from "@/components/admin/tests/admin-test-save-recalc-dialog";
import styles from "@/components/admin/tests/admin-tests.module.css";
import { Toggle } from "@/components/ui/toggle";
import { createAdminTest, updateAdminTest, type AdminTestUpdateRecalc } from "@/lib/admin/admin-tests-api";
import type { AdminTestDetail, AdminTestFormData, Direction } from "@/lib/admin/admin-tests-types";
import { emptyAdminTestForm, testDetailToFormData } from "@/lib/admin/admin-tests-utils";
import { useRef, useState } from "react";

type FormMode = "create" | "edit" | "view";

interface AdminTestFormProps {
  mode: FormMode;
  directions: Direction[];
  editingTest?: AdminTestDetail | null;
  defaultDirection?: string;
  embedded?: boolean;
  onBack: () => void;
  onSaved: () => void;
}

export function AdminTestForm(props: AdminTestFormProps) {
  const key = [
    props.mode,
    props.editingTest?._id,
    props.editingTest?.expectedRevision,
    props.defaultDirection,
  ].join(":");
  return <TestFormContent key={key} {...props} />;
}

function TestFormContent({
  mode,
  directions,
  editingTest = null,
  defaultDirection = "",
  embedded = false,
  onBack,
  onSaved,
}: AdminTestFormProps) {
  const isReadOnly = mode === "view";
  const contentReadOnly =
    isReadOnly || (BFF_DEV && mode === "edit" && !editingTest?.actions?.can_edit_metadata);
  const settingsReadOnly =
    isReadOnly || (BFF_DEV && mode === "edit" && !editingTest?.actions?.can_edit_settings);
  useContextGuard(!isReadOnly);
  const [formDraft, setTestData] = useState<AdminTestFormData>(() => {
    if (editingTest && mode !== "create") return testDetailToFormData(editingTest);
    const base = emptyAdminTestForm();
    if (BFF_DEV && mode === "create") base.published = false;
    if (defaultDirection) {
      base.direction = defaultDirection;
    }
    return base;
  });
  const [initialData] = useState(formDraft);
  const testData = formDraft;
  const [page, setPage] = useState<EditorPage>(embedded ? "collection" : "settings");
  const jump = useRef<((index: number) => void) | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveDialog, setSaveDialog] = useState<"confirm" | "result" | null>(null);
  const [saveDialogError, setSaveDialogError] = useState<string | null>(null);
  const [saveRecalc, setSaveRecalc] = useState<AdminTestUpdateRecalc | null>(null);

  const title =
    mode === "view" ? "Просмотр теста" : mode === "edit" ? "Редактирование теста" : "Создание нового теста";

  const handleFieldChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const { name, value } = e.target;
    setTestData((prev) => ({
      ...prev,
      [name]: name === "timeLimitMinutes" ? Number(value) : value,
    }));
  };

  function payload(): AdminTestFormData {
    return {
      ...testData,
      questions: testData.questions.map((q) =>
        q.type === "text" ? { ...q, answers: [] } : { ...q, correctAnswers: [] },
      ),
    };
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isReadOnly || saving || saveDialog || (contentReadOnly && settingsReadOnly)) return;

    if (testData.questions.length === 0 && (!BFF_DEV || testData.published)) {
      setPage("collection");
      setError("Добавьте хотя бы один вопрос");
      return;
    }

    setError(null);
    const limitError = questionLimitError(testData.questionLimit, testData.questions.length);
    if (limitError) {
      setPage("settings");
      setError(limitError);
      return;
    }

    if (!contentReadOnly) {
      for (const [index, question] of testData.questions.entries()) {
        const issue = questionIssue(question);
        if (!issue) continue;
        setPage("collection");
        jump.current?.(index);
        const answer = issue.answerIndex === undefined ? "" : ", ответ №" + (issue.answerIndex + 1);
        setError("Вопрос №" + (index + 1) + answer + ". " + issue.message);
        return;
      }
    }

    if (mode === "edit" && editingTest) {
      setSaveDialogError(null);
      setSaveRecalc(null);
      setSaveDialog("confirm");
      return;
    }

    setSaving(true);
    try {
      await createAdminTest(payload());
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Не удалось сохранить тест");
    } finally {
      setSaving(false);
    }
  };

  const confirmEditSave = async () => {
    if (!editingTest) return;
    setSaving(true);
    setSaveDialogError(null);
    try {
      const result = await updateAdminTest(editingTest._id, payload());
      setTestData((prev) => ({
        ...prev,
        expectedRevision: result.revision ?? prev.expectedRevision,
        maxQuestionId: result.maxQuestionId ?? prev.maxQuestionId,
      }));
      setSaveRecalc(result.recalc ?? null);
      setSaveDialog("result");
    } catch (err) {
      setSaveDialogError(err instanceof Error ? err.message : "Не удалось сохранить тест");
    } finally {
      setSaving(false);
    }
  };

  const closeSaveDialog = () => {
    if (saving) return;
    const wasResult = saveDialog === "result";
    setSaveDialog(null);
    setSaveDialogError(null);
    if (wasResult) {
      onSaved();
    }
  };

  const totalPoints = testData.questions.reduce((sum, q) => sum + q.points, 0);

  return (
    <>
      <TestEditorFrame
        title={title}
        testName={testData.title}
        page={page}
        onPageChange={setPage}
        summary={
          testData.questions.length ? (
            <>
              Вопросов — {testData.questions.length} · Баллов — {totalPoints}
            </>
          ) : (
            "Добавить вопросы и ответы"
          )
        }
        embedded={embedded}
        published={testData.published}
        onBack={onBack}
        hasChanges={() =>
          !isReadOnly && formDraft !== initialData && JSON.stringify(payload()) !== JSON.stringify(initialData)
        }
        onSubmit={handleSubmit}
        error={error}
        saveLabel={
          isReadOnly
            ? undefined
            : saving
              ? "Сохранение…"
              : mode === "edit"
                ? "Сохранить изменения"
                : "Создать тест"
        }
        disabled={
          saving || (contentReadOnly && settingsReadOnly) || (!BFF_DEV && testData.questions.length === 0)
        }
        collection="Вопросы"
        count={testData.questions.length}
        info={isReadOnly ? <TestInfoView data={testData} /> : (
          <>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Название теста</span>
              <input
                className={ui.input}
                name="title"
                value={testData.title}
                onChange={handleFieldChange}
                required
                disabled={contentReadOnly}
              />
            </label>

            {BFF_DEV ? (
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Описание</span>
                <textarea
                  className={ui.input}
                  maxLength={2000}
                  value={testData.description || ""}
                  disabled={contentReadOnly}
                  onChange={(e) => setTestData((p) => ({ ...p, description: e.target.value }))}
                />
              </label>
            ) : null}
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Направление</span>
              <select
                className={ui.input}
                name="direction"
                value={testData.direction}
                onChange={handleFieldChange}
                required
                disabled={contentReadOnly}
              >
                <option value="">Выберите направление</option>
                {directions.map((d) => (
                  <option key={d.id} value={d.name}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
        settings={isReadOnly ? (
          <TestConditionsView data={testData} attached={editingTest?.isAttached !== false} />
        ) : (
          <>
            <div className={ui.fieldRow}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Дата начала</span>
                <input
                  className={ui.input}
                  type="datetime-local"
                  name="startDate"
                  value={testData.startDate}
                  onChange={handleFieldChange}
                  required={!BFF_DEV || testData.published}
                  disabled={settingsReadOnly}
                />
              </label>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Дата окончания</span>
                <input
                  className={ui.input}
                  type="datetime-local"
                  name="endDate"
                  value={testData.endDate}
                  onChange={handleFieldChange}
                  required={!BFF_DEV || testData.published}
                  disabled={settingsReadOnly}
                />
              </label>
            </div>

            <div className={ui.fieldRow}>
              <label className={styles.field}>
                <span className={styles.fieldLabel}>Время на выполнение (мин)</span>
                <input
                  className={ui.input}
                  type="number"
                  name="timeLimitMinutes"
                  min={BFF_DEV && !testData.published ? 0 : 1}
                  max={BFF_DEV ? 1440 : undefined}
                  value={testData.timeLimitMinutes}
                  onChange={handleFieldChange}
                  required
                  disabled={settingsReadOnly}
                />
              </label>

              {BFF_DEV ? (
                <label className={styles.field}>
                  <span className={styles.fieldLabel}>Проходной процент (необязательно)</span>
                  <input
                    className={ui.input}
                    type="number"
                    min={0}
                    max={100}
                    value={testData.passingScore ?? ""}
                    disabled={settingsReadOnly}
                    onChange={(e) =>
                      setTestData((p) => ({
                        ...p,
                        passingScore: e.target.value === "" ? null : Number(e.target.value),
                      }))
                    }
                  />
                </label>
              ) : null}
            </div>
            {BFF_DEV && editingTest?.isAttached !== false && (
              <QuestionLimitField
                limit={testData.questionLimit}
                total={testData.questions.length}
                disabled={settingsReadOnly}
                onChange={(questionLimit) => setTestData((prev) => ({ ...prev, questionLimit }))}
              />
            )}
            {!settingsReadOnly ? (
              <>
                <div className={styles.formToggles}>
                  <Toggle
                    label="Видимость теста для студентов"
                    variant="success"
                    checked={testData.published}
                    onChange={(published) => setTestData((prev) => ({ ...prev, published }))}
                  />
                  <Toggle
                    label="Показ правильных ответов после сдачи"
                    variant="success"
                    checked={testData.visible}
                    onChange={(visible) => setTestData((prev) => ({ ...prev, visible }))}
                  />
                </div>
                <p className={styles.readonlyFlags}>
                  Настройки действуют в выбранном подразделении. Разбор и тренировка доступны при разрешённом
                  просмотре ответов.
                </p>
              </>
            ) : (
              <div className={styles.readonlyFlags}>
                <span>Видимость: {testData.published ? "включена" : "скрыт"}</span>
                <span>Ответы: {testData.visible ? "доступны" : "скрыты"}</span>
              </div>
            )}
          </>
        )}
      >
        <TestQuestionWorkspace
          ref={jump}
          questions={testData.questions}
          maxId={testData.maxQuestionId}
          readOnly={contentReadOnly || saving}
          onChange={(questions) => {
            setTestData((prev) => ({ ...prev, questions }));
            setError(null);
          }}
        />
      </TestEditorFrame>

      {saveDialog ? (
        <AdminTestSaveRecalcDialog
          mode={saveDialog}
          saving={saving}
          saveError={saveDialogError}
          recalc={saveRecalc}
          onCancel={closeSaveDialog}
          onConfirm={() => void confirmEditSave()}
          onCloseResult={closeSaveDialog}
        />
      ) : null}
    </>
  );
}
