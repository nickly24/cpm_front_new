"use client";

import { useRef, useState, useImperativeHandle, type Ref } from "react";
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleDot,
  Copy,
  List,
  ListPlus,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  SquareCheck,
  TextCursorInput,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import { textAnswerIssue } from "@/lib/admin/admin-test-text-answers";
import { nextQuestionId } from "@/lib/admin/admin-tests-utils";
import type {
  AdminTestQuestion as Question,
  AdminTestQuestionType as Kind,
} from "@/lib/admin/admin-tests-types";
import { EditorSearch } from "./test-editor-frame";
import ui from "./test-editor.module.css";
import s from "./test-question-workspace.module.css";

const kinds = [
  { type: "single", label: "Один ответ", icon: CircleDot },
  { type: "multiple", label: "Несколько", icon: SquareCheck },
  { type: "text", label: "Текст", icon: TextCursorInput },
] as const;

const option = (text = "", isCorrect = false) => ({ id: `option_${crypto.randomUUID()}`, text, isCorrect });

export function questionIssue(q: Question) {
  if (q.type === "text") {
    const issue = textAnswerIssue(q);
    if (issue) return { message: issue.message, answerIndex: issue.answerIndex };
  }
  if (!q.text.trim()) return { message: "Введите текст вопроса." };
  if (q.text.length > 4000 && Array.from(q.text).length > 4000)
    return { message: "Сократите вопрос до 4000 символов." };
  if (!Number.isSafeInteger(q.points) || q.points < 1 || q.points > 100000)
    return { message: "Укажите целое число баллов от 1 до 100 000." };
  if (q.type !== "text") {
    if (q.answers.length < 2) return { message: "Добавьте хотя бы два варианта ответа." };
    const answerIndex = q.answers.findIndex(
      (a) => !a.text.trim() || (a.text.length > 2000 && Array.from(a.text).length > 2000),
    );
    if (answerIndex >= 0)
      return {
        answerIndex,
        message: q.answers[answerIndex].text.trim()
          ? "Сократите вариант до 2000 символов."
          : "Заполните или удалите пустой вариант.",
      };
    const correct = q.answers.filter((a) => a.isCorrect).length;
    if (!correct || (q.type === "single" && correct !== 1))
      return {
        message:
          q.type === "single" ? "Отметьте один правильный ответ." : "Отметьте хотя бы один правильный ответ.",
      };
  }
  return null;
}

interface Props {
  questions: Question[];
  maxId?: number;
  readOnly: boolean;
  onChange: (questions: Question[]) => void;
  ref: Ref<(index: number) => void>;
}

export function TestQuestionWorkspace({ questions, maxId, readOnly, onChange, ref }: Props) {
  const [active, setActive] = useState(0);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("");
  const [browse, setBrowse] = useState(false);
  const [focused, setFocused] = useState(false);
  const [deletions, setDeletions] = useState<{ question: Question; index: number }[]>([]);
  const removed = deletions.at(-1);
  const rail = useRef<HTMLDivElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const lastId = useRef(0);
  const search = query.trim().toLowerCase();
  const results = questions.flatMap((q, i) =>
    (!filter || q.type === filter) &&
    (!search || String(i + 1) === search || q.text.toLowerCase().includes(search))
      ? [i]
      : [],
  );
  const q = questions[active];
  const position = results.indexOf(active);
  const issue = q && !readOnly ? questionIssue(q) : null;
  const clear = () => {
    setQuery("");
    setFilter("");
  };
  const select = (index: number, focus = false) => {
    setActive(index);
    setBrowse(false);
    requestAnimationFrame(() => {
      rail.current?.querySelector<HTMLElement>('[aria-current="true"]')?.scrollIntoView?.({ block: "nearest" });
      if (editor.current) editor.current.scrollTop = 0;
      if (focus) editor.current?.querySelector("textarea")?.focus();
    });
  };
  useImperativeHandle(ref, () => (index: number) => {
    clear();
    select(index);
    requestAnimationFrame(() => editor.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
  });
  const add = (source?: Question) => {
    const id = Math.max(nextQuestionId(questions), (maxId ?? 0) + 1, lastId.current + 1);
    lastId.current = id;
    const next: Question = source
      ? { ...source, questionId: id }
      : {
          questionId: id,
          type: "single",
          text: "",
          points: 1,
          answers: [option(), option()],
          correctAnswers: [],
        };
    onChange([...questions, next]);
    clear();
    select(questions.length, true);
  };
  const remove = () => {
    setDeletions((previous) => [...previous, { question: q, index: active }]);
    onChange(questions.filter((_, i) => i !== active));
    clear();
    select(Math.max(0, Math.min(active, questions.length - 2)));
  };
  const undo = () => {
    if (!removed) return;
    const { question, index } = removed;
    onChange([...questions.slice(0, index), question, ...questions.slice(index)]);
    clear();
    select(index);
    setDeletions((previous) => previous.slice(0, -1));
  };
  const update = (patch: Partial<Question>) => {
    onChange(questions.map((item, index) => (index === active ? { ...item, ...patch } : item)));
  };

  // Keep both sets of inputs while switching type. Only the selected type is sent on save.
  const changeType = (type: Kind) => {
    if (type === q.type) return;
    if (type === "text") {
      const correct = q.answers.filter((a) => a.isCorrect).map((a) => a.text);
      update({
        type,
        correctAnswers: q.correctAnswers.length ? q.correctAnswers : correct.length ? correct : [""],
      });
    } else {
      let answers = q.answers;
      if (!answers.length) {
        answers = q.correctAnswers.map((text) => option(text, !!text.trim()));
        while (answers.length < 2) answers.push(option());
      }
      const first = answers.findIndex((a) => a.isCorrect);
      update({
        type,
        answers: type === "multiple" ? answers : answers.map((a, i) => ({ ...a, isCorrect: i === first })),
      });
    }
    setFilter("");
  };
  const addButton = !readOnly && (
    <button type="button" className={s.add} onClick={() => add()} aria-label="Добавить вопрос">
      <Plus size={17} />
      Вопрос
    </button>
  );
  return (
    <div className={s.workspace} data-browse={browse} data-focused={focused}>
      <aside className={s.sidebar} aria-label="Список вопросов">
        <div className={s.sidebarHead}>
          <div className={s.row}>
            <h3>
              Вопросы <span>{questions.length}</span>
            </h3>
            {addButton}
            <button
              type="button"
              className={s.mobile}
              aria-label="Закрыть список"
              onClick={() => setBrowse(false)}
            >
              <X size={18} />
            </button>
          </div>
          <EditorSearch label="Номер или текст вопроса" value={query} onChange={setQuery} />
          <div className={s.filters} role="group" aria-label="Фильтр по типу">
            <button type="button" aria-pressed={!filter} onClick={() => setFilter("")}>
              Все
            </button>
            {kinds.map(({ type, label }) => (
              <button type="button" key={type} aria-pressed={filter === type} onClick={() => setFilter(type)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className={s.list} ref={rail}>
          {results.map((i) => {
            const item = questions[i];
            const kind = kinds.find((k) => k.type === item.type)!;
            return (
              <button
                type="button"
                key={item.questionId}
                aria-current={i === active}
                onClick={() => select(i)}
                className={s.entry}
              >
                <span className={s.number}>{i + 1}</span>
                <span className={s.entryText}>
                  <strong>{item.text.trim() || "Новый вопрос"}</strong>
                  <small>
                    <kind.icon size={13} />
                    {kind.label} · {item.points} б.
                  </small>
                </span>
                {!readOnly && questionIssue(item) && (
                  <AlertCircle className={s.warning} size={16} aria-label="Нужно заполнить" />
                )}
              </button>
            );
          })}
          {!results.length && questions.length > 0 && (
            <div className={ui.empty}>
              <strong>Вопросы не найдены</strong>
              <button className={ui.edit} type="button" onClick={clear}>
                Сбросить фильтры
              </button>
            </div>
          )}
        </div>
      </aside>
      <section className={s.work} aria-label="Редактор вопроса">
        {removed && (
          <div className={s.undo} role="status">
            Вопрос {removed.index + 1} удалён
            <button type="button" onClick={undo}>
              <Undo2 size={16} />
              Вернуть
            </button>
            <button type="button" aria-label="Скрыть уведомление" onClick={() => setDeletions([])}>
              <X size={17} />
            </button>
          </div>
        )}
        {!q ? (
          <div className={ui.empty}>
            <ListPlus size={32} />
            <strong>Вопросов пока нет</strong>
            {!readOnly && (
              <button type="button" className={s.add} onClick={() => add()}>
                Добавить первый вопрос
              </button>
            )}
          </div>
        ) : (
          <>
            <div className={s.toolbar}>
              <button
                type="button"
                className={s.focus}
                aria-label={focused ? "Показать список" : "Скрыть список"}
                title={focused ? "Показать список" : "Скрыть список"}
                onClick={() => {
                  setFocused(!focused);
                  clear();
                }}
              >
                {focused ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
              <button
                type="button"
                className={s.mobile}
                onClick={() => setBrowse(true)}
                aria-label="Список вопросов"
              >
                <List size={19} />
              </button>
              <h3>
                Вопрос {active + 1} <span>из {questions.length}</span>
              </h3>
              <button
                type="button"
                className={s.icon}
                aria-label="Предыдущий вопрос"
                disabled={position <= 0}
                onClick={() => select(results[position - 1])}
              >
                <ChevronLeft size={19} />
              </button>
              <button
                type="button"
                className={s.icon}
                aria-label="Следующий вопрос"
                disabled={position >= results.length - 1}
                onClick={() => select(results[position + 1])}
              >
                <ChevronRight size={19} />
              </button>
              <div className={s.actions}>
                {!readOnly && (
                  <>
                    <button type="button" className={s.mobile} onClick={() => add()} aria-label="Новый вопрос">
                      <Plus size={19} />
                    </button>
                    <button
                      type="button"
                      className={s.icon}
                      title="Дублировать вопрос"
                      aria-label="Дублировать вопрос"
                      onClick={() => add(q)}
                    >
                      <Copy size={17} />
                    </button>
                    <button
                      type="button"
                      className={s.danger}
                      title="Удалить вопрос"
                      aria-label="Удалить вопрос"
                      onClick={remove}
                    >
                      <Trash2 size={17} />
                    </button>
                  </>
                )}
              </div>
            </div>
            <div className={s.scroll} ref={editor}>
              <fieldset disabled={readOnly} className={s.fields} key={q.questionId}>
                <div className={s.options}>
                  <div className={s.types} role="group" aria-label="Тип вопроса">
                    {kinds.map(({ type, icon: Icon, label }) => (
                      <button
                        type="button"
                        key={type}
                        aria-pressed={type === q.type}
                        onClick={() => changeType(type)}
                      >
                        <Icon size={17} />
                        {label}
                      </button>
                    ))}
                  </div>
                  <label className={s.points}>
                    Баллы
                    <input
                      type="number"
                      step="any"
                      inputMode="numeric"
                      value={q.points || ""}
                      onChange={(e) => update({ points: Number(e.target.value) })}
                    />
                  </label>
                </div>
                <label className={s.prompt}>
                  Текст вопроса
                  <textarea
                    className={ui.input}
                    rows={3}
                    placeholder="Введите вопрос"
                    value={q.text}
                    onChange={(e) => update({ text: e.target.value })}
                  />
                </label>
                <div className={s.answerTitle}>
                  <strong>{q.type === "text" ? "Правильные ответы" : "Варианты ответов"}</strong>
                  <span>
                    {q.type === "text"
                      ? "Принимается любой из указанных ответов"
                      : q.type === "single"
                        ? "Выберите один правильный ответ"
                        : "Отметьте все правильные ответы"}
                  </span>
                </div>
                <div className={s.answers}>
                  {q.type === "text"
                    ? q.correctAnswers.map((value, i) => (
                        <div className={s.answer} key={i} data-correct={!!value.trim()}>
                          <Check size={19} aria-hidden />
                          <input
                            className={s.value}
                            aria-label={`Правильный ответ ${i + 1}`}
                            placeholder={`Ответ ${i + 1}`}
                            value={value}
                            aria-invalid={issue?.answerIndex === i}
                            onChange={(e) =>
                              update({
                                correctAnswers: q.correctAnswers.map((a, j) => (j === i ? e.target.value : a)),
                              })
                            }
                          />
                          {!readOnly && (
                            <button
                              type="button"
                              className={s.danger}
                              aria-label={`Удалить правильный ответ ${i + 1}`}
                              onClick={() =>
                                update({ correctAnswers: q.correctAnswers.filter((_, j) => i !== j) })
                              }
                            >
                              <X size={17} />
                            </button>
                          )}
                        </div>
                      ))
                    : q.answers.map((a, i) => (
                        <div className={s.answer} key={a.id} data-correct={a.isCorrect}>
                          <input
                            type={q.type === "single" ? "radio" : "checkbox"}
                            aria-label={`Правильный вариант ${i + 1}`}
                            name={q.type === "single" ? "correctOption" : undefined}
                            checked={a.isCorrect}
                            onChange={(e) =>
                              update({
                                answers: q.answers.map((v, j) => ({
                                  ...v,
                                  isCorrect: i === j ? e.target.checked : q.type === "multiple" && v.isCorrect,
                                })),
                              })
                            }
                          />
                          <textarea
                            rows={1}
                            className={s.value}
                            aria-label={`Вариант ${i + 1}`}
                            placeholder={`Вариант ${i + 1}`}
                            value={a.text}
                            aria-invalid={issue?.answerIndex === i}
                            onChange={(e) =>
                              update({
                                answers: q.answers.map((v, j) =>
                                  i === j ? { ...v, text: e.target.value } : v,
                                ),
                              })
                            }
                          />
                          {!readOnly && (
                            <button
                              type="button"
                              className={s.danger}
                              aria-label={`Удалить вариант ${i + 1}`}
                              disabled={q.answers.length <= 2}
                              onClick={() => update({ answers: q.answers.filter((_, j) => i !== j) })}
                            >
                              <X size={17} />
                            </button>
                          )}
                        </div>
                      ))}
                </div>
                {!readOnly && (
                  <button
                    type="button"
                    className={s.append}
                    onClick={() => {
                      if (q.type === "text") update({ correctAnswers: [...q.correctAnswers, ""] });
                      else update({ answers: [...q.answers, option()] });
                      requestAnimationFrame(() =>
                        editor.current
                          ?.querySelector<HTMLElement>(`.${s.answer}:last-child .${s.value}`)
                          ?.focus(),
                      );
                    }}
                  >
                    <Plus size={17} />
                    {q.type === "text" ? "Добавить ответ" : "Добавить вариант"}
                  </button>
                )}
                {issue && (
                  <p className={ui.problem} role="alert">
                    {issue.answerIndex !== undefined && `Ответ №${issue.answerIndex + 1}. `}
                    {issue.message}
                  </p>
                )}
              </fieldset>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
