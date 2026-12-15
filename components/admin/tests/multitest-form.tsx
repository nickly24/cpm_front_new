"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Layers, X } from "lucide-react";
import { Toggle } from "@/components/ui/toggle";
import { EditorSearch, TestEditorFrame, type EditorPage } from "./test-editor-frame";
import ui from "./test-editor.module.css";
import { domain } from "@/lib/bff/client";
import { allTestsPages, createDomain, rfcDate, type OwnerTest } from "@/lib/bff/tests-admin";
import { complexTestDirection, type MultiMode, type MultiSource } from "@/lib/admin/multitest-types";
import type { AdminTestDetail, Direction } from "@/lib/admin/admin-tests-types";
import { toDatetimeLocalValue } from "@/lib/admin/admin-tests-utils";
import styles from "./admin-tests.module.css";

interface Props {
  initial: AdminTestDetail | null;
  directions: Direction[];
  onBack(): void;
  onSaved(): void;
}

function saveErrorPage(error: unknown): EditorPage | undefined {
  const code = error && typeof error === "object" && "code" in error ? error.code : null;
  const field = typeof code === "string" ? code : error instanceof Error ? error.message : "";
  // Only switch when the service identifies an affected field.
  if (/(^|[^a-z])(sources?|definition|question_count|question_limit)([^a-z]|$)/i.test(field))
    return "collection";
  if (/(^|[^a-z])(settings|title|description|direction|start_at|end_at|time_limit|passing_score|dates?|period)([^a-z]|$)/i.test(field))
    return "settings";
  if (field === "Некорректная дата") return "settings";
}

export function MultitestForm({ initial, directions, onBack, onSaved }: Props) {
  const [page, setPage] = useState<EditorPage>("settings");
  const [mode, setMode] = useState<MultiMode>(initial?.multitest?.mode ?? "thematic");
  const [direction, setDirection] = useState(
    directions.find((d) => d.id === initial?.directionId)?.id ?? directions[0]?.id ?? 0,
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sources, setSources] = useState<MultiSource[]>(initial?.multitest?.sources ?? []);
  const [catalog, setCatalog] = useState<OwnerTest[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [published, setPublished] = useState(initial?.published ?? false);
  const [visible, setVisible] = useState(initial?.visible ?? false);
  const [start, setStart] = useState(toDatetimeLocalValue(initial?.startDate));
  const [end, setEnd] = useState(toDatetimeLocalValue(initial?.endDate));
  const [minutes, setMinutes] = useState(initial?.timeLimitMinutes ?? 30);
  const [passing, setPassing] = useState(initial?.passingScore?.toString() ?? "");
  const [error, setError] = useState("");
  const [checkSources, setCheckSources] = useState(false);
  const [busy, setBusy] = useState(false);
  const fields = { mode, direction, title, description, sources, published, visible, start, end, minutes, passing };
  const [initialFields] = useState(fields);

  useEffect(() => {
    let active = true;
    allTestsPages<{ test: OwnerTest }>(
      `/tests/catalog?view=admin&source_only=true&is_archived=${initial ? "all" : "false"}`,
    )
      .then((rows) => {
        if (active) setCatalog(rows.map((row) => row.test));
      })
      .catch((err) => {
        if (active) setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initial]);

  const available = catalog.filter(
    (test) => !test.is_archived && (mode === "complex" || test.direction_id === direction),
  );
  const query = search.trim().toLowerCase();
  const candidates = available.filter(
    (test) =>
      test.question_count > 0 &&
      !sources.some((source) => source.test_id === test.id) &&
      (!query || `${test.title} ${test.direction_name ?? ""}`.toLowerCase().includes(query)),
  );
  const total = sources.reduce((sum, source) => sum + source.count, 0);
  const valid =
    sources.length > 0 &&
    sources.every((source) => {
      const test = available.find((t) => t.id === source.test_id);
      return (
        test &&
        Number.isSafeInteger(source.count) &&
        source.count >= 1 &&
        source.count <= test.question_count
      );
    });

  const sourceError = sources.length
    ? "Проверьте исходные тесты и количество вопросов."
    : "Добавьте хотя бы один исходный тест.";

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || loading) return;
    if (!valid) {
      setPage("collection");
      setCheckSources(true);
      return;
    }
    setBusy(true);
    setCheckSources(false);
    setError("");
    try {
      const body = {
        title,
        description,
        direction_id: mode === "complex" ? complexTestDirection.id : direction,
        definition: { mode, sources },
        expected_revision: initial?.expectedRevision ?? 0,
        settings: {
          published,
          answers_visible: visible,
          start_at: rfcDate(start),
          end_at: rfcDate(end),
          time_limit_minutes: minutes,
          passing_score: passing === "" ? null : Number(passing),
        },
      };
      if (initial)
        await domain("/tests/multitests/" + initial._id, {
          method: "PUT",
          body: JSON.stringify(body),
        });
      else await createDomain("/tests/multitests", body);
      onSaved();
    } catch (err) {
      const target = saveErrorPage(err);
      if (target) setPage(target);
      setError(err instanceof Error ? err.message : "Не удалось сохранить мультитест");
    } finally {
      setBusy(false);
    }
  }
  return (
    <TestEditorFrame
      title={initial ? "Редактирование мультитеста" : "Создание мультитеста"}
      testName={title}
      page={page}
      onPageChange={setPage}
      published={published}
      onBack={onBack}
      hasChanges={() => JSON.stringify(fields) !== JSON.stringify(initialFields)}
      onSubmit={save}
      error={error || (checkSources && !valid ? sourceError : "")}
      saveLabel={busy ? "Сохранение…" : "Сохранить мультитест"}
      disabled={busy || loading || (page === "collection" && !valid)}
      collection="Исходные тесты"
      count={sources.length}
      summary={<>Исходных тестов — {sources.length} · Вопросов — {total}</>}
      info={
        <>
          <label className={styles.field}>
            Название
            <input
              className={ui.input}
              required
              maxLength={200}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            Описание
            <textarea
              className={ui.input}
              maxLength={2000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
          <label className={styles.field}>
            Вид мультитеста
            <select
              className={ui.input}
              value={mode}
              onChange={(e) => setMode(e.target.value as MultiMode)}
            >
              <option value="thematic">По направлению</option>
              <option value="complex">Комплексный мультитест</option>
            </select>
          </label>
          {mode === "thematic" ? (
            <label className={styles.field}>
              Направление
              <select
                className={ui.input}
                required
                value={direction}
                onChange={(e) => setDirection(Number(e.target.value))}
              >
                {directions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p>{complexTestDirection.name}</p>
          )}
        </>
      }
      settings={
        <>
          <div className={ui.fieldRow}>
            <label className={styles.field}>
              Начало (МСК)
              <input
                className={ui.input}
                type="datetime-local"
                required={published || Boolean(end)}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              Окончание (МСК)
              <input
                className={ui.input}
                type="datetime-local"
                required={published || Boolean(start)}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
          </div>
          <div className={ui.pair}>
            <label className={styles.field}>
              Время, мин
              <input
                className={ui.input}
                type="number"
                required
                min={published ? 1 : 0}
                max={1440}
                value={minutes}
                onChange={(e) => setMinutes(Number(e.target.value))}
              />
            </label>
            <label className={styles.field}>
              Проходной процент
              <input
                className={ui.input}
                type="number"
                min={0}
                max={100}
                step="any"
                value={passing}
                onChange={(e) => setPassing(e.target.value)}
              />
            </label>
          </div>
          <div className={styles.formToggles}>
            <Toggle
              variant="success"
              label="Опубликовать для учеников"
              checked={published}
              onChange={setPublished}
            />
            <Toggle
              variant="success"
              label="Показывать ответы после сдачи"
              checked={visible}
              onChange={setVisible}
            />
          </div>
        </>
      }
      tools={
        <>
          <p className={ui.meta}>
            {mode === "thematic"
              ? "Можно добавить тесты выбранного направления."
              : "Можно добавить тесты из разных направлений."}
          </p>
          <EditorSearch label="Название или направление" value={search} onChange={setSearch} />
          <label className={styles.field}>
            Добавить тест
            <select
              className={ui.input}
              value=""
              disabled={loading || !candidates.length}
              onChange={(e) => {
                if (!e.target.value) return;
                setSources([...sources, { test_id: e.target.value, count: 1 }]);
                setSearch("");
              }}
            >
              <option value="" disabled>
                {loading
                  ? "Загрузка…"
                  : candidates.length
                    ? "Выберите тест"
                    : query
                      ? "Тесты не найдены"
                      : "Нет доступных тестов"}
              </option>
              {candidates.map((test) => (
                <option key={test.id} value={test.id}>
                  {test.title} · {test.direction_name} · {test.question_count} вопр.
                </option>
              ))}
            </select>
          </label>
          <strong className={ui.total} aria-live="polite">
            Всего вопросов: {total}
          </strong>
        </>
      }
    >
      {!sources.length && !loading && (
        <div className={ui.empty}>
          <Layers size={32} aria-hidden />
          <strong>Добавьте исходный тест</strong>
          <span>Укажите, сколько вопросов взять из каждого теста.</span>
        </div>
      )}
      {sources.map((source) => {
        const test = catalog.find((t) => t.id === source.test_id);
        const title = test?.title ?? source.test_id;
        let issue = "";
        if (!test) issue = "отключён или недоступен в подразделении";
        else if (test.is_archived) issue = "тест в архиве";
        else if (mode === "thematic" && test.direction_id !== direction)
          issue = "тест из другого направления";
        else if (!test.question_count) issue = "в тесте нет вопросов";
        else if (
          !Number.isSafeInteger(source.count) ||
          source.count < 1 ||
          source.count > test.question_count
        )
          issue = `Укажите целое число от 1 до ${test.question_count}`;
        return (
          <article className={ui.source} key={source.test_id}>
            <div>
              <strong>{title}</strong>
              {test?.direction_name && <p className={ui.meta}>{test.direction_name}</p>}
              <p className={!loading && issue ? ui.problem : ui.meta}>
                {loading ? "Загрузка…" : issue || `доступно ${test?.question_count} вопр.`}
              </p>
            </div>
            <label className={styles.field}>
              Вопросов
              <input
                className={ui.input}
                aria-label={`Сколько взять из ${title}`}
                aria-invalid={!loading && Boolean(issue)}
                required
                type="number"
                min={1}
                max={test?.question_count}
                value={source.count || ""}
                onChange={(e) =>
                  setSources(
                    sources.map((s) => (s === source ? { ...s, count: Number(e.target.value) } : s)),
                  )
                }
              />
            </label>
            <button
              type="button"
              className={ui.remove}
              title={`Убрать «${title}»`}
              onClick={() => setSources(sources.filter((s) => s !== source))}
            >
              <X size={16} aria-hidden /> Убрать
            </button>
          </article>
        );
      })}
    </TestEditorFrame>
  );
}
