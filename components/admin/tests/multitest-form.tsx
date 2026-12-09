"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AdminFullscreenBack } from "@/components/admin/admin-fullscreen-back";
import { Button } from "@/components/ui/button";
import { domain } from "@/lib/bff/client";
import {
  allTestsPages,
  createDomain,
  rfcDate,
  type OwnerTest,
} from "@/lib/bff/tests-admin";
import {
  complexTestDirection,
  type MultiMode,
  type MultiSource,
} from "@/lib/admin/multitest-types";
import type { AdminTestDetail, Direction } from "@/lib/admin/admin-tests-types";
import { toDatetimeLocalValue } from "@/lib/admin/admin-tests-utils";
import styles from "./admin-tests.module.css";

interface Props {
  initial: AdminTestDetail | null;
  directions: Direction[];
  onBack(): void;
  onSaved(): void;
}

export function MultitestForm({ initial, directions, onBack, onSaved }: Props) {
  const [mode, setMode] = useState<MultiMode>(
    initial?.multitest?.mode ?? "thematic",
  );
  const [direction, setDirection] = useState(
    directions.find((d) => d.id === initial?.directionId)?.id ??
      directions[0]?.id ??
      0,
  );
  const [title, setTitle] = useState(initial?.title ?? "");
  const [description, setDescription] = useState(initial?.description ?? "");
  const [sources, setSources] = useState<MultiSource[]>(
    initial?.multitest?.sources ?? [],
  );
  const [catalog, setCatalog] = useState<OwnerTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [published, setPublished] = useState(initial?.published ?? false);
  const [visible, setVisible] = useState(initial?.visible ?? false);
  const [start, setStart] = useState(toDatetimeLocalValue(initial?.startDate));
  const [end, setEnd] = useState(toDatetimeLocalValue(initial?.endDate));
  const [minutes, setMinutes] = useState(initial?.timeLimitMinutes ?? 30);
  const [passing, setPassing] = useState(
    initial?.passingScore?.toString() ?? "",
  );
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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
    (test) =>
      !test.is_archived &&
      (mode === "complex" || test.direction_id === direction),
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

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !valid) return;
    setBusy(true);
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
      setError(
        err instanceof Error ? err.message : "Не удалось сохранить мультитест",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className={styles.fullscreenShell}>
      <header className={styles.fullscreenHeader}>
        <div className={styles.fullscreenHeaderContent}>
          <AdminFullscreenBack onBack={onBack} />
          <h1 className={styles.fullscreenTitle}>
            {initial ? "Редактирование мультитеста" : "Создание мультитеста"}
          </h1>
        </div>
      </header>
      <div className={styles.fullscreenBody}>
        <form className={styles.form} onSubmit={save}>
          <section className={styles.formSection}>
            <label className={styles.field}>
              Название
              <input
                className={styles.input}
                required
                maxLength={200}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              Описание
              <textarea
                className={styles.input}
                maxLength={2000}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              Вид мультитеста
              <select
                className={styles.input}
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
                  className={styles.input}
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
          </section>
          <section className={styles.formSection}>
            <h2 className={styles.formSectionTitle}>Исходные тесты</h2>
            <label className={styles.field}>
              Добавить тест
              <select
                className={styles.input}
                value=""
                disabled={loading}
                onChange={(e) =>
                  setSources([
                    ...sources,
                    { test_id: e.target.value, count: 1 },
                  ])
                }
              >
                <option value="">
                  {loading ? "Загрузка…" : "Выберите тест"}
                </option>
                {available
                  .filter(
                    (t) =>
                      t.question_count > 0 &&
                      !sources.some((s) => s.test_id === t.id),
                  )
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} · {t.direction_name} · {t.question_count} вопр.
                    </option>
                  ))}
              </select>
            </label>
            {sources.map((source) => {
              const test = catalog.find((t) => t.id === source.test_id);
              let availability = "отключён или недоступен в подразделении";
              if (test) {
                if (test.is_archived) availability = "тест в архиве";
                else if (mode === "thematic" && test.direction_id !== direction)
                  availability = "тест из другого направления";
                else availability = `доступно ${test.question_count} вопр.`;
              }
              return (
                <div key={source.test_id} className={styles.field}>
                  <label>
                    {test?.title ?? source.test_id} ·{" "}
                    {loading ? "Загрузка…" : availability}
                    <input
                      className={styles.input}
                      aria-label={`Сколько взять из ${test?.title ?? source.test_id}`}
                      required
                      type="number"
                      min={1}
                      max={test?.question_count}
                      value={source.count || ""}
                      onChange={(e) =>
                        setSources(
                          sources.map((s) =>
                            s === source
                              ? { ...s, count: Number(e.target.value) }
                              : s,
                          ),
                        )
                      }
                    />
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() =>
                      setSources(sources.filter((s) => s !== source))
                    }
                  >
                    Убрать
                  </Button>
                </div>
              );
            })}
            <strong>Всего вопросов: {total}</strong>
          </section>
          <section className={styles.formSection}>
            <h2 className={styles.formSectionTitle}>Условия прохождения</h2>
            <label className={styles.field}>
              Начало (МСК)
              <input
                className={styles.input}
                type="datetime-local"
                required={published || Boolean(end)}
                value={start}
                onChange={(e) => setStart(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              Окончание (МСК)
              <input
                className={styles.input}
                type="datetime-local"
                required={published || Boolean(start)}
                value={end}
                onChange={(e) => setEnd(e.target.value)}
              />
            </label>
            <label className={styles.field}>
              Время, мин
              <input
                className={styles.input}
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
                className={styles.input}
                type="number"
                min={0}
                max={100}
                step="any"
                value={passing}
                onChange={(e) => setPassing(e.target.value)}
              />
            </label>
            <label>
              <input
                type="checkbox"
                checked={visible}
                onChange={(e) => setVisible(e.target.checked)}
              />{" "}
              Показывать ответы после сдачи
            </label>
            <label>
              <input
                type="checkbox"
                checked={published}
                onChange={(e) => setPublished(e.target.checked)}
              />{" "}
              Опубликовать для учеников
            </label>
          </section>
          {error && (
            <p role="alert" className={styles.errorText}>
              {error}
            </p>
          )}
          <Button type="submit" disabled={busy || loading || !valid}>
            {busy ? "Сохранение…" : "Сохранить мультитест"}
          </Button>
        </form>
      </div>
    </div>
  );
}
