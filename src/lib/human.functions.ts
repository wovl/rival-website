import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";

export type HumanGate = { siteKey: string; ray: string | null } | null;

/** Whether this visitor still has to pass the "are you human" check, and what the page needs to show it (see human.server.ts). */
export const getHumanGate = createServerFn({ method: "GET" }).handler(async (): Promise<HumanGate> => {
  const { humanGate } = await import("./human.server");
  return humanGate(getRequest());
});

/** The widget's token, checked with Cloudflare on the server. On yes the reply carries the cookie that remembers it. */
export const passHumanCheck = createServerFn({ method: "POST" })
  .inputValidator((d: { token: string }) => ({ token: typeof d?.token === "string" ? d.token.slice(0, 4096) : "" }))
  .handler(async ({ data }): Promise<{ ok: boolean; reason?: string }> => {
    const { checkHuman } = await import("./human.server");
    const { allow, visitor } = await import("./security.server");
    const request = getRequest();
    setResponseHeader("Cache-Control", "no-store");
    if (!allow(`human:${visitor(request)}`, 20, 60_000)) return { ok: false, reason: "You're doing that a lot. Give it a minute and try again." };
    const result = await checkHuman(request, data.token);
    if (!result.ok) return { ok: false, reason: result.reason };
    setResponseHeader("Set-Cookie", result.setCookie);
    return { ok: true };
  });
