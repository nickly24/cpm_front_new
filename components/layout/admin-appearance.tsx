"use client";

import { useTheme } from "@/contexts/ThemeContext";
import { Moon, Sun } from "lucide-react";

export function AdminAppearance() {
  const { theme, setTheme } = useTheme();
  return (
    <div className="admin-themes" role="group" aria-label="Оформление">
      <button type="button" title="Светлая тема" aria-label="Включить светлую тему"
        aria-pressed={theme === "light"} onClick={() => setTheme("light")}>
        <Sun size={18} aria-hidden />
      </button>
      <button type="button" title="Тёмная тема" aria-label="Включить тёмную тему"
        aria-pressed={theme === "dark"} onClick={() => setTheme("dark")}>
        <Moon size={18} aria-hidden />
      </button>
    </div>
  );
}
