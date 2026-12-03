import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const primary = "https://back1.cpm-lms.ru:8443/bff";
const secondary = "https://back1.cpm-lms.ru/bff";
const expired = () => Response.json({ error: "session_expired" }, { status: 401 });

function hangUntilAborted(_url: string, options: RequestInit): Promise<Response> {
  return new Promise((_, reject) => {
    options.signal!.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
  });
}

describe("BFF session route", () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv("NEXT_PUBLIC_CPM_BFF_BASE_URL", primary);
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("uses the reachable port for the login after a stalled session read", async () => {
    const fetcher = vi.fn().mockImplementationOnce(hangUntilAborted)
      .mockResolvedValueOnce(expired()).mockResolvedValueOnce(Response.json({ status: true }));
    vi.stubGlobal("fetch", fetcher);
    const { bffRequest } = await import("./client");
    const session = expect(bffRequest("/auth/me")).rejects.toMatchObject({ status: 401 });
    await vi.advanceTimersByTimeAsync(3000);
    await session;
    expect(fetcher.mock.calls[0][1].signal.aborted).toBe(true);
    await bffRequest("/auth/login", { method: "POST", body: "{}" });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      primary + "/auth/me", secondary + "/auth/me", secondary + "/auth/login",
    ]);
    expect(fetcher.mock.calls[2][1].credentials).toBe("include");
  });

  it("keeps the slower primary when the second port fails, and never replays login", async () => {
    let finish!: (r: Response) => void;
    const fetcher = vi.fn().mockImplementationOnce(() => new Promise<Response>(r => { finish = r; }))
      .mockRejectedValueOnce(new TypeError("network")).mockRejectedValueOnce(new TypeError("network"));
    vi.stubGlobal("fetch", fetcher);
    const { bffRequest } = await import("./client");
    const session = expect(bffRequest("/auth/me")).rejects.toMatchObject({ status: 401 });
    await vi.advanceTimersByTimeAsync(3000);
    finish(expired());
    await session;
    await expect(bffRequest("/auth/login", { method: "POST" })).rejects.toMatchObject({ code: "transport_error" });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
      primary + "/auth/me", secondary + "/auth/me", primary + "/auth/login",
    ]);
  });

  it("cancels a session check without sending a fallback request", async () => {
    const controller = new AbortController();
    const fetcher = vi.fn().mockImplementation(hangUntilAborted);
    vi.stubGlobal("fetch", fetcher);
    const { bffRequest } = await import("./client");
    const session = expect(bffRequest("/auth/me", { signal: controller.signal })).rejects.toMatchObject({ code: "transport_error" });
    controller.abort();
    await session;
    await vi.advanceTimersByTimeAsync(3000);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it("tries the second port immediately on network failure but never for a custom host", async () => {
    const fetcher = vi.fn().mockRejectedValueOnce(new TypeError("network")).mockResolvedValueOnce(expired());
    vi.stubGlobal("fetch", fetcher);
    const { bffRequest } = await import("./client");
    await expect(bffRequest("/auth/me")).rejects.toMatchObject({ status: 401 });
    expect(fetcher).toHaveBeenCalledTimes(2);
    vi.stubEnv("NEXT_PUBLIC_CPM_BFF_BASE_URL", "/bff");
    vi.resetModules();
    fetcher.mockClear().mockRejectedValue(new TypeError("network"));
    const local = await import("./client");
    await expect(local.bffRequest("/auth/me")).rejects.toMatchObject({ code: "transport_error" });
    expect(fetcher.mock.calls.map(([url]) => url)).toEqual(["/bff/auth/me"]);
  });
});
