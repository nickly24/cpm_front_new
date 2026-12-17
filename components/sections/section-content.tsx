"use client";

import { BFF_DEV, BFF_EXTERNAL_TESTS_DEV } from "@/lib/config";
import {AttendanceWorkspace} from "@/components/attendance/workspace";
import { AIStudio } from "@/components/admin/ai-studio/studio";
import { AdminSectionAccess } from "@/components/admin/admin-section-access";
import { AdminAccessSection } from "@/components/admin/access/admin-access-section";
import { CoreOrganizationWorkspace } from "@/components/admin/organization/core-organization-workspace";
import { isAdminCabinet } from "@/lib/auth/admin-access";

import { AdminAttendanceSection } from "@/components/admin/attendance/admin-attendance-section";
import { AdminScanSection } from "@/components/admin/scan/admin-scan-section";
import { AdminZapsSection } from "@/components/admin/zaps/admin-zaps-section";
import dynamic from "next/dynamic";
const DeckWorkspace = dynamic(() => import("@/components/training/decks/workspace"));
import { AdminTrainingSection } from "@/components/admin/training/admin-training-section";
import { AdminDashboardSection } from "@/components/admin/dashboard/admin-dashboard-section";
import { AdminHomeworkSection } from "@/components/admin/homework/admin-homework-section";
import { ExamSection } from "@/components/exams-v2/section";
import { AdminRatingsSection } from "@/components/admin/ratings/admin-ratings-section";
import { AdminTestResultsSection } from "@/components/admin/test-results/admin-test-results-section";
import { AdminScheduleSection } from "@/components/admin/schedule/admin-schedule-section";
import { AdminSchoolsSection } from "@/components/admin/schools/admin-schools-section";
import { AdminTestsSection } from "@/components/admin/tests/admin-tests-section";
import { AdminTelegramBotSection } from "@/components/admin/telegram-bot/admin-telegram-bot-section";
import { AdminUploadSection } from "@/components/admin/upload/admin-upload-section";
import { AdminUsersSection } from "@/components/admin/users/admin-users-section";
import { StudentAttendanceSection } from "@/components/student/attendance/student-attendance-section";
import { StudentZapsSection } from "@/components/student/zaps/student-zaps-section";
import { StudentTrainingSection } from "@/components/student/training/student-training-section";
import { StudentHomeworkSection } from "@/components/student/homework/student-homework-section";
import { StudentIosInstallSection } from "@/components/student/navigation/student-ios-install-section";
import { StudentMenuSection } from "@/components/student/navigation/student-menu-section";
import { StudentSettingsSection } from "@/components/student/navigation/student-settings-section";
import { StudentPerformanceSection } from "@/components/student/performance/student-performance-section";
import { StudentScheduleSection } from "@/components/student/schedule/student-schedule-section";
import { StudentTestsSection } from "@/components/student/tests/student-tests-section";
import { ProctorHomeworkSection } from "@/components/proctor/proctor-homework-section";
import { ReviewQueueSection } from "@/components/homework/review-queue-section";
import { HomeworkMonitoringSection } from "@/components/admin/homework/homework-monitoring-section";
import { HomeworkArchiveSection } from "@/components/admin/homework/homework-archive-section";
import { ProctorStudentsSection } from "@/components/proctor/proctor-students-section";
import { SupervisorDashboardSection } from "@/components/supervisor/supervisor-dashboard-section";
import { SupervisorAttendanceSection } from "@/components/supervisor/reports/supervisor-attendance-section";
import { SupervisorExamsSection } from "@/components/supervisor/reports/supervisor-exams-section";
import { SupervisorHomeworkSection } from "@/components/supervisor/reports/supervisor-homework-section";
import { SupervisorRatingsSection } from "@/components/supervisor/reports/supervisor-ratings-section";
import { SupervisorTestsSection } from "@/components/supervisor/reports/supervisor-tests-section";
import { EmptySection } from "@/components/sections/empty-section";
import type { UserRole } from "@/lib/auth/types";
import { getSectionLabel } from "@/lib/navigation";

interface SectionContentProps {
  role: UserRole;
  section: string;
  trainPathSegments?: string[];
}

export function SectionContent(props: SectionContentProps) {
  if(BFF_DEV && ["schedule","attendance","scan","zaps"].includes(props.section)
    && !(props.role === "supervisor" && props.section === "attendance"))return <AttendanceWorkspace section={props.section}/>;
  if (props.role === "admin" && props.section === "ai-studio") {
    return <AdminSectionAccess section="ai-studio"><AIStudio /></AdminSectionAccess>;
  }
  const connected = ["homework", "assignments", "review-queue", "homework-archive", "monitoring"].includes(props.section)
    || props.section === "tests" && (props.role === "student" || isAdminCabinet(props.role))
    || props.section === "test-results" && isAdminCabinet(props.role)
    || props.section === "exams" && (isAdminCabinet(props.role) || props.role === "student" || props.role === "examinator")
    || props.section === "ratings" && (isAdminCabinet(props.role) || props.role === "supervisor")
    || ["performance", "profile", "menu", "settings", "install-ios"].includes(props.section) && props.role === "student"
    || props.section === "train" && props.role === "student"
    || ["users", "schools", "dashboard", "train", "access", "upload", "organizations", "divisions", "directions"].includes(props.section) && isAdminCabinet(props.role)
    || props.section === "students" && props.role === "proctor"
    || ["dashboard", "tests", "exams", "attendance"].includes(props.section) && props.role === "supervisor";
  if (BFF_DEV && !connected) return <div className="ds-card"><h1>{getSectionLabel(props.role, props.section)}</h1><p>Этот раздел пока недоступен в выбранном кабинете.</p></div>;
  if (isAdminCabinet(props.role)) {
    return <AdminSectionAccess section={props.section}><SectionBody {...props} role="admin" /></AdminSectionAccess>;
  }
  return <SectionBody {...props} />;
}

function SectionBody(props: SectionContentProps) {
  const pendingExternalTests = BFF_DEV && !BFF_EXTERNAL_TESTS_DEV
    && ["tests", "test-results"].includes(props.section) && (props.role === "admin" || props.role === "student");
  return <>
    {pendingExternalTests && <div className="ds-card" role="status"><p>Тесты вне системы пока недоступны. В этом разделе отображаются тесты, пройденные в системе.</p></div>}
    <ConnectedSectionBody {...props} />
  </>;
}

function ConnectedSectionBody({
  role,
  section,
  trainPathSegments = [],
}: SectionContentProps) {
  if (role === "student" && section === "install-ios") return <StudentIosInstallSection />;
  if (role === "student" && section === "menu") return <StudentMenuSection />;
  if (role === "student" && section === "settings") return <StudentSettingsSection />;
  if (role === "student" && ["performance", "profile"].includes(section)) {
    return <StudentPerformanceSection />;
  }

  if (role === "student" && section === "homework") {
    return <StudentHomeworkSection />;
  }

  if (role === "student" && section === "tests") {
    return <StudentTestsSection />;
  }

  if (role === "student" && section === "schedule") {
    return <StudentScheduleSection />;
  }

  if (role === "student" && section === "exams") {
    return <ExamSection />;
  }

  if (role === "examinator" && section === "exams") return <ExamSection />;

  if (role === "student" && section === "attendance") {
    return <StudentAttendanceSection />;
  }

  if (role === "student" && section === "zaps") {
    return <StudentZapsSection />;
  }

  if (role === "student" && section === "train") {
    return (
      BFF_DEV && !trainPathSegments?.length ? <DeckWorkspace admin={false}/> : <StudentTrainingSection role={role} pathSegments={trainPathSegments} />
    );
  }

  if (role === "admin" && section === "access") return <AdminAccessSection />;
  if (role === "admin" && (section === "organizations" || section === "divisions" || section === "directions")) return <CoreOrganizationWorkspace key={section} initialTab={section} />;

  if (role === "admin" && section === "dashboard") {
    return <AdminDashboardSection />;
  }

  if (role === "admin" && section === "tests") {
    return <AdminTestsSection />;
  }

  if (role === "admin" && section === "assignments") {
    return <AdminHomeworkSection />;
  }

  if (role === "admin" && section === "users") {
    return <AdminUsersSection />;
  }

  if (role === "admin" && section === "schools") {
    return <AdminSchoolsSection />;
  }

  if (role === "admin" && section === "upload") {
    return <AdminUploadSection />;
  }

  if (role === "admin" && section === "schedule") {
    return <AdminScheduleSection />;
  }

  if (role === "admin" && section === "telegram-bot") {
    return <AdminTelegramBotSection />;
  }

  if (role === "admin" && section === "ratings") {
    return <AdminRatingsSection />;
  }

  if (role === "admin" && section === "test-results") {
    return <AdminTestResultsSection />;
  }

  if (role === "admin" && section === "exams") {
    return <ExamSection />;
  }

  if (role === "admin" && section === "attendance") {
    return <AdminAttendanceSection />;
  }

  if (role === "admin" && section === "scan") {
    return <AdminScanSection />;
  }

  if (role === "admin" && section === "zaps") {
    return <AdminZapsSection />;
  }

  if (role === "admin" && section === "train") {
    return BFF_DEV ? <DeckWorkspace admin={true}/> : <AdminTrainingSection />;
  }
  if (role === "admin" && section === "review-queue") return <ReviewQueueSection />;
  if (role === "admin" && section === "monitoring") return <HomeworkMonitoringSection />;
  if (role === "admin" && section === "homework-archive") return <HomeworkArchiveSection />;

  if (role === "proctor" && section === "homework") {
    return <ProctorHomeworkSection />;
  }

  if (role === "proctor" && section === "students") {
    return <ProctorStudentsSection />;
  }
  if (role === "proctor" && section === "review-queue") return <ReviewQueueSection />;
  if (role === "proctor" && section === "homework-archive") return <HomeworkArchiveSection />;

  if (role === "supervisor" && section === "dashboard") {
    return <SupervisorDashboardSection />;
  }

  if (role === "supervisor" && section === "ratings") {
    return <SupervisorRatingsSection />;
  }

  if (role === "supervisor" && section === "attendance") {
    return <SupervisorAttendanceSection />;
  }

  if (role === "supervisor" && section === "homework") {
    return <SupervisorHomeworkSection />;
  }

  if (role === "supervisor" && section === "tests") {
    return <SupervisorTestsSection />;
  }

  if (role === "supervisor" && section === "exams") {
    return <SupervisorExamsSection />;
  }

  const title = getSectionLabel(role, section) ?? section;
  return <EmptySection title={title} />;
}
