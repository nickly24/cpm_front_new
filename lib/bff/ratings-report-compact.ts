import type { RatingPublication } from "@/lib/admin/admin-ratings-api";
import type { RatingExamDetail, RatingHomeworkDetail, RatingTestDetail } from "@/lib/admin/admin-ratings-types";
import type { PublishedRating, PublishedRatingSummary } from "./ratings-shared";

type HomeworkCell = [column: number, score: number, status: string, datePass: string | null];
type TestCell = [column: number, score: number, status?: "ready" | "missing"];
type ExamCell = [column: number, score: number, status: string, attempt: 1 | 2 | null, appeal: boolean, missing: boolean, legacyEntryId?: string];
type CompactStudent = PublishedRatingSummary & {
  rating: {
    homework: { details: HomeworkCell[] };
    tests: { directions: Record<string, number>; details: TestCell[] };
    exams: { details: ExamCell[] };
  };
};
export interface CompactRatingsReport {
  publication: RatingPublication | null;
  columns: {
    homework: Pick<RatingHomeworkDetail, "homework_id" | "name" | "deadline">[];
    tests: Omit<RatingTestDetail, "score">[];
    exams: Pick<RatingExamDetail, "exam_id" | "exam_name" | "exam_type" | "exam_date" | "direction_id">[];
  };
  students: CompactStudent[];
}

function invalid(): never {
  throw new Error("Сервис вернул некорректный отчёт по рейтингу");
}

function header<T>(columns: T[], index: number, score: number): T {
  if (!Number.isSafeInteger(index) || !columns[index] || !Number.isFinite(score)) invalid();
  return columns[index];
}

// Reconstruct detail records from the same publication for the grid and Excel.
// A missing historical calculation_status must stay absent, even for score 0.
export function unpackRatingsReport(
  data: CompactRatingsReport,
  version: string | undefined,
  scope: { organization_id?: number; division_id?: number | null } | undefined,
): PublishedRating[] {
  const { publication, columns, students } = data;
  if (!Array.isArray(students) || !Array.isArray(columns?.homework) ||
      !Array.isArray(columns?.tests) || !Array.isArray(columns?.exams)) invalid();
  if (publication === null) {
    if (version || students.length) invalid();
    return [];
  }
  if (!publication || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(publication.version_id) ||
      !Number.isSafeInteger(publication.revision) || publication.revision < 1 ||
      (version && publication.version_id !== version)) invalid();
  const accounts = new Set<number>();
  return students.map(({ profile, place, rating: r }) => {
    if (!scope?.organization_id || !scope.division_id || r.organization_id !== scope.organization_id ||
        r.division_id !== scope.division_id || r.job_id !== publication.version_id ||
        r.revision !== publication.revision || accounts.has(profile.account_id) ||
        !r.tests.directions || !Object.values(r.tests.directions).every(Number.isFinite)) invalid();
    accounts.add(profile.account_id);
    const homework = r.homework.details.map(([index, score, status, date_pass]) => ({
      ...header(columns.homework, index, score), score, status, date_pass,
    }));
    const exams = r.exams.details.map(([index, score, status, attempt_no, has_appeal, missing_result, legacy_entry_id]) => ({
      ...header(columns.exams, index, score), score, status, attempt_no, has_appeal, missing_result,
      ...(legacy_entry_id === undefined ? {} : { legacy_entry_id }),
    }));
    const tests = r.tests.details.map(([index, score, calculation_status]) => ({
      ...header(columns.tests, index, score), score,
      ...(calculation_status === undefined ? {} : { calculation_status }),
    }));
    return { profile, place, rating: {
      ...r, homework: { ...r.homework, details: homework }, exams: { ...r.exams, details: exams }, tests: { ...r.tests, details: tests },
    } };
  });
}
