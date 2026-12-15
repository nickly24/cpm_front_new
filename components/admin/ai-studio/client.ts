import { withBffRoute } from "@/lib/bff/transport";

export type Chat = { id: string; title: string; pinned: number; updated: number };
export type SubmissionRow = { name: string; score: number | null; status: string; at: string | null };
export type Message = {
  hasReport?: boolean | number;
  rows?: SubmissionRow[];
  id: number;
  role: "assistant" | "user";
  content: string;
  sources: string[];
  created: number;
};
export type HistoryPage = { messages: Message[]; more: boolean };
export type Event = {
  status?: string;
  error?: string;
  delta?: string;
  user?: Message;
  chat?: Chat;
  done?: Message;
};

const studio = "/studio/chats";

export function studioApi(revision: string) {
  async function request(path: string, signal: AbortSignal, body?: object) {
    const method = body ? "POST" : "GET";
    const response = await withBffRoute(studio + path, method, signal, (base, routeSignal) => {
      const api = process.env.NODE_ENV === "development" ? "http://localhost:3014/cpm-live/bff" : base;
      return fetch(api + studio + path, {
        method,
        signal: routeSignal,
        credentials: "include",
        cache: "no-store",
        headers: { "X-CPM-Request": "1", "X-CPM-Context": revision, "Content-Type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
    });
    if (!response.ok) {
      const data = await response.json().catch(() => null);
      throw new Error(data?.error || "Не удалось открыть AI студию");
    }
    return response;
  }
  async function json<T>(path: string, signal: AbortSignal, body?: object): Promise<T> {
    return (await request(path, signal, body)).json();
  }
  return {
    list: (signal: AbortSignal) => json<{ chats: Chat[]; firstName: string }>("", signal),
    create: (signal: AbortSignal) => json<Chat>("", signal, {}),
    pin: (chat: Chat, signal: AbortSignal) =>
      json<Chat>("/" + chat.id + "/pin", signal, { pinned: !chat.pinned }),
    page: (id: string, signal: AbortSignal, before?: number) =>
      json<HistoryPage>("/" + id + "/messages" + (before ? "?before=" + before : ""), signal),
    submissions: (id: string, message: number, signal: AbortSignal) =>
      json<{ rows: SubmissionRow[] }>("/" + id + "/submissions?message=" + message, signal),
    async send(id: string, text: string, signal: AbortSignal, accept: (event: Event) => void) {
      const response = await request("/" + id + "/send", signal, { text });
      if (!response.body) throw new Error("Нет ответа от сервиса");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let rest = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) throw new Error("Поток прерван. Повторите запрос.");
        const lines = (rest + value).split("\n");
        rest = lines.pop() ?? "";
        for (const line of lines) {
          if (!line) continue;
          const event: Event = JSON.parse(line);
          if (event.error) throw new Error(event.error);
          accept(event);
          if (event.done) return;
        }
      }
    },
  };
}
