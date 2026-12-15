// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from "vitest";
import { rememberStudioOrigin, studioReturnHref } from "./studio-return";

const state = vi.hoisted(() => ({ context_revision: "first" }));
vi.mock("@/lib/bff/client", () => ({ getIdentity: () => state }));

beforeEach(() => {
  sessionStorage.clear();
  state.context_revision = "first";
});

it("returns to the originating section with its URL filters only in the same context", () => {
  expect(studioReturnHref()).toBe("/cabinet/admin/dashboard");
  history.replaceState({}, "", "/cabinet/admin/tests?q=abc#results");
  rememberStudioOrigin();
  history.replaceState({}, "", "/cabinet/admin/ai-studio");
  expect(studioReturnHref()).toBe("/cabinet/admin/tests?q=abc#results");
  state.context_revision = "second";
  expect(studioReturnHref()).toBe("/cabinet/admin/dashboard");
});

it.each(["//other.example/cabinet/admin/tests", "/cabinet/student/tests", "/cabinet/admin/ai-studio"])(
  "will not return to %s",
  (value) => {
    sessionStorage.setItem("cpm:studio-return:first", value);
    expect(studioReturnHref()).toBe("/cabinet/admin/dashboard");
  },
);
