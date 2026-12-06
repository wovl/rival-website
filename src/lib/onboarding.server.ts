// Server-only. First-login answers ("how did you find rival", terms) live in the private
// `site_onboarding` table (RLS on, no policies, anon/authenticated revoked) and are only touched
// here with the service role, after the signed Discord session has been checked by the caller.

export const TERMS_VERSION = "2026-11";

function rest() {
  const url = process.env["SUPABASE_URL"];
  const key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key, "content-type": "application/json" };
  if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;
  return { base: `${url.replace(/\/+$/, "")}/rest/v1/site_onboarding`, headers };
}

/**
 * Has this Discord user finished the welcome steps (for the current terms)? `null` when the table
 * can't be reached: the caller then skips onboarding rather than blocking the login.
 */
export async function onboarded(userId: string): Promise<boolean | null> {
  const r = rest();
  if (!r || !/^\d{17,20}$/.test(userId)) return null;
  try {
    const res = await fetch(`${r.base}?select=terms_version&user_id=eq.${userId}`, { headers: r.headers, signal: AbortSignal.timeout(3_000) });
    if (!res.ok) return null;
    const rows = (await res.json()) as { terms_version: string }[];
    return rows.length > 0 && rows[0]!.terms_version === TERMS_VERSION;
  } catch {
    return null;
  }
}

export type OnboardingAnswers = {
  userId: string; username: string; foundVia: string | null; foundOther: string | null;
  uses: string[]; serverSize: string | null; joinedSupport: boolean;
};

export async function saveOnboarding(a: OnboardingAnswers) {
  const r = rest();
  if (!r) throw new Error("Saving isn't set up on this site yet.");
  const now = new Date().toISOString();
  const res = await fetch(`${r.base}?on_conflict=user_id`, {
    method: "POST",
    headers: { ...r.headers, Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({
      user_id: a.userId, username: a.username, found_via: a.foundVia, found_other: a.foundOther,
      uses: a.uses, server_size: a.serverSize, joined_support: a.joinedSupport,
      accepted_terms_at: now, terms_version: TERMS_VERSION, updated_at: now,
    }),
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) {
    console.error("[onboarding] save failed", res.status, await res.text().catch(() => ""));
    throw new Error("Couldn't save that. Try again in a moment.");
  }
}
