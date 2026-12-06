// Discord profile badges, as far as a login and the bot can tell: the account's public flags (staff,
// partner, HypeSquad and its houses, bug hunter, early supporter, developer badges), Nitro, the booster
// badge for the server being managed, and the account age badge. Same rules and the same pictures
// (public/images/badges) as the bot's own profile card. Quests, orbs and the other private badges are
// never given to a login or a bot, so they cannot be shown.
export type Badge = { key: string; label: string };

/** Public flags, in the order the bot's profile card lists them. */
const FLAGS: [bit: number, key: string, label: string][] = [
  [1 << 0, "staff", "Discord Staff"],
  [1 << 1, "partner", "Partnered Server Owner"],
  [1 << 18, "certifiedmod", "Moderator Programs Alumni"],
  [1 << 2, "hypesquad", "HypeSquad Events"],
  [1 << 6, "bravery", "HypeSquad Bravery"],
  [1 << 7, "brilliance", "HypeSquad Brilliance"],
  [1 << 8, "balance", "HypeSquad Balance"],
  [1 << 3, "bughunter", "Bug Hunter"],
  [1 << 14, "bughunter2", "Gold Bug Hunter"],
  [1 << 22, "activedev", "Active Developer"],
  [1 << 17, "verifieddev", "Early Verified Bot Developer"],
  [1 << 9, "earlysupporter", "Early Supporter"],
];
/** Account age badges, one a year: Seed at 1 year up to Primordial at 10 years and over. */
const AGE = ["seed", "sprout", "bud", "sapling", "blossom", "redwood", "sequoia", "bristlecone", "stromatolite", "primordial"];
/** Months of boosting each booster badge level needs: level 1 at 1 month up to level 9 at 24. */
const BOOST_MONTHS = [1, 2, 3, 6, 9, 12, 15, 18, 24];

const title = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** When a Discord account was made. The ID itself holds the time. */
export function createdAt(id: string): Date | null {
  if (!/^\d{17,20}$/.test(id)) return null;
  return new Date(Number(BigInt(id) >> 22n) + 1_420_070_400_000);
}

function ageBadge(id: string, now: Date): Badge | null {
  const made = createdAt(id);
  if (!made) return null;
  let years = now.getUTCFullYear() - made.getUTCFullYear();
  if (now.getUTCMonth() < made.getUTCMonth() || (now.getUTCMonth() === made.getUTCMonth() && now.getUTCDate() < made.getUTCDate())) years -= 1;
  if (years < 1) return null;
  const tier = AGE[Math.min(years, 10) - 1]!;
  return { key: `age_${tier}`, label: `${title(tier)} · ${years >= 10 ? "10+ years" : `${years} year${years === 1 ? "" : "s"}`} on Discord` };
}

function boostBadge(since: string | null | undefined, now: Date): Badge | null {
  const started = since ? new Date(since).getTime() : NaN;
  if (!Number.isFinite(started)) return null;
  const months = (now.getTime() - started) / (30.44 * 86_400_000);
  let level = 1;
  BOOST_MONTHS.forEach((needed, index) => { if (months >= needed) level = index + 1; });
  return { key: `boost${level}`, label: `Server Booster (level ${level})` };
}

/** Every badge that can be seen on someone, in profile order. `boostingSince` is for the server being managed. */
export function userBadges(user: { id: string; flags?: number | undefined; nitro?: boolean | undefined }, boostingSince?: string | null, now = new Date()): Badge[] {
  const flags = Number(user.flags ?? 0);
  const out: Badge[] = FLAGS.filter(([bit]) => (flags & bit) === bit).map(([, key, label]) => ({ key, label }));
  if (user.nitro) out.push({ key: "nitro", label: "Nitro" });
  const boost = boostBadge(boostingSince, now);
  if (boost) out.push(boost);
  const age = ageBadge(user.id, now);
  if (age) out.push(age);
  return out;
}

export const badgeUrl = (key: string) => `/images/badges/${key}.png`;
