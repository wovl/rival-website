import { createServerFn } from "@tanstack/react-start";
import { getRequest } from "@tanstack/react-start/server";
import { z } from "zod";

export const FOUND_VIA = [
  { id: "friend", label: "A friend" },
  { id: "server", label: "Another server" },
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "list", label: "A bot list" },
  { id: "search", label: "Google or search" },
  { id: "other", label: "Somewhere else" },
] as const;

export const USES = [
  "Moderation", "Security", "Tickets", "Levels", "Music", "Welcome", "Giveaways", "Generators", "AI", "Just looking",
] as const;

export const SIZES = [
  { id: "small", label: "Under 100" },
  { id: "medium", label: "100 to 1,000" },
  { id: "large", label: "1,000 to 10,000" },
  { id: "huge", label: "Over 10,000" },
  { id: "none", label: "No server yet" },
] as const;

const schema = z.object({
  foundVia: z.enum(FOUND_VIA.map((f) => f.id) as [string, ...string[]]).optional().nullable(),
  foundOther: z.string().trim().max(80).optional().nullable(),
  uses: z.array(z.enum(USES as unknown as [string, ...string[]])).max(USES.length),
  serverSize: z.enum(SIZES.map((s) => s.id) as [string, ...string[]]).optional().nullable(),
  acceptTerms: z.literal(true, { errorMap: () => ({ message: "Please agree to the Terms and Privacy Policy to continue." }) }),
  joinedSupport: z.boolean().optional(),
});

/** Saves the welcome answers for the signed-in Discord user. */
export const completeOnboarding = createServerFn({ method: "POST" })
  .inputValidator((d) => schema.parse(d))
  .handler(async ({ data }) => {
    const { readCookie, verify } = await import("./session.server");
    const session = await verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
    if (!session) throw new Error("Your login expired. Log in again.");
    const { saveOnboarding } = await import("./onboarding.server");
    await saveOnboarding({
      userId: session.user.id,
      username: session.user.username,
      foundVia: data.foundVia ?? null,
      foundOther: data.foundVia === "other" ? data.foundOther?.trim() || null : null,
      uses: data.uses,
      serverSize: data.serverSize ?? null,
      joinedSupport: Boolean(data.joinedSupport),
    });
    return { ok: true as const };
  });
