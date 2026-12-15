"use client";

import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { AdminNavIcon } from "@/components/layout/admin-nav-icon";
import { useAuth } from "@/contexts/AuthContext";
import { BFF_DEV } from "@/lib/config";
import { rememberStudioOrigin } from "@/lib/navigation/studio-return";
import { getNavigation, getSectionHref } from "@/lib/navigation";
import { ADMIN_READY_SECTIONS, ADMIN_SECTION_DESCRIPTIONS } from "@/lib/navigation/admin-sections";
import { CoreDashboardSummary } from "./core-dashboard-summary";
import { DashboardPreviews } from "./dashboard-previews";
import styles from "./admin-dashboard.module.css";

const BFF_CONNECTED = new Set([
  "ai-studio", "users", "schools", "train", "assignments", "tests", "test-results", "exams", "ratings",
  "review-queue", "homework-archive", "monitoring", "schedule", "attendance", "scan", "zaps",
  "access", "upload", "organizations", "divisions", "directions",
]);
const SHORTCUTS = ["users", "assignments", "tests", "exams", "attendance", "train", "schedule", "zaps"];

function Welcome({ name }: { name: string }) {
  const now = new Date();
  const hour = now.getHours();
  const greeting = hour < 12 ? "Доброе утро" : hour < 18 ? "Добрый день" : "Добрый вечер";
  const date = now.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long" });
  return (
    <header className={styles.welcome}>
      <div className={styles.greeting}>
        <span className={styles.date}>{date}</span>
        <h1 className={name.length > 18 ? styles.longGreeting : undefined}>{greeting}, {name}!</h1>
      </div>
    </header>
  );
}

export function AdminDashboardSection() {
  const { user } = useAuth();
  if (!user) return null;
  const groups = getNavigation(user.role, user).groups.map(group => ({
    ...group,
    items: group.items.filter(item => item.id !== "dashboard" && (!BFF_DEV || BFF_CONNECTED.has(item.id))),
  })).filter(group => group.items.length > 0);
  const ready = new Map(groups.flatMap(group => group.items)
    .filter(item => ADMIN_READY_SECTIONS.has(item.id))
    .map(item => [item.id, item]));
  const shortcuts = SHORTCUTS.flatMap(id => {
    const item = ready.get(id);
    return item ? [item] : [];
  });
  const context = [user.id, user.role, user.organization_id, user.division_id, user.context_revision].join(":");

  return (
    <div className={styles.page}>
      <Welcome name={user.full_name?.trim() || "администратор"} />
      {shortcuts.length > 0 && (
        <nav className={styles.launcher} aria-label="Быстрый доступ">
          {shortcuts.map(item => (
            <Link key={item.id} href={getSectionHref(user.role, item.id)} className={styles.shortcut}>
              <span className={styles.tile}><AdminNavIcon section={item.id} tile /></span>
              <span>{item.label}</span>
            </Link>
          ))}
        </nav>
      )}
      {BFF_DEV && (
        <div key={context}>
          <CoreDashboardSummary />
          <DashboardPreviews user={user} queue={ready.has("review-queue")} schedule={ready.has("schedule")} />
        </div>
      )}
      <div className={styles.groups}>
        {groups.map(group => (
          <section key={group.title}>
            <h2>{group.title}</h2>
            {group.items.map(item => {
              const content = (
                <>
                  <span className={styles.sectionIcon}><AdminNavIcon section={item.id} /></span>
                  <div className={styles.details}>
                    <h3>{item.label}</h3>
                    <p>{ADMIN_SECTION_DESCRIPTIONS[item.id] ?? "Раздел в разработке"}</p>
                  </div>
                </>
              );
              return ready.has(item.id) ? (
                <Link key={item.id} href={getSectionHref(user.role, item.id)} className={styles.row}
                  {...(item.id === "ai-studio" && { onNavigate: rememberStudioOrigin })}>
                  {content}
                  <ChevronRight size={17} aria-hidden />
                </Link>
              ) : (
                <article key={item.id} className={styles.row}>
                  {content}
                  <span className={styles.badge}>Скоро</span>
                </article>
              );
            })}
          </section>
        ))}
      </div>
    </div>
  );
}
