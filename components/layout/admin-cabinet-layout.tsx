"use client";

import { rememberStudioOrigin } from "@/lib/navigation/studio-return";
import { useAuth } from "@/contexts/AuthContext";
import { useCabinetChrome } from "@/contexts/cabinet-chrome-context";
import { getNavigation, getSectionHref } from "@/lib/navigation";
import { filterSections, getSearchableSections } from "@/lib/navigation/search";
import type { UserRole } from "@/lib/auth/types";
import type { NavItem } from "@/lib/navigation/types";
import {
  Archive, CalendarCheck2, CalendarDays, ClipboardCheck, House, Inbox, Menu,
  PanelLeftClose, PanelLeftOpen, School, Search, ShieldCheck, X, Layers, Mail,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Header } from "./header";
import { AdminNavIcon } from "./admin-nav-icon";

const icons: Partial<Record<string, NavItem["icon"]>> = {
  dashboard: House, schedule: CalendarDays, attendance: CalendarCheck2,
  "review-queue": Inbox, "homework-archive": Archive, tests: ClipboardCheck,
  access: ShieldCheck, divisions: Layers, schools: School, zaps: Mail,
};
const sideGroups = [
  ["dashboard", "ai-studio", "users", "schedule", "attendance", "zaps"],
  ["assignments", "review-queue", "tests", "exams", "train", "ratings"],
];
const quickLinks = ["dashboard", "review-queue", "tests", "schedule"];
const collapseKey = "cpm-sidebar-collapsed";

function SideLink({ item, role, active }: { item: NavItem; role: UserRole; active: boolean }) {
  const Icon = icons[item.id] ?? item.icon;
  return <Link className="admin-nav-item" href={getSectionHref(role, item.id)} prefetch={false}
    {...(item.id === "ai-studio" && { onNavigate: rememberStudioOrigin })}
    aria-current={active ? "page" : undefined} aria-label={item.label} title={item.label}>
    <span className="admin-nav-symbol"><Icon size={22} strokeWidth={1.7} aria-hidden/>
      <span><AdminNavIcon section={item.id}/></span>
    </span>
    <span>{item.label}</span>
  </Link>;
}

function SectionPicker({ role, section, close, name, roleName }: {
  role: UserRole; section: string; close: () => void; name: string; roleName: string;
}) {
  const { user } = useAuth();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState("");
  const { groups, brand } = getNavigation(role, user);
  const matching = filterSections(getSearchableSections(role, user), query);
  useEffect(() => {
    const panel = dialog.current;
    panel?.showModal();
    return () => { panel?.close(); };
  }, []);
  return <dialog ref={dialog} className="admin-picker" aria-labelledby="admin-picker-title"
    onCancel={close} onClick={e => { if (e.target === e.currentTarget) close(); }}>
    <div className="admin-picker-body">
      <header><h2 id="admin-picker-title">Все разделы</h2>
        <button type="button" aria-label="Закрыть меню" onClick={close}><X size={21}/></button>
      </header>
      <div className="admin-picker-profile">
        <span className="admin-portrait" aria-hidden/>
        <div><strong>{name}</strong><small>{roleName} · {brand}</small></div>
      </div>
      <label className="admin-find"><Search size={19} aria-hidden/>
        <input type="search" placeholder="Поиск раздела…" aria-label="Поиск раздела" value={query} onChange={e=>setQuery(e.target.value)}/>
      </label>
      <nav aria-label="Все разделы кабинета">
        {groups.map(group => {
          const items = matching.filter(i => i.groupTitle === group.title);
          return !items.length ? null : <section key={group.title}><h3>{group.title}</h3>
            {items.map(item=><Link href={item.href} key={item.id} prefetch={false} onClick={close}
              {...(item.id === "ai-studio" && { onNavigate: rememberStudioOrigin })} aria-current={section === item.id ? "page" : undefined}>
              <AdminNavIcon section={item.id}/>{item.label}
            </Link>)}
          </section>;
        })}
        {!matching.length && <p role="status">Разделы не найдены</p>}
      </nav>
    </div>
  </dialog>;
}

export function AdminCabinetLayout({ role, children }: { role: UserRole; children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  const section = pathname.split("/")[3] || "dashboard";
  const { immersive: editorOpen } = useCabinetChrome();
  const immersive = editorOpen || (role === "admin" && section === "ai-studio");
  const [expanded, setExpanded] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem(collapseKey) === "1"; } catch { return false; }
  });
  const sidebar = useRef<HTMLElement>(null);
  const navigation = getNavigation(role, user);
  const items = navigation.groups.flatMap(g => g.items);
  const select = (ids: string[]) => ids.flatMap(id => items.filter(item => item.id === id));
  const primary = sideGroups.flat();
  const groups = [...sideGroups.map(select), items.filter(i => !primary.includes(i.id))];
  const dock = select(quickLinks);
  if (dock.length < 4) dock.push(...items.filter(i=>!quickLinks.includes(i.id)).slice(0,4-dock.length));
  const name = user?.full_name || "Пользователь";
  const roleName = user?.role_name || (role === "admin" ? "Администратор" : "Сотрудник");
  function toggle() {
    setCollapsed(!collapsed);
    try { localStorage.setItem(collapseKey, collapsed ? "0" : "1"); } catch { /* In-memory only. */ }
  }
  useEffect(() => {
    const active = sidebar.current?.querySelector<HTMLElement>('[aria-current="page"]');
    active?.scrollIntoView?.({block:"nearest"});
  }, [section, immersive]);
  return <div className="cabinet-layout admin-cabinet" data-admin-section={section}
    data-sidebar-collapsed={collapsed} data-immersive={immersive}>
    {!immersive && <>
      <aside className="admin-side cabinet-sidebar--desktop" aria-label="Навигация" ref={sidebar}>
        <div className="admin-identity">
          <span className="admin-portrait" aria-hidden/>
          <div title={name+" · "+roleName}><strong>{name}</strong><small>{roleName}</small></div>
          <button type="button" aria-expanded={!collapsed} aria-label={collapsed?"Развернуть меню":"Свернуть меню"}
            title={collapsed?"Развернуть меню":"Свернуть меню"} onClick={toggle}>
            {collapsed ? <PanelLeftOpen size={18}/> : <PanelLeftClose size={18}/>}
          </button>
        </div>
        <nav className="admin-nav" aria-label="Разделы кабинета">
          {groups.map(group=>group.length ? <div key={group[0].id}>
            {group.map(item=><SideLink key={item.id} item={item} role={role} active={section===item.id}/>)}
          </div> : null)}
        </nav>
        <div className="admin-brand"><Image src="/logo.svg" alt="CPM" width={32} height={32}/><span>{navigation.brand}</span></div>
      </aside>
      <nav className="admin-dock" aria-label="Быстрые переходы">
        {dock.map(item=>{
          const Icon=icons[item.id]??item.icon;
          return <Link key={item.id} href={getSectionHref(role,item.id)} aria-label={item.label}
            aria-current={section===item.id?"page":undefined}><Icon size={25} strokeWidth={1.7}/></Link>;
        })}
        <button type="button" data-selected={!dock.some(i=>i.id===section)} aria-label="Все разделы" onClick={()=>setExpanded(true)}><Menu size={25}/></button>
      </nav>
      {expanded && <SectionPicker name={name} roleName={roleName} key={pathname} role={role} section={section} close={()=>setExpanded(false)}/>}
    </>}
    <div className="cabinet-main">
      {!immersive && <Header role={role} onMenuOpen={()=>setExpanded(true)} />}
      <main className="cabinet-content">
        {children}
      </main>
    </div>
  </div>;
}
