// A closed premium ticket, read from the bot (its modules/tickets/transcripts.js) on the server for
// rival.cx/transcripts/<token>. The token is long and random; the link is the only way in, so the
// page is noindex and nothing lists transcripts. Checked here before anything reaches the page.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const TOKEN = /^[A-Za-z0-9_-]{20,40}$/;
const url = z.string().url().max(2000).refine((u) => u.startsWith("https://"), "https only");
const message = z.object({
  id: z.string().max(25),
  author: z.object({ id: z.string().max(25), name: z.string().max(80), avatar: url.nullish(), bot: z.boolean() }),
  at: z.string().max(40),
  content: z.string().max(4000),
  attachments: z.array(z.object({ name: z.string().max(120), url, size: z.number().nonnegative(), image: z.boolean() })).max(10).default([]),
  embeds: z.array(z.object({ title: z.string().max(256).nullish(), description: z.string().max(2000).nullish() })).max(5).default([]),
});
const transcript = z.object({
  guild: z.object({ name: z.string().max(100), icon: url.nullish() }),
  channel: z.string().max(100),
  number: z.number().int().nullish(),
  kind: z.string().max(20).nullish(),
  openedAt: z.string().max(40).nullish(),
  closedAt: z.string().max(40).nullish(),
  messages: z.array(message).max(500),
});

export type Transcript = z.infer<typeof transcript>;
export type TranscriptMessage = z.infer<typeof message>;
export type TranscriptResult = { state: "ok"; transcript: Transcript } | { state: "missing" } | { state: "unreachable" };

const cache = new Map<string, { at: number; result: TranscriptResult }>();

export const getTranscript = createServerFn({ method: "GET" })
  .inputValidator((d: { token: string }) => ({ token: typeof d?.token === "string" ? d.token.slice(0, 64) : "" }))
  .handler(async ({ data }): Promise<TranscriptResult> => {
    if (!TOKEN.test(data.token)) return { state: "missing" };
    const hit = cache.get(data.token);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.result;
    let result: TranscriptResult = { state: "unreachable" };
    try {
      const { botBase } = await import("./bot-base.server");
      const base = await botBase();
      if (base) {
        const res = await fetch(`${base.replace(/\/+$/, "")}/api/public/transcripts/${data.token}`, { signal: AbortSignal.timeout(8_000) });
        if (res.status === 404) result = { state: "missing" };
        else if (res.ok) {
          const parsed = transcript.safeParse(await res.json());
          if (parsed.success) result = { state: "ok", transcript: parsed.data };
        }
      }
    } catch {
      /* unreachable */
    }
    if (result.state !== "unreachable") {
      if (cache.size > 200) cache.clear();
      cache.set(data.token, { at: Date.now(), result });
    }
    return result;
  });
