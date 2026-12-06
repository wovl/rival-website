import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

// rival.cx/verify's server functions (src/routes/verify.tsx). Each one reads the Discord login and asks the
// bot for that person only (roblox.server.ts signs it); the bot's modules/roverify/api.js does the rest.

export type RobloxAccount = { id: string; name: string; displayName: string | null; default: boolean; method: string; linkedAt: string; avatar: string | null };
export type VerifyPage = {
  user: { id: string; username: string; avatar: string | null } | null;
  setup: boolean;
  accounts: RobloxAccount[];
  picks: { guildId: string; guildName: string | null; robloxId: string }[];
  servers: { id: string; name: string; icon: string | null }[];
  offline: boolean;
};

async function who() {
  const { sessionOf } = await import("./roblox.server");
  return sessionOf(getRequest());
}
const ID = z.string().regex(/^\d{1,19}$/);
const GUILD = z.string().regex(/^\d{17,20}$/);
type Answer = { ok: true; data: Record<string, unknown> } | { ok: false; error: string };
type Done = { ok: true } | { ok: false; error: string };
const done = (r: Answer): Done => (r.ok ? { ok: true } : { ok: false, error: r.error });
async function ask(method: "GET" | "POST" | "PUT", path: string, body?: unknown): Promise<Answer> {
  const s = await who();
  if (!s) return { ok: false, error: "Log in with Discord first." };
  const { botRoblox } = await import("./roblox.server");
  const r = await botRoblox(s.user, method, path, body);
  if (!r) return { ok: false, error: "rival can't be reached right now. Try again in a minute." };
  if (!r.ok) return { ok: false, error: String(r.data?.["error"] ?? "That didn't work.") };
  return { ok: true, data: r.data ?? {} };
}

export const getVerifyPage = createServerFn({ method: "GET" }).handler(async (): Promise<VerifyPage> => {
  const s = await who();
  const { robloxApp } = await import("./roblox.server");
  const setup = Boolean(await robloxApp());
  if (!s) return { user: null, setup, accounts: [], picks: [], servers: [], offline: false };
  const r = await ask("GET", "me");
  const user = { id: s.user.id, username: s.user.username, avatar: s.user.avatar ?? null };
  const servers = (s.guilds ?? []).slice(0, 100).map((g) => ({ id: g.id, name: g.name, icon: g.icon }));
  if (!r.ok) return { user, setup, accounts: [], picks: [], servers, offline: true };
  const accounts = (Array.isArray(r.data["accounts"]) ? r.data["accounts"] : []) as RobloxAccount[];
  const picks = (Array.isArray(r.data["picks"]) ? r.data["picks"] : []) as VerifyPage["picks"];
  return { user, setup, accounts: accounts.filter((a) => /^\d{1,19}$/.test(String(a.id))), picks, servers, offline: false };
});

export type CodeStart = { ok: true; code: string; user: { id: string; name: string } } | { ok: false; error: string };
export const startRobloxCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ username: z.string().trim().min(3).max(20).regex(/^@?[A-Za-z0-9_]+$/) }).parse(d))
  .handler(async ({ data }): Promise<CodeStart> => {
    const r = await ask("POST", "code", { username: data.username });
    if (!r.ok) return r;
    const user = r.data["user"] as { id?: unknown; name?: unknown } | undefined;
    return { ok: true, code: String(r.data["code"] ?? ""), user: { id: String(user?.id ?? ""), name: String(user?.name ?? "") } };
  });

export type CodeCheck = { ok: true; linked: string; added: number; removed: number; updated: boolean } | { ok: false; error: string };
export const checkRobloxCode = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ guild: GUILD.optional() }).parse(d))
  .handler(async ({ data }): Promise<CodeCheck> => {
    const r = await ask("POST", "code/check", { guildId: data.guild });
    if (!r.ok) return r;
    const up = r.data["updated"] as { added?: unknown; removed?: unknown } | null | undefined;
    return { ok: true, linked: String((r.data["linked"] as { name?: unknown } | undefined)?.name ?? ""), added: Number(up?.added ?? 0), removed: Number(up?.removed ?? 0), updated: Boolean(up) };
  });

export const setRobloxDefault = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ robloxId: ID }).parse(d))
  .handler(async ({ data }): Promise<Done> => done(await ask("PUT", "default", { robloxId: data.robloxId })));

export const setRobloxServer = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ guildId: GUILD, robloxId: ID.nullable() }).parse(d))
  .handler(async ({ data }): Promise<Done> => done(await ask("PUT", "server", { guildId: data.guildId, robloxId: data.robloxId })));

export const unlinkRoblox = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ robloxId: ID }).parse(d))
  .handler(async ({ data }): Promise<Done> => done(await ask("POST", "unlink", { robloxId: data.robloxId })));
