import { describe, expect, it } from "vitest";
import { unpackRatingsReport, type CompactRatingsReport } from "./ratings-report-compact";
import { mapRatingsReport } from "./ratings-shared";
import { buildValueMap } from "@/lib/admin/ratings-report-utils";
import { buildRatingsReportWorkbook } from "@/lib/admin/ratings-report-export";

const version = "314b2194-1372-43df-a370-7a1b5f307422";
const scope = { organization_id: 33, division_id: 55 };
function fixture(): CompactRatingsReport {
  return {
    publication: { version_id: version, revision: 7, as_of: "2026-12-15T10:00:00Z", date_from: "2026-11-01", date_to: "2026-12-15" },
    columns: {
      homework: [{ homework_id: 3, name: "Задание", deadline: "2026-12-12" }],
      tests: [
        { test_id: "1", title: "Тест", direction: "Право", source: "internal" },
        { test_id: "1", title: "Импорт", direction: "Право", source: "external" },
        { test_id: "2", title: "Архив", direction: "Право", source: "internal" },
      ],
      exams: [{ exam_id: "x", exam_name: "Экзамен", exam_date: "2026-12-10", exam_type: "classic", direction_id: null }],
    },
    students: [{
      profile: { account_id: 71, profile_id: 75, full_name: "Ученик", class: 10, group_id: null, group_name: null, school_id: null, school_name: null, school_short_name: null, is_active: true },
      place: 1,
      rating: {
        ...scope, job_id: version, revision: 7, account_id: 71, algorithm_version: "legacy-rating-v1", status: "ready", input_hash: "a".repeat(64),
        homework: { rating: 0, details: [[0, 0, "Сдано", null]] },
        tests: { rating: 5, directions: { Право: 5 }, details: [[0, 0, "ready"], [1, 0, "missing"], [2, 15]] },
        exams: { rating: 70, details: [
          [0, 60, "Сдан", 1, false, false, "legacy:000000000000000000000001:1"],
          [0, 80, "Сдан", 2, true, false, "legacy:000000000000000000000001:2"],
        ] },
        final_rating: 42.75,
      },
    }],
  };
}

describe("compact rating reports", () => {
  it("preserves original cells, optional fields, archive grades and the pending check in Excel", () => {
    const students = unpackRatingsReport(fixture(), version, scope);
    const { tests, homework } = students[0].rating;
    expect(homework.details[0]).toMatchObject({ score: 0, date_pass: null, status: "Сдано" });
    expect(tests.details[0]).toMatchObject({ score: 0, calculation_status: "ready" });
    expect(tests.details[1]).toMatchObject({ score: 0, calculation_status: "missing" });
    expect(tests.details[2]).not.toHaveProperty("calculation_status");
    const result = mapRatingsReport({ students, period: null });
    const report = { versionId: version, revision: 7, students: result.students!, columns: result.columns!, values: result.values!, period: null };
    const map = buildValueMap(report.values);
    expect(map.size).toBe(report.values.length);
    const exams = report.columns.filter(c => c.kind === "exam");
    expect(exams.map(c => map.get("71:" + c.key)?.score)).toEqual([60, 80]);
    const workbook = buildRatingsReportWorkbook(report, report.students, map);
    expect(workbook.Sheets["Версия"].B5.v).toBe(7);
    expect(workbook.Sheets["Версия"].B6.v).toBe("Проверяется");
    expect(workbook.Sheets["Детализация"].G4.v).toContain("legacy:000000000000000000000001:2");
  });

  it("rejects cross-context, incomplete or malformed responses", () => {
    const other = { ...scope, division_id: 56 };
    expect(() => unpackRatingsReport(fixture(), version, other)).toThrow();
    expect(() => unpackRatingsReport(fixture(), "different", scope)).toThrow();
    const r = fixture();
    r.students[0].rating.homework.details[0][0] = 1;
    expect(() => unpackRatingsReport(r, version, scope)).toThrow();
    const duplicate = fixture();
    duplicate.students.push(duplicate.students[0]);
    expect(() => unpackRatingsReport(duplicate, version, scope)).toThrow();
  });
});
