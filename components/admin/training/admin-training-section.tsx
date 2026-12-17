"use client";
import { CornerDownRight } from "lucide-react";
import { Art } from "@/components/training/decks/covers";
import { wallFor } from "@/components/training/decks/walls";
import { FolderIcon } from "@/components/test-folders/catalog";

import { EditOnly } from "@/components/admin/admin-section-access";
import { BFF_DEV } from "@/lib/config";
import { useContextGuard } from "@/lib/bff/use-context-guard";
import { cardsUncertain } from "@/lib/bff/cards";
import { CardsCommandRecovery } from "@/components/training/cards-command-recovery";

import { AdminCardsToDraftModal } from "@/components/admin/training/admin-cards-to-draft-modal";
import styles from "@/components/admin/training/admin-training.module.css";
import { Button } from "@/components/ui/button";
import { DismissibleOverlay } from "@/components/ui/dismissible-overlay";
import { LoadingState } from "@/components/ui/loading-state";
import { cn } from "@/lib/cn";
import {
  createTrainingCard,
  createTrainingTheme,
  deleteTrainingCard,
  deleteTrainingTheme,
  fetchAdminCardsByTheme,
  fetchAdminTrainingCatalog,
  updateTrainingCard,
  updateTrainingTheme,
} from "@/lib/training/admin-training-api";
import type {
  AdminTrainingCardRow,
  AdminTrainingDirectionRow,
  AdminTrainingSectionRow,
} from "@/lib/training/admin-training-types";
import {
  adminSectionKey,
  normalizeAdminSection,
} from "@/lib/training/admin-training-types";
import {
  ChevronRight,
  ClipboardList,
  ExternalLink,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wand2,
} from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { adminHref, canAccessSection } from "@/lib/auth/admin-access";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

type AdminView = "directions" | "sections" | "cards";

type ModalKind =
  "section-create" | "section-edit" | "card-create" | "card-edit";

interface ModalState {
  kind: ModalKind;
  direction?: AdminTrainingDirectionRow;
  section?: AdminTrainingSectionRow;
  card?: AdminTrainingCardRow;
}

function confirmDelete(message: string): boolean {
  return window.confirm(message);
}

function AdminSearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}) {
  return (
    <label className={styles.searchField}>
      <Search size={17} aria-hidden />
      <input
        type="search"
        className={styles.searchInput}
        aria-label={placeholder.replace("…", "")}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}

function FormModal({
  state,
  directions,
  onClose,
  onSaved,
}: {
  state: ModalState;
  directions: AdminTrainingDirectionRow[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(state.section?.name ?? "");
  const [directionId, setDirectionId] = useState(
    String(
      state.section?.direction_id ??
        state.direction?.id ??
        directions[0]?.id ??
        "",
    ),
  );
  const [question, setQuestion] = useState(state.card?.question ?? "");
  const [answer, setAnswer] = useState(state.card?.answer ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [conflict, setConflict] = useState(false);
  useContextGuard(BFF_DEV);
  const close = () => {
    if (!submitting && !uncertain) onClose();
  };

  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "";
    };
  }, []);

  const title =
    state.kind === "section-create"
      ? "Новый раздел"
      : state.kind === "section-edit"
        ? "Редактировать раздел"
        : state.kind === "card-create"
          ? "Новая карточка"
          : "Редактировать карточку";

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setConflict(false);
    try {
      let res;
      switch (state.kind) {
        case "section-create":
          if (!name.trim()) throw new Error("Укажите название");
          if (!directionId) throw new Error("Выберите направление");
          res = await createTrainingTheme({
            name: name.trim(),
            direction_id: Number(directionId),
          });
          break;
        case "section-edit":
          if (!state.section?.id) {
            throw new Error("Раздел не найден");
          }
          if (!name.trim()) throw new Error("Укажите название");
          if (!directionId) throw new Error("Выберите направление");
          res = await updateTrainingTheme(state.section.id, {
            name: name.trim(),
            direction_id: Number(directionId),
            ...(BFF_DEV ? { expected_revision: state.section.revision } : {}),
          });
          break;
        case "card-create":
          if (!state.section?.id) {
            throw new Error("Раздел не найден");
          }
          if (!question.trim() || !answer.trim()) {
            throw new Error("Заполните вопрос и ответ");
          }
          res = await createTrainingCard({
            theme_id: state.section.id,
            question: question.trim(),
            answer: answer.trim(),
          });
          break;
        case "card-edit":
          if (!state.card) return;
          if (!question.trim() || !answer.trim()) {
            throw new Error("Заполните вопрос и ответ");
          }
          res = await updateTrainingCard(state.card.id, {
            question: question.trim(),
            answer: answer.trim(),
            ...(BFF_DEV
              ? {
                  theme_id: state.card.theme_id,
                  expected_revision: state.card.revision,
                  sort_order: state.card.sort_order,
                }
              : {}),
          });
          break;
      }
      if (!res?.success) {
        throw new Error(res?.error ?? "Ошибка сохранения");
      }
      onSaved();
    } catch (err) {
      setUncertain(cardsUncertain(err));
      setConflict(
        BFF_DEV &&
          typeof err === "object" &&
          err !== null &&
          "status" in err &&
          err.status === 409,
      );
      setError(err instanceof Error ? err.message : "Ошибка");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <DismissibleOverlay className={styles.overlay} onDismiss={close}>
      <div
        className={styles.modal}
        onClick={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
      >
        <h2 className={styles.modalTitle}>{title}</h2>
        {(state.kind === "section-create" || state.kind === "section-edit") && (
          <p className={styles.modalHint}>
            Раздел — набор карточек внутри направления (предмета).
          </p>
        )}

        <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
          {(state.kind === "section-create" ||
            state.kind === "section-edit") && (
            <>
              <label className={styles.field}>
                <span className={styles.label}>Название раздела</span>
                <input
                  className={styles.input}
                  value={name}
                  disabled={submitting || uncertain}
                  maxLength={200}
                  onChange={(e) => setName(e.target.value)}
                  autoFocus
                />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Направление</span>
                <select
                  className={styles.input}
                  value={directionId}
                  disabled={submitting || uncertain}
                  onChange={(e) => setDirectionId(e.target.value)}
                >
                  {directions.map((direction) => (
                    <option key={direction.id} value={direction.id}>
                      {direction.name}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}

          {(state.kind === "card-create" || state.kind === "card-edit") && (
            <>
              <label className={styles.field}>
                <span className={styles.label}>Вопрос</span>
                <textarea
                  className={styles.textarea}
                  value={question}
                  disabled={submitting || uncertain}
                  maxLength={4000}
                  onChange={(e) => setQuestion(e.target.value)}
                  autoFocus
                />
              </label>
              <label className={styles.field}>
                <span className={styles.label}>Ответ</span>
                <textarea
                  className={styles.textarea}
                  value={answer}
                  disabled={submitting || uncertain}
                  maxLength={16000}
                  onChange={(e) => setAnswer(e.target.value)}
                />
              </label>
            </>
          )}

          {error ? <p className={styles.formError}>{error}</p> : null}
          {conflict && (
            <Button type="button" variant="ghost" onClick={onSaved}>
              Обновить данные
            </Button>
          )}

          <div className={styles.formActions}>
            <Button
              type="button"
              variant="ghost"
              onClick={close}
              disabled={submitting || uncertain}
            >
              Отмена
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting
                ? "Сохранение…"
                : uncertain
                  ? "Повторить сохранение"
                  : "Сохранить"}
            </Button>
          </div>
        </form>
      </div>
    </DismissibleOverlay>
  );
}

interface Publication {
  id: number;
  name: string;
  division_id: number;
  direction_id: number;
  wall: string;
  author?: string;
  stats: { total: number };
}
function stackCount(n: number) {
  const suffix =
    n % 100 >= 11 && n % 100 <= 14
      ? "стопок"
      : n % 10 === 1
        ? "стопка"
        : [2, 3, 4].includes(n % 10)
          ? "стопки"
          : "стопок";
  return n + " " + suffix;
}
export function AdminTrainingSection({
  publications = [],
  onPublication,
  divisionName,
}: {
  publications?: Publication[];
  onPublication?: (item: Publication) => void;
  divisionName?: (id: number) => string;
} = {}) {
  const router = useRouter();
  const { user } = useAuth();
  const [view, setView] = useState<AdminView>("directions");
  const [directions, setDirections] = useState<AdminTrainingDirectionRow[]>([]);
  const [selectedDirection, setSelectedDirection] =
    useState<AdminTrainingDirectionRow | null>(null);
  const [selectedSection, setSelectedSection] =
    useState<AdminTrainingSectionRow | null>(null);
  const [cards, setCards] = useState<AdminTrainingCardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [cardsLoading, setCardsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState<ModalState | null>(null);
  const [transformModalOpen, setTransformModalOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const cardsRequestGeneration = useRef(0);
  useContextGuard(BFF_DEV && actionBusy);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchAdminTrainingCatalog();
      const normalized = data.map((direction) => ({
        ...direction,
        sections: (direction.sections ?? []).map(normalizeAdminSection),
        topics: (direction.topics ?? direction.sections ?? []).map(
          normalizeAdminSection,
        ),
      }));
      setDirections(normalized);
      setSelectedDirection((prev) => {
        if (!prev) return prev;
        return normalized.find((d) => d.id === prev.id) ?? null;
      });
      setSelectedSection((prev) => {
        if (!prev) return prev;
        const prevKey = adminSectionKey(prev);
        for (const direction of normalized) {
          const section = direction.sections.find(
            (item) => adminSectionKey(item) === prevKey,
          );
          if (section) return section;
        }
        return null;
      });
    } catch (err) {
      setDirections([]);
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadCards = useCallback(async (sectionId: number) => {
    const generation = ++cardsRequestGeneration.current;
    setCardsLoading(true);
    setError(null);
    try {
      const result = await fetchAdminCardsByTheme(sectionId);
      if (generation !== cardsRequestGeneration.current) return;
      setCards(result);
    } catch (err) {
      if (generation !== cardsRequestGeneration.current) return;
      setCards([]);
      setError(err instanceof Error ? err.message : "Ошибка загрузки карточек");
    } finally {
      if (generation === cardsRequestGeneration.current) setCardsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadCatalog, 0);
    return () => window.clearTimeout(timer);
  }, [loadCatalog, reloadKey]);

  useEffect(() => {
    if (
      view === "cards" &&
      selectedSection?.kind === "manual" &&
      selectedSection.id
    ) {
      const id = selectedSection.id;
      const timer = window.setTimeout(() => void loadCards(id), 0);
      return () => window.clearTimeout(timer);
    }
  }, [view, selectedSection, loadCards, reloadKey]);

  const refresh = () => setReloadKey((v) => v + 1);

  const filteredSections = useMemo(() => {
    if (!selectedDirection) return [];
    const query = searchTerm.trim().toLowerCase();
    if (!query) return selectedDirection.sections;
    return selectedDirection.sections.filter((section) =>
      section.name.toLowerCase().includes(query),
    );
  }, [searchTerm, selectedDirection]);

  const filteredCards = useMemo(() => {
    const query = searchTerm.trim().toLowerCase();
    if (!query) return cards;
    return cards.filter(
      (card) =>
        card.question.toLowerCase().includes(query) ||
        card.answer.toLowerCase().includes(query),
    );
  }, [cards, searchTerm]);

  const handleDeleteSection = async (section: AdminTrainingSectionRow) => {
    if (section.kind !== "manual" || !section.id) return;
    const hint =
      section.cards_count > 0
        ? `Удалить раздел «${section.name}» и ${quantity(section.cards_count)}?`
        : `Удалить раздел «${section.name}»?`;
    if (!confirmDelete(hint)) return;
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await deleteTrainingTheme(section.id, section.revision);
      if (!res.success) throw new Error(res.error);
      if (
        selectedSection &&
        adminSectionKey(selectedSection) === adminSectionKey(section)
      ) {
        setSelectedSection(null);
        setSearchTerm("");
        setView("sections");
      }
      refresh();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteCard = async (card: AdminTrainingCardRow) => {
    if (
      !confirmDelete(
        `Удалить карточку «${
          card.question.length > 60
            ? `${card.question.slice(0, 60)}…`
            : card.question
        }»?`,
      )
    ) {
      return;
    }
    if (actionBusy) return;
    setActionBusy(true);
    try {
      const res = await deleteTrainingCard(
        card.id,
        card.theme_id,
        card.revision,
      );
      if (!res.success) throw new Error(res.error);
      refresh();
      if (selectedSection?.id) void loadCards(selectedSection.id);
    } catch (err) {
      window.alert(err instanceof Error ? err.message : "Ошибка удаления");
    } finally {
      setActionBusy(false);
    }
  };

  const openCreate = () => {
    if (view === "sections" && selectedDirection) {
      setModal({ kind: "section-create", direction: selectedDirection });
      return;
    }
    if (view === "cards" && selectedSection) {
      setModal({ kind: "card-create", section: selectedSection });
    }
  };

  const openTestSection = (
    direction: AdminTrainingDirectionRow,
    section: AdminTrainingSectionRow,
  ) => {
    if (!section.test_id) return;
    const params = new URLSearchParams({
      direction: direction.name,
      test: section.test_id,
    });
    if (canAccessSection(user, "tests"))
      router.push(`${adminHref(user, "tests")}?${params.toString()}`);
    else
      window.alert(
        "Черновик создан. Для его просмотра нужно право просмотра раздела «Тесты».",
      );
  };

  const openSection = (
    direction: AdminTrainingDirectionRow,
    section: AdminTrainingSectionRow,
  ) => {
    if (section.kind === "exam") {
      if (canAccessSection(user, "exams"))
        router.push(
          `${adminHref(user, "exams")}?examId=${section.exam_id ?? section.id}&tab=questions`,
        );
      else
        window.alert(
          "Для просмотра банка требуется право просмотра раздела «Экзамены».",
        );
      return;
    }
    if (section.kind === "test") {
      openTestSection(direction, section);
      return;
    }
    setSelectedSection(section);
    setSearchTerm("");
    setView("cards");
  };

  const published = publications.filter(
    (d) => d.direction_id === selectedDirection?.id,
  );
  const visible = published.filter((d) =>
    (d.name + " " + (d.author ?? ""))
      .toLowerCase()
      .includes(searchTerm.trim().toLowerCase()),
  );
  const breadcrumb =
    view !== "directions" ? (
      <nav className={styles.breadcrumb} aria-label="Навигация">
        <button
          type="button"
          className={styles.breadcrumbLink}
          onClick={() => {
            setSearchTerm("");
            setView("directions");
            setSelectedDirection(null);
            setSelectedSection(null);
          }}
        >
          Направления
        </button>
        {selectedDirection ? (
          <>
            <span className={styles.breadcrumbSep}>/</span>
            {view === "sections" ? (
              <span className={styles.breadcrumbCurrent}>
                {selectedDirection.name}
              </span>
            ) : (
              <button
                type="button"
                className={styles.breadcrumbLink}
                onClick={() => {
                  setSearchTerm("");
                  setView("sections");
                  setSelectedSection(null);
                }}
              >
                {selectedDirection.name}
              </button>
            )}
          </>
        ) : null}
        {view === "cards" && selectedSection ? (
          <>
            <span className={styles.breadcrumbSep}>/</span>
            <span className={styles.breadcrumbCurrent}>
              {selectedSection.name}
            </span>
          </>
        ) : null}
      </nav>
    ) : null;

  return (
    <div className={styles.page}>
      <CardsCommandRecovery
        onRecovered={(result) => {
          setModal(null);
          setTransformModalOpen(false);
          refresh();
          if (
            typeof result === "object" &&
            result &&
            "draft_id" in result &&
            canAccessSection(user, "tests")
          )
            router.push(adminHref(user, "tests"));
        }}
      />
      {view !== "directions" && (
        <header className="manageTop">
          <div>{breadcrumb}</div>
          <EditOnly>
            <Button
              type="button"
              className="adminPlus"
              onClick={openCreate}
              aria-label={
                view === "sections" ? "Новый раздел" : "Новая карточка"
              }
              title={view === "sections" ? "Новый раздел" : "Новая карточка"}
            >
              <Plus size={22} aria-hidden />
            </Button>
          </EditOnly>
        </header>
      )}

      {error ? <p className={styles.alert}>{error}</p> : null}

      {loading ? (
        <LoadingState label="Загрузка…" variant="panel" />
      ) : view === "directions" ? (
        directions.length === 0 ? (
          <div className={styles.empty}>
            <h2 className={styles.emptyTitle}>Направлений нет</h2>
            <p className={styles.emptyText}>
              Добавьте направления в справочнике тестов — они появятся здесь
              автоматически.
            </p>
          </div>
        ) : (
          <div className="neo adminFolders">
            <h2>Направления</h2>
            <div className="folderGrid">
              {directions.map((direction, i) => (
                <button
                  key={direction.id}
                  className="folder"
                  onClick={() => {
                    setSelectedDirection(direction);
                    setSearchTerm("");
                    setView("sections");
                  }}
                >
                  <FolderIcon color={i % 5} />
                  <span>
                    <b>{direction.name}</b>
                    <small>
                      {stackCount(
                        direction.topics_count +
                          publications.filter(
                            (p) => p.direction_id === direction.id,
                          ).length,
                      )}
                    </small>
                  </span>
                  <ChevronRight />
                </button>
              ))}
            </div>
          </div>
        )
      ) : view === "sections" && selectedDirection ? (
        <>
          <div className="manageSearch">
            <AdminSearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Поиск раздела…"
            />
          </div>

          {filteredSections.length + visible.length === 0 ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>
                {selectedDirection.sections.length + published.length === 0
                  ? "Разделов пока нет"
                  : "Ничего не найдено"}
              </h2>
              <p className={styles.emptyText}>
                {selectedDirection.sections.length + published.length === 0
                  ? `В направлении «${selectedDirection.name}» пока нет стопок. Здесь появятся учебные карточки и одобренные работы учеников.`
                  : "Попробуйте изменить строку поиска."}
              </p>
            </div>
          ) : (
            <>
              <p className={styles.listMeta}>
                {filteredSections.length + visible.length} из{" "}
                {stackCount(
                  selectedDirection.sections.length + published.length,
                )}
              </p>
              <div className="neo adminTiles tiles">
                {visible.map((d) => (
                  <div className="tile" key={"publication-" + d.id}>
                    <button
                      type="button"
                      className="tileMain"
                      onClick={() => onPublication?.(d)}
                    >
                      <Art d={d} />
                      <div className="tBody">
                        <small className="tag student">
                          <Layers />
                          {d.author
                            ? "Автор стопки · " + d.author
                            : "От учеников"}
                        </small>
                        <h3>{d.name}</h3>
                        <p className="tiny">
                          {quantity(d.stats.total)} ·{" "}
                          {divisionName?.(d.division_id)}
                        </p>
                      </div>
                      <ChevronRight />
                    </button>
                  </div>
                ))}
                {filteredSections.map((section) => {
                  const isTestSection = section.kind === "test";
                  const isExamSection = section.kind === "exam";

                  return (
                    <div key={adminSectionKey(section)} className="tile">
                      <button
                        type="button"
                        className="tileMain"
                        onClick={() => {
                          if (!selectedDirection) return;
                          openSection(selectedDirection, section);
                        }}
                      >
                        <Art
                          d={{
                            wall: wallFor(
                              user?.organization_id,
                              section.kind,
                              section.test_id ?? section.exam_id ?? section.id,
                            ),
                          }}
                        />
                        <div className="tBody">
                          <small className={"tag " + section.kind}>
                            {isTestSection ? <ClipboardList /> : <Layers />}
                            {isExamSection
                              ? "Из экзамена"
                              : isTestSection
                                ? "Из теста"
                                : "Учебные"}
                          </small>
                          <h3>{section.name}</h3>
                          <p className="tiny">
                            {quantity(section.cards_count)}
                            {isExamSection
                              ? ` · ${section.training_enabled ? "подготовка открыта" : "подготовка скрыта"}`
                              : ""}
                            {isTestSection && section.visible === false
                              ? " · ответы скрыты у студентов"
                              : ""}
                          </p>
                        </div>
                      </button>
                      <div className="tileActions">
                        {isTestSection || isExamSection ? (
                          <button
                            type="button"
                            className={styles.iconBtn}
                            aria-label={
                              isExamSection ? "Открыть экзамен" : "Открыть тест"
                            }
                            onClick={() => {
                              if (!selectedDirection) return;
                              openSection(selectedDirection, section);
                            }}
                          >
                            <ExternalLink size={16} />
                          </button>
                        ) : (
                          <>
                            <EditOnly>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                aria-label="Редактировать"
                                onClick={() =>
                                  setModal({ kind: "section-edit", section })
                                }
                              >
                                <Pencil size={16} />
                              </button>
                            </EditOnly>
                            <EditOnly>
                              <button
                                type="button"
                                className={cn(
                                  styles.iconBtn,
                                  styles.iconBtnDanger,
                                )}
                                aria-label="Удалить"
                                onClick={() =>
                                  void handleDeleteSection(section)
                                }
                              >
                                <Trash2 size={16} />
                              </button>
                            </EditOnly>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </>
      ) : view === "cards" &&
        selectedSection &&
        selectedSection.kind === "manual" ? (
        <>
          <div className={cn(styles.catalogHeader, styles.catalogHeaderEnd)}>
            <EditOnly>
              <Button
                type="button"
                variant="secondary"
                disabled={
                  cards.length === 0 ||
                  (BFF_DEV && !canAccessSection(user, "tests", "edit"))
                }
                onClick={() => setTransformModalOpen(true)}
              >
                <Wand2 size={16} aria-hidden />
                Трансформировать в тест
              </Button>
            </EditOnly>
            <AdminSearchField
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Поиск по вопросу или ответу…"
            />
          </div>

          {cardsLoading ? (
            <LoadingState label="Загрузка карточек…" variant="inline" />
          ) : cards.length === 0 ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>Карточек пока нет</h2>
              <p className={styles.emptyText}>
                В разделе «{selectedSection.name}» ещё нет карточек. Добавьте
                первую.
              </p>
            </div>
          ) : filteredCards.length === 0 ? (
            <div className={styles.empty}>
              <h2 className={styles.emptyTitle}>Ничего не найдено</h2>
              <p className={styles.emptyText}>
                Попробуйте изменить строку поиска.
              </p>
            </div>
          ) : (
            <>
              <p className={styles.listMeta}>
                {filteredCards.length} из {quantity(cards.length)}
              </p>
              <div className="adminPairs">
                {filteredCards.map((card) => (
                  <div key={card.id} className="adminPair">
                    <div className="adminPairBody">
                      <p className={styles.cardQuestion}>{card.question}</p>
                      <p className={styles.cardAnswer}>
                        <CornerDownRight size={16} />
                        {card.answer}
                      </p>
                    </div>
                    <div className={styles.rowActions}>
                      <EditOnly>
                        <button
                          type="button"
                          className={styles.iconBtn}
                          aria-label="Редактировать"
                          onClick={() => setModal({ kind: "card-edit", card })}
                        >
                          <Pencil size={16} />
                        </button>
                      </EditOnly>
                      <EditOnly>
                        <button
                          type="button"
                          className={cn(styles.iconBtn, styles.iconBtnDanger)}
                          aria-label="Удалить"
                          onClick={() => void handleDeleteCard(card)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </EditOnly>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      ) : null}

      {modal ? (
        <FormModal
          state={modal}
          directions={directions}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null);
            refresh();
            if (view === "cards" && selectedSection?.id) {
              void loadCards(selectedSection.id);
            }
          }}
        />
      ) : null}

      {transformModalOpen && selectedSection?.kind === "manual" ? (
        <AdminCardsToDraftModal
          section={selectedSection}
          cards={cards}
          onClose={() => setTransformModalOpen(false)}
        />
      ) : null}
    </div>
  );
}

function quantity(n: number) {
  return (
    n +
    " " +
    (n % 100 >= 11 && n % 100 <= 14
      ? "карточек"
      : n % 10 === 1
        ? "карточка"
        : [2, 3, 4].includes(n % 10)
          ? "карточки"
          : "карточек")
  );
}
