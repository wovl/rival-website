// The plans and the questions on the homepage (hesis, 21:43 on 2026-11-24, with screenshots of guns.lol's
// pricing and FAQ: "add faq and a similar premium buy widget to the homepage"). The arrangement is guns.lol's:
// a heading that says how many people have Premium, a Free card and a Premium card with ticks and one button
// each, the Premium card tinted with the mark faint inside it and its tag half out of the corner; then the
// questions, each its own card. Prices and perk names come from premium.json, the count from the bot, the
// command count from commands.json: nothing here is typed in by hand that could go stale or be untrue.
import { PREMIUM_ON } from "@/lib/premium-switch";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Check, Crown } from "lucide-react";
import premium from "@/data/premium.json";
import commands from "@/data/commands.json";
import { DiscordIcon } from "@/components/icons";
import { Questions, Section, Ticking } from "@/components/nx";
import { A, GxHead } from "@/components/home-guns";
import { fmt, INVITE_URL } from "@/lib/site";
import { LATEST } from "@/lib/changelog";
import { PalmTree } from "@/components/beach";
import { premiumMembersQuery } from "@/lib/premium-count.functions";

const pounds = (pence: number) => `£${(pence / 100).toFixed(2)}`;
const MONTHLY = premium.plans.monthly.price;
const YEARLY = premium.plans.yearly.price;
const SAVE = Math.round((1 - YEARLY / (MONTHLY * 12)) * 100);

const FREE = ["Every command and module", "The dashboard", "Antinuke and the nuke shield", "Tickets, VoiceMaster, music and levels"];
/** Perk names from the bot's own list, in the order it gives them, picked for what most servers notice first. */
const PICK = ["Premium AI models", "3× AI", "Stats layouts", "Your own welcome cards", "Deeper server stats", "Bigger limits", "Dashboard themes"];
const PERKS = PICK.filter((t) => (premium.perks as { title: string }[]).some((p) => p.title === t));

/** "Explore our plans and join N subscribers": N is everyone with Premium right now, read from the bot. */
export function HomePricing() {
  const { data: members } = useQuery(premiumMembersQuery);
  const known = typeof members === "number" && members > 0;
  return (
    <Section className="gx hp">
      <GxHead
        icon="crown"
        title={known ? <>Explore our plans and join <A><Ticking value={members} /></A> {members === 1 ? "subscriber" : "subscribers"}</> : <>Explore our <A>plans</A></>}
        lead="The whole bot is free. Premium adds extras to the commands you already use, for one server."
      />
      <div className="hp-plans">
        <div className="hp-plan">
          <h3 className="hp-name">Free</h3>
          <div className="hp-price">£0 <small>/forever</small></div>
          <p className="hp-text">For every server: add rival and use all of it, nothing locked.</p>
          <ul className="hp-ticks">{FREE.map((t) => <li key={t}><Check aria-hidden />{t}</li>)}</ul>
          <a href={INVITE_URL} className="hp-btn hp-btn-dark"><DiscordIcon aria-hidden /> Add to Discord</a>
        </div>
        <div className="hp-plan hp-plan-lit">
          <i className="hp-mark hp-mark-a" aria-hidden />
          <i className="hp-mark hp-mark-b" aria-hidden />
          <span className="hp-tag">Save {SAVE}% yearly</span>
          <h3 className="hp-name"><Crown aria-hidden /> Premium</h3>
          <div className="hp-price">{pounds(MONTHLY)} <small>/month</small></div>
          <div className="hp-note">Or {pounds(YEARLY)} for the whole year.</div>
          <p className="hp-text">Extras on the commands you already use, and higher limits. Move it to another server whenever you like.</p>
          <ul className="hp-ticks">{PERKS.map((t) => <li key={t}><Check aria-hidden />{t}</li>)}</ul>
          <Link to="/premium" className="hp-btn">Get Premium</Link>
        </div>
      </div>
    </Section>
  );
}

const COMMANDS = `${fmt(Math.floor((commands as unknown[]).length / 100) * 100)}`;

/** Every answer must stay true to the bot: the setup answer names `,help` and the dashboard because there is no `,setup`. */
/** The first four are hesis's (22:36 on 2026-11-27: questions like "how good is rival", that it doesn't matter rival
 *  is newer than bleed, that it changes your "dis-life"). They are rival's opinion of itself, said as one; every
 *  feature and number in them is real (the command count and the changelog number are read from the data). */
const FAQ_ALL: [string, string][] = [
  ["How good is rival?", `We think it's the best bot on Discord, and you don't have to take our word for it: over ${COMMANDS} commands, a nuke shield that is on from the moment it joins, and a dashboard that's open to everyone. Add it and judge it in your own server.`],
  ["rival is newer than bots like bleed. Does that matter?", `Not for what happens in your server. A bot's age doesn't moderate your chat or stop a raid; what it does today does. rival's changelog is on update #${LATEST?.number ?? 80} and counting, and the Compare page sets it beside bleed, greed and stain, including where they are the better fit.`],
  ["Will it really change my dis-life?", "Your Discord life: yes, if running a server is part of it. Welcomes, roles, tickets, logs and cleaning up after a raid happen by themselves, so you get to just hang out in your own server."],
  ["It looks soft. Is it actually powerful?", "Simple to look at, but powerful. Behind the clean look there's antinuke with backups, automod, antiraid, tickets, music, levels, VoiceMaster and AI, all in one bot."],
  ["What is rival?", "An all-in-one Discord bot: moderation, antinuke, tickets, music, levels, VoiceMaster, logging and more, set up from Discord or from the dashboard on this site."],
  ["Is rival free?", "Yes. Every command is free. Premium adds extras to the commands you already use, like deeper stats, smarter AI and higher limits."],
  ["What can I do with rival?", `Keep your server safe with automod, antinuke and antiraid, run tickets, giveaways and personal voice channels, play music, track levels and stats, and look things up on YouTube, Spotify, TikTok and more. Over ${COMMANDS} commands in all.`],
  ["Why use rival over other bots?", "It is free to add, the dashboard is open to everyone, and Premium is optional and moves with you. The Compare page sets rival beside bleed, greed and stain, including where they are the better fit."],
  ["Is rival safe to add?", "The nuke shield is on in every server from the moment rival joins: it keeps a backup, stops whoever is deleting channels or mass-pinging, and puts back what was removed. The invite asks for Administrator so every module works straight away; you can untick permissions on Discord's invite screen."],
  ["How long does setup take?", "About a minute. Add rival, then run `,help` to browse the commands, or open the dashboard and switch on the modules you want without typing."],
  ["Who gets Premium, me or my server?", "You buy it, then switch it on for one server you manage with `,premium activate`. Move it whenever you like with `,premium deactivate` in the old server."],
  ["Can I cancel Premium?", "Any time from the billing portal. Premium stays on until the end of the period you paid for."],
];
/** While Premium is off (src/lib/premium-switch.ts): no questions about buying it, and the two answers that mention it say what is true now. */
export const FAQ: [string, string][] = PREMIUM_ON ? FAQ_ALL : FAQ_ALL
  .filter(([q]) => !/Premium/.test(q))
  .map(([q, a]) => (q === "Is rival free?" ? [q, "Yes. Every command and every extra is free."] : q === "Why use rival over other bots?" ? [q, a.replace(", and Premium is optional and moves with you", "")] : [q, a]));

export function HomeFaq() {
  return (
    <Section className="gx hp-faq">
      <PalmTree className="pt-left" />
      <PalmTree className="pt-right" flip />
      <GxHead icon="search" title={<>How good is <A>rival</A>?</>} lead="The questions people ask before they add it." />
      <Questions items={FAQ} />
    </Section>
  );
}
