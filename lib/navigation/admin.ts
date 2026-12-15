import {
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  ClipboardList,
  Copy,
  GraduationCap,
  LayoutDashboard,
  NotebookPen,
  Send,
  Trophy,
  Upload,
  Users,
  Activity, Sparkles,
} from "lucide-react";
import type { RoleNavigation } from "./types";

export const adminNavigation: RoleNavigation = {
  brand: "CPM Admin",
  groups: [
    {
      title: "Меню",
      items: [
        { id: "dashboard", label: "Главная", icon: LayoutDashboard },
        { id: "organizations", label: "Организация", icon: Building2 },
        { id: "divisions", label: "Подразделения", icon: Building2 },
        { id: "directions", label: "Направления", icon: BookOpen },
        { id: "ai-studio", label: "AI студия", icon: Sparkles },
        { id: "users", label: "Пользователи", icon: Users },
        { id: "access", label: "Доступ и роли", icon: Users },
        { id: "schools", label: "Школы", icon: Building2 },
        { id: "upload", label: "Загрузка", icon: Upload },
        { id: "schedule", label: "Расписание", icon: BookOpen },
        { id: "telegram-bot", label: "Telegram-бот", icon: Send },
      ],
    },
    {
      title: "Управление",
      items: [
        { id: "assignments", label: "Домашние задания", icon: NotebookPen },
        { id: "review-queue", label: "Очередь работ", icon: NotebookPen },
        { id: "homework-archive", label: "Архив работ", icon: NotebookPen },
        { id: "monitoring", label: "Мониторинг", icon: Activity },
        { id: "tests", label: "Тесты", icon: BarChart3 },
        { id: "test-results", label: "Результаты", icon: BarChart3 },
        { id: "exams", label: "Экзамены", icon: GraduationCap },
        { id: "attendance", label: "Посещаемость", icon: CalendarDays },
        { id: "scan", label: "Сканирование", icon: Camera },
        { id: "zaps", label: "Запросы на отгул", icon: ClipboardList },
        { id: "train", label: "Карточки", icon: Copy },
        { id: "ratings", label: "Рейтинг", icon: Trophy },
      ],
    },
  ],
};
