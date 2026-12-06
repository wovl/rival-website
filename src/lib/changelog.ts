import { PREMIUM_ON, mentions } from "@/lib/premium-switch";
import updates from "@/data/changelog.json";

export type ChangeItem = string | { text: string; how?: string };
export type ChangeSection = { emoji: string; title: string; items: ChangeItem[] };
export type Update = { number: number; version: string; tags: string[]; date: string; title: string; headline: string; sections: ChangeSection[] };

/** Every release, newest first: the same notes the bot posts with /changelog. */
// While Premium is off the changelog does not name it: releases about it are left out, and so is any line naming it.
const ALL = updates as Update[];
export const UPDATES: Update[] = PREMIUM_ON ? ALL : ALL
  .filter((u) => !mentions(u.title) && !mentions(u.headline))
  .map((u) => ({ ...u, sections: u.sections.filter((s) => !mentions(s.title)).map((s) => ({ ...s, items: s.items.filter((i) => !mentions(i)) })).filter((s) => s.items.length > 0) }))
  .filter((u) => u.sections.length > 0);
export const LATEST = UPDATES[0];

export const findUpdate = (n: number) => UPDATES.find((u) => u.number === n);

export function niceDate(d: string) {
  const t = new Date(`${d}T12:00:00Z`);
  return Number.isNaN(t.getTime()) ? d : t.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export const itemText = (item: ChangeItem) => (typeof item === "string" ? item : item.text);
export const itemHow = (item: ChangeItem) => (typeof item === "string" ? undefined : item.how);
