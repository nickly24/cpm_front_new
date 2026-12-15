// @vitest-environment jsdom
import { StrictMode } from "react";
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useAdminPage } from "./use-admin-page";

afterEach(cleanup);

function result(page: number, totalPages: number, name: string) {
  return { items: [name], pagination: {
    page, limit: 10, total: totalPages * 10, totalPages,
    hasPrev: page > 1, hasNext: page < totalPages,
  } };
}

it("ignores an old page on filter change and sends only one request for the new first page", async () => {
  let finish!: (value: ReturnType<typeof result>) => void;
  const first = vi.fn(async (page: number, signal: AbortSignal) => {
    signal.throwIfAborted();
    if (page === 1) return result(1, 3, "first");
    return new Promise<ReturnType<typeof result>>(resolve => { finish = resolve; });
  });
  const next = vi.fn(async (page: number) => result(page, 1, "filtered"));
  const hook = renderHook((key: string) => useAdminPage(key, key === "A" ? first : next),
    { initialProps: "A", wrapper: StrictMode });
  await waitFor(() => expect(hook.result.current.items).toEqual(["first"]));
  const refresh = hook.result.current.load;
  act(() => hook.result.current.setPage(3));
  await waitFor(() => expect(first).toHaveBeenCalledTimes(2));
  hook.rerender("B");
  await waitFor(() => expect(hook.result.current.items).toEqual(["filtered"]));
  expect(first.mock.calls[1][1].aborted).toBe(true);
  expect(next.mock.calls.map(([page]) => page)).toEqual([1]);
  await act(async () => finish(result(3, 3, "obsolete")));
  expect(hook.result.current.items).toEqual(["filtered"]);
  await act(async () => { await refresh(); });
  expect(first).toHaveBeenCalledTimes(2);
  expect(next).toHaveBeenCalledTimes(2);
  hook.unmount();
  await refresh();
  expect(next).toHaveBeenCalledTimes(2);
});

it("moves back to the last valid page after a deletion", async () => {
  let totalPages = 2;
  const read = vi.fn(async (page: number) => result(page, totalPages, String(page)));
  const hook = renderHook(() => useAdminPage("test", read));
  await waitFor(() => expect(hook.result.current.items).toEqual(["1"]));
  act(() => hook.result.current.setPage(2));
  await waitFor(() => expect(hook.result.current.items).toEqual(["2"]));
  totalPages = 1;
  await act(async () => { await hook.result.current.load(); });
  await waitFor(() => expect(hook.result.current.items).toEqual(["1"]));
  expect(read.mock.calls.map(([page]) => page)).toEqual([1, 2, 2, 1]);
});
