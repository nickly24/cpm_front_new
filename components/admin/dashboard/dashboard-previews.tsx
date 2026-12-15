"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { homeworkDate, submissionLabels } from "@/components/homework/staff-homework-utils";
import { canAccessSection } from "@/lib/auth/admin-access";
import type { User } from "@/lib/auth/types";
import { permitted, readAttendance, type AvailableCalendar, type Schedule } from "@/lib/bff/attendance";
import { homeworkFilesApi } from "@/lib/homework-files/api";
import type { HomeworkPage, ReviewQueueItem } from "@/lib/homework-files/types";
import { getSectionHref } from "@/lib/navigation";
import { addDaysISO, formatDayHeading, formatWeekdayShort, getFetchRange, parseDateISO, todayISO } from "@/lib/schedule/utils";
import styles from "./admin-dashboard.module.css";

interface PreviewProps {
  user: User;
  queue: boolean;
  schedule: boolean;
}

export function DashboardPreviews({ user, queue, schedule }: PreviewProps) {
  const division = user.division_id;
  const organization = user.organization_id;
  if (!division || !organization) return null;
  const showQueue = queue && canAccessSection(user, "review-queue");
  const showSchedule = schedule && canAccessSection(user, "schedule") && permitted(user, division, "schedule");
  if (!showQueue && !showSchedule) return null;

  return (
    <div className={styles.previews}>
      {showQueue && <QueuePreview href={getSectionHref(user.role, "review-queue")} />}
      {showSchedule && (
        <SchedulePreview href={getSectionHref(user.role, "schedule")} division={division} organization={organization} />
      )}
    </div>
  );
}

function QueuePreview({ href }: { href: string }) {
  const [page, setPage] = useState<HomeworkPage<ReviewQueueItem> | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      void homeworkFilesApi.queue({ limit: 5 }).then(result => {
        if (active) setPage(result);
      }).catch(() => {
        if (active) setFailed(true);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  return (
    <section>
      <div className={styles.heading}>
        <h2>Очередь работ {page?.total != null && <span className={styles.badge}>{page.total}</span>}</h2>
        <Link className={styles.action} href={href}>Все работы <ArrowRight size={16} aria-hidden /></Link>
      </div>
      {failed ? <p className={styles.notice}>Не удалось загрузить очередь.</p> :
        !page ? <p className={styles.notice}>Загрузка работ…</p> :
        !page.items.length && <p className={styles.notice}>В очереди пока нет работ.</p>}
      {page?.items.slice(0, 5).map(work => (
        <div key={work.id} className={styles.row}>
          <span className={styles.initials} aria-hidden>
            {work.student_name.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toUpperCase()}
          </span>
          <div className={styles.details}>
            <h3>{work.student_name}</h3>
            <p>{work.homework_name}</p>
          </div>
          <span className={styles.state} title={homeworkDate(work.submitted_at_utc)}>
            {submissionLabels[work.state]}
          </span>
        </div>
      ))}
    </section>
  );
}

type Agenda = { events: Schedule["events"] } | { message: string };

function SchedulePreview({ href, division, organization }: { href: string; division: number; organization: number }) {
  const [date, setDate] = useState(todayISO);
  const { dateFrom, dateTo } = getFetchRange(date, "week");
  const [agenda, setAgenda] = useState<{ week: string; data: Agenda } | null>(null);
  const current = agenda?.week === dateFrom ? agenda.data : null;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function load(): Promise<Agenda> {
      const calendars = await readAttendance<AvailableCalendar[]>("/calendars", signal);
      if (!calendars.value.some(calendar => calendar.division_id === division)) {
        return { message: "В этом подразделении нет доступного календаря." };
      }
      if (signal.aborted) throw new Error();
      const path = `/schedule?division_ids=${division}&date_from=${dateFrom}&date_to=${dateTo}`;
      const { value } = await readAttendance<Schedule>(path, signal);
      if (value.organization_id !== organization) return { message: "Календарь недоступен." };
      return {
        events: value.events.filter(event => event.division_id === division && event.organization_id === organization),
      };
    }
    void load().then(data => {
      if (!signal.aborted) setAgenda({ week: dateFrom, data });
    }).catch(() => {
      if (!signal.aborted) setAgenda({ week: dateFrom, data: { message: "Не удалось загрузить расписание." } });
    });
    return () => controller.abort();
  }, [dateFrom, dateTo, division, organization]);

  const events = current && "events" in current
    ? current.events.filter(event => event.date === date).sort((a, b) => a.start_time.localeCompare(b.start_time))
    : [];
  return (
    <section>
      <div className={styles.heading}>
        <h2>Расписание</h2>
        <Link href={href} className={styles.action}>Открыть <ArrowRight size={16} aria-hidden /></Link>
      </div>
      <div className={styles.week} role="group" aria-label="Выбор дня">
        <button aria-label="Предыдущая неделя" type="button" onClick={() => setDate(addDaysISO(date, -7))}>
          <ChevronLeft size={17} aria-hidden />
        </button>
        {Array.from({ length: 7 }, (_, i) => {
          const day = addDaysISO(dateFrom, i);
          const label = formatDayHeading(day);
          return (
            <button key={day} type="button" aria-label={label} title={label} aria-pressed={day === date} onClick={() => setDate(day)}>
              <span>{formatWeekdayShort(day)}</span>
              <strong>{parseDateISO(day).getDate()}</strong>
            </button>
          );
        })}
        <button aria-label="Следующая неделя" type="button" onClick={() => setDate(addDaysISO(date, 7))}>
          <ChevronRight size={17} aria-hidden />
        </button>
      </div>
      {!current ? <p className={styles.notice}>Загрузка расписания…</p> :
        "message" in current ? <p className={styles.notice}>{current.message}</p> :
        !events.length && <p className={styles.notice}>На этот день нет занятий.</p>}
      {events.slice(0, 4).map(event => (
        <div key={event.id} className={styles.row}>
          <div className={styles.time} title={event.timezone}>
            <strong>{event.start_time.slice(0, 5)}</strong>
            <span>{event.end_time.slice(0, 5)}</span>
          </div>
          <span className={styles.stripe} style={{ backgroundColor: event.color }} />
          <div className={styles.details}>
            <h3>{event.lesson_name}</h3>
            <p>{[event.teacher_name, event.is_in_person ? event.classroom : "Дистанционно"].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
      ))}
      {events.length > 4 && <Link href={href} className={styles.action}>Все занятия ({events.length})</Link>}
    </section>
  );
}
