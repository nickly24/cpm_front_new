import { useId } from "react";
import { StudentSidebarIcon } from "@/components/student/navigation/student-sidebar-icon";
import { StudentNavIcon, type StudentNavIconKind } from "@/components/student/navigation/student-nav-icon";

const shared: Partial<Record<string, StudentNavIconKind>> = {
  assignments: "homework", tests: "tests", exams: "exams",
  attendance: "attendance", train: "train", schedule: "schedule", zaps: "zaps",
};

function symbol(section: string, violet: string, orange: string) {
  switch (section) {
    case "review-queue": return <>
      <rect x="6" y="10" width="28" height="23" rx="5" fill="#c6aefb"/>
      <rect x="10" y="4" width="20" height="23" rx="3" fill={orange}/>
      <path d="M15 10h10m-10 5h7" stroke="#fff3e4" strokeWidth="2.5"/>
      <path d="M3 22a2 2 0 0 1 2-2h8l3 5h8l3-5h8a2 2 0 0 1 2 2v9a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z" fill={violet}/>
      <path d="M16 30h8" stroke="#ede4ff" strokeWidth="2.5"/>
    </>;
    case "ai-studio": return <>
      <path d="M17 4Q19 19 33 21Q19 23 17 37Q15 23 1 21Q15 19 17 4Z" fill={violet}/>
      <path d="M31 1Q32 9 39 10Q32 11 31 19Q30 11 23 10Q30 9 31 1Z" fill={orange}/>
      <circle cx="32" cy="31" r="3.5" fill={orange}/>
    </>;
    case "users": return <>
      <circle cx="28.5" cy="14" r="6.2" fill={orange}/>
      <path d="M19 31c0-6 4-9 9-9s10 3 10 9a2 2 0 0 1-2 2H21Z" fill={orange}/>
      <circle cx="14.5" cy="12.5" r="7.5" fill={violet}/>
      <path d="M2 32c0-6 5-10 12.5-10S27 26 27 32a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3Z" fill={violet}/>
    </>;
    case "ratings": return <>
      <path d="M12 9H4q0 11 10 11m14-11h8q0 11-10 11" stroke={orange} strokeWidth="3.5"/>
      <rect x="17.5" y="21" width="5" height="12" rx="1" fill={violet}/>
      <rect x="10" y="31" width="20" height="5" rx="2.5" fill={violet}/>
      <path d="M9 7q0-2 2-2h18q2 0 2 2v8a11 11 0 0 1-22 0Z" fill={orange}/>
      <path d="m20 8 2 4.3 4.8.6-3.5 3.3.8 4.7-4.1-2.3-4.1 2.3.8-4.7-3.5-3.3 4.8-.6Z" fill="#fff3e4"/>
    </>;
    case "all": return <>
      <rect x="4" y="4" width="14" height="14" rx="4" fill={violet}/>
      <rect x="22" y="4" width="14" height="14" rx="4" fill={orange}/>
      <rect x="4" y="22" width="14" height="14" rx="4" fill={orange}/>
      <rect x="22" y="22" width="14" height="14" rx="4" fill={violet}/>
    </>;
    case "settings": return <>
      <path d="M5 12h30M5 28h30" stroke={violet} strokeWidth="4"/>
      <circle cx="13" cy="12" r="7" fill={orange}/>
      <circle cx="27" cy="28" r="7" fill={orange}/>
      <circle cx="13" cy="12" r="2.6" fill="#fff3e4"/>
      <circle cx="27" cy="28" r="2.6" fill="#fff3e4"/>
    </>;
    case "homework-archive": return <>
      <rect x="6" y="9" width="28" height="26" rx="4" fill={violet}/>
      <rect x="3" y="5" width="34" height="9" rx="3" fill={orange}/>
      <path d="M15 20h10" stroke="#ede4ff" strokeWidth="3.2"/>
    </>;
    case "test-results": return <>
      <rect x="5" y="21" width="8" height="14" rx="3" fill={violet}/>
      <rect x="16" y="5" width="8" height="30" rx="3" fill={orange}/>
      <rect x="27" y="13" width="8" height="22" rx="3" fill={violet}/>
    </>;
    case "organizations": return <>
      <rect x="20" y="14" width="16" height="22" rx="3" fill={orange}/>
      <path d="M28 20h2m-2 6h2" stroke="#fff3e4" strokeWidth="2.5"/>
      <rect x="5" y="4" width="20" height="32" rx="3" fill={violet}/>
      <path d="M11 11h1m6 0h1m-8 6h1m6 0h1m-8 6h1m6 0h1" stroke="#ede4ff" strokeWidth="3"/>
      <path d="M12 36v-5a3 3 0 0 1 6 0v5Z" fill="#fff3e4"/>
    </>;
    case "divisions": return <>
      <path d="M3 27 20 18l17 9-17 10Z" fill={violet}/>
      <path d="M3 20 20 11l17 9-17 10Z" fill={orange}/>
      <path d="M3 13 20 4l17 9-17 10Z" fill={violet}/>
    </>;
    case "directions": return <>
      <path d="M3 10q9-3 17 2 8-5 17-2v24q-9-3-17 2-8-5-17-2Z" fill={violet}/>
      <path d="M6 6q8-2 14 3 6-5 14-3v23q-8-2-14 3-6-5-14-3Z" fill="#ede4ff"/>
      <path d="M20 10v21" stroke="#c3abf4" strokeWidth="2"/>
      <path d="M25 6q2-1 6-1v15l-3-3-3 3Z" fill={orange}/>
    </>;
    case "access": return <>
      <path d="M20 3q7 5 15 6v9q0 12-15 20Q5 30 5 18V9q8-1 15-6Z" fill={violet}/>
      <circle cx="20" cy="19" r="10" fill={orange}/>
      <path d="m15 19 3.5 3.5L25 16" stroke="#fff" strokeWidth="2.8"/>
    </>;
    case "schools": return <>
      <rect x="3" y="15" width="34" height="20" rx="3" fill={orange}/>
      <path d="M7 21v2m0 4v2m26-8v2m0 4v2" stroke="#fff3e4" strokeWidth="2.5"/>
      <path d="M11 13 20 5l9 8v22H11Z" fill={violet}/>
      <path d="m9 14 11-10 11 10" stroke={orange} strokeWidth="3"/>
      <circle cx="20" cy="16" r="3.5" fill="#fff3e4"/>
      <path d="M16 35v-7a4 4 0 0 1 8 0v7Z" fill="#ede4ff"/>
    </>;
    case "monitoring": return <>
      <rect x="3" y="5" width="34" height="25" rx="5" fill={violet}/>
      <path d="M8 18h5l4-7 5 13 4-7h6" stroke="#ede4ff" strokeWidth="2.7"/>
      <path d="M20 30v5m-7 0h14" stroke={orange} strokeWidth="3.8"/>
    </>;
    case "upload": return <>
      <path d="M20 25V6m-8 8 8-8 8 8" stroke={orange} strokeWidth="4.8"/>
      <path d="M4 24a3 3 0 0 1 6 0v5h20v-5a3 3 0 0 1 6 0v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" fill={violet}/>
    </>;
    case "scan": return <>
      <path d="M5 13V9q0-4 4-4h4m14 0h4q4 0 4 4v4m0 14v4q0 4-4 4h-4m-14 0H9q-4 0-4-4v-4" stroke={violet} strokeWidth="3.8"/>
      <path d="M13 13v14m7-14v14m7-14v14" stroke="#baa1f3" strokeWidth="3.3"/>
      <path d="M4 20h32" stroke={orange} strokeWidth="4"/>
    </>;
    default: return <path d="M3 18 37 4 24 36l-6-12-15-6ZM18 24 30 12" fill={violet} stroke={orange} strokeWidth="2"/>;
  }
}

export function AdminNavIcon({ section, tile = false }: { section: string; tile?: boolean }) {
  const id = "admin-" + useId().replaceAll(":", "");
  const kind = shared[section];
  if (kind) return tile ? <StudentNavIcon kind={kind}/> : <StudentSidebarIcon kind={kind}/>;
  if (section === "dashboard") return <StudentSidebarIcon kind="menu"/>;
  return <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <linearGradient id={id+"v"} x1="0" y1="0" x2=".9" y2="1"><stop stopColor="#b098fa"/><stop offset="1" stopColor="#7655d9"/></linearGradient>
      <linearGradient id={id+"o"} x1="0" y1="0" x2=".8" y2="1"><stop stopColor="#ffd19c"/><stop offset="1" stopColor="#f18459"/></linearGradient>
    </defs>
    {tile ? <>
      <rect x="1" y="1" width="38" height="38" rx="11" fill={`url(#${id}v)`}/>
      <path d="M1 27c10-9 19 5 27-4q7-6 11-3v8q0 11-11 11H12Q1 39 1 27" fill="#ffc399" opacity=".28"/>
      <g transform="translate(7 7) scale(.65)">{symbol(section, "#fff", "#ffdaad")}</g>
    </> : symbol(section, `url(#${id}v)`, `url(#${id}o)`)}
  </svg>;
}
