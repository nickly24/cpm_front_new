import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  deleteAdminAttempt, deleteAdminSession, fetchAdminAttemptDetail, fetchAdminSessionDetail,
  fetchAdminTestAttempts, fetchAdminTestOverview, fetchAdminTestSessions,
} from "./admin-tests-monitoring-api";
import { testsDetail } from "@/lib/bff/tests-admin";

const domain = vi.hoisted(() => vi.fn());
vi.mock("@/lib/bff/client", () => ({
  domain, getIdentity: () => ({ user: { division_id: 10 } }),
}));
vi.mock("@/lib/config", () => ({ BFF_DEV: true, BFF_EXTERNAL_TESTS_DEV: false }));
vi.mock("@/lib/api/client", () => ({ apiRequest: vi.fn() }));

const id = "a".repeat(24);
const common = {
  test_id: id, account_id: 13, full_name: "Ученик 13", revision: 7, answered_count: 5, total_questions: 8,
};
const submission = {
  ...common, submission_id: "submission", attempt_id: "submitted-attempt", calculation_status: "ready",
  calculation_revision: 3, accepted_at: "2026-12-15T10:00:00Z", result: { score: 0 },
};
const attempt = {
  ...common, id: "attempt", status: "expired_pending_upload", started_at: "2026-12-15T09:00:00Z",
  server_time: "2026-12-15T10:30:00Z", answer_deadline: "2026-12-15T10:00:00Z", submission_id: null,
};

beforeEach(() => { domain.mockReset(); });

describe("admin test monitoring", () => {
  it("uses one summary request with no attempt pages", async () => {
    const { signal } = new AbortController();
    domain.mockResolvedValueOnce({
      accepted: 320, ready: 300, queued: 15, failed: 5, average_score: 45.5,
      attempts_active: 105, attempts_in_progress: 50, attempts_expired: 55,
    });
    const result = await fetchAdminTestOverview(id, signal);
    expect(domain).toHaveBeenCalledExactlyOnceWith(`/tests/submissions/stats?test_id=${id}`, { signal });
    expect(result.analytics).toEqual({
      sessionsCompleted: 300, averageScore: 45.5, attemptsSubmitted: 320, calculationsQueued: 15,
      calculationsFailed: 5, attemptsActive: 105, attemptsInProgress: 50, attemptsExpired: 55,
    });
  });

  it("requests one server page and sends search and calculation filters before pagination", async () => {
    const { signal } = new AbortController();
    domain.mockResolvedValueOnce({ items: [submission], limit: 10, offset: 420, total: 421 });
    const result = await fetchAdminTestSessions(id, { page: 43, search: "  Ученик 13  ", calculationStatus: "ready", signal });
    expect(domain).toHaveBeenCalledTimes(1);
    const [path, options] = domain.mock.calls[0];
    const url = new URL(path, "http://localhost");
    expect(url.pathname).toBe("/tests/submissions");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      view: "compact", test_id: id, limit: "10", offset: "420", search: "Ученик 13", calculation_status: "ready",
    });
    expect(options.signal).toBe(signal);
    expect(result.pagination).toEqual({ total: 421, page: 43, limit: 10, totalPages: 43, hasNext: false, hasPrev: true });
    expect(result.sessions[0]).toMatchObject({
      answersCount: 5, totalQuestions: 8, revision: 7, score: 0, studentFullName: common.full_name, calculationRevision: 3,
    });
  });

  it("uses compact counts, names and server time for active attempts", async () => {
    const { signal } = new AbortController();
    domain.mockResolvedValueOnce({ items: [attempt], limit: 20, offset: 20, total: 21 });
    const result = await fetchAdminTestAttempts(id, { page: 2, limit: 20, status: "active", search: "13", signal });
    expect(domain).toHaveBeenCalledTimes(1);
    const [path, options] = domain.mock.calls[0];
    const url = new URL(path, "http://localhost");
    expect(url.pathname).toBe("/tests/attempts");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      view: "compact", test_id: id, limit: "20", offset: "20", status: "active", search: "13",
    });
    expect(options.signal).toBe(signal);
    expect(result.attempts[0]).toMatchObject({
      attemptId: attempt.id, answeredCount: 5, totalQuestions: 8, revision: 7, remainingSeconds: 0,
      timeExpired: true, studentFullName: common.full_name,
    });
  });

  it("skips directory requests when the detail belongs to the supplied row", async () => {
    const row = { studentId: "13", studentFullName: common.full_name };
    domain.mockResolvedValueOnce({ ...attempt, questions: [], answers: [], question_order: [] })
      .mockResolvedValueOnce(submission);
    expect((await fetchAdminAttemptDetail(attempt.id, row)).studentFullName).toBe(row.studentFullName);
    expect((await fetchAdminSessionDetail(submission.submission_id, row)).studentFullName).toBe(row.studentFullName);
    expect(domain.mock.calls).toEqual([["/tests/attempts/attempt"], ["/tests/submissions/submission"]]);
  });

  it("normalizes nullable question and answer arrays in the detail", async () => {
    domain.mockResolvedValueOnce({ ...attempt, questions: null, answers: null, question_order: null });
    const result = await fetchAdminAttemptDetail(attempt.id, { studentId: 13, studentFullName: common.full_name });
    expect(result.attempt).toMatchObject({ answeredCount: 0, totalQuestions: 0, questions: [], answers: [], question_order: [] });
    expect(result.items).toEqual([]);
  });

  it("looks up only the requested user when the row differs, keeping restricted names hidden", async () => {
    domain.mockResolvedValueOnce(submission).mockRejectedValueOnce({ status: 403 });
    const result = await fetchAdminSessionDetail("submission", { studentId: 14, studentFullName: "Другой ученик" });
    expect(result.studentFullName).toBe("Аккаунт 13");
    expect(domain.mock.calls).toEqual([["/tests/submissions/submission"], ["/core/users/13"]]);
  });

  it("guards resets with the exact displayed revision without detail prefetch", async () => {
    await deleteAdminAttempt("explicit-attempt", 12);
    await deleteAdminSession("explicit-submission", { attemptId: "linked-attempt", revision: 9 });
    expect(domain.mock.calls).toEqual([
      ["/tests/attempts/explicit-attempt", { method: "DELETE", body: JSON.stringify({ expected_revision: 12 }) }],
      ["/tests/attempts/linked-attempt", { method: "DELETE", body: JSON.stringify({ expected_revision: 9 }) }],
    ]);
  });

  it("allows old reset callers without a row to recover one revision", async () => {
    domain.mockResolvedValueOnce(submission);
    await deleteAdminSession("unseen");
    expect(domain.mock.calls).toEqual([
      ["/tests/submissions/unseen"],
      ["/tests/attempts/submitted-attempt", { method: "DELETE", body: JSON.stringify({ expected_revision: 7 }) }],
    ]);
  });

  it("forwards a single abort signal to both requests for the test editor", async () => {
    const controller = new AbortController();
    domain.mockResolvedValueOnce({ id, placements: [] }).mockResolvedValueOnce({ questions: [] });
    const reading = testsDetail(id, controller.signal);
    controller.abort();
    await expect(reading).rejects.toMatchObject({ name: "AbortError" });
    expect(domain.mock.calls.map(([path]) => path)).toEqual([`/tests/${id}`, `/tests/${id}/content`]);
    expect(domain.mock.calls.every(([, init]) => init.signal === controller.signal)).toBe(true);
  });
});
