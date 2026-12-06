import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Braces, Crown, Music2 } from "lucide-react";
import { toast } from "sonner";
import { botApi } from "@/lib/bot-api";
import { Empty, Panel, Row, SectionLabel, rich } from "@/components/g";
import { ALL_TABS, type NavItem } from "./nav";
import { Loading, PageHead, Problem, useBotGuild } from "./kit";

/* ------------------------------------------------------------------ assistant */

/** Words people use for each page, so "stop raids" finds Antinuke and "say hi to new people" finds New members. */
const WORDS: Record<string, string> = {
  general: "prefix colour color embed footer timestamp module modules disable turn off language listing",
  analytics: "stats statistics activity chart graph messages voice hours numbers",
  members: "growth joins leaves joined left invites inviter",
  commands: "command disable turn off block channel only restrict",
  premium: "premium plus upgrade limits pay buy subscription",
  moderation: "jail mute ban kick warn timeout punish punishment dm reason",
  cases: "case cases history warns warnings punishments log of bans",
  logging: "log logs logging audit deleted edited messages events track",
  tickets: "ticket tickets support help desk panel",
  modmail: "modmail mod mail dm dms direct message staff support inbox contact anonymous snippets saved replies",
  hardbans: "hardban permanent ban unban banned forever",
  fakeperms: "permissions perms fake staff without admin",
  antinuke: "nuke raid raids protect protection admin rogue delete channels roles mass bulk security",
  automod: "spam links invites caps swear swearing bad words filter automod auto moderation mentions emoji",
  honeypot: "bot bots spam bots trap honeypot scam",
  verification: "verify verification captcha gate new accounts join gate button",
  greetings: "welcome greet hello goodbye leave boost booster new members join message dm autorole auto role first role ping on join pingonjoin ghost ping mention",
  leveling: "level levels leveling xp rank ranks rewards reward roles chat",
  inviterewards: "invite invites reward rewards role for inviting",
  leaderboards: "leaderboard top richest economy counting ranks",
  starboard: "star stars starboard best messages highlight",
  counting: "count counting numbers",
  reactionroles: "reaction role roles self assign pick react",
  sticky: "sticky pin pinned keep bottom message",
  autoresponders: "autoresponder auto reply replies respond trigger",
  giveaways: "giveaway giveaways prize win winners",
  feeds: "youtube tiktok twitch twitter instagram feed feeds uploads notifications social",
  counters: "counter counters member count channel name stats",
  shop: "shop shops store sell bundle bundles order orders queue items price buy",
  swearjar: "swear swears swearing jar curse cursing bad words leaderboard",
  roblox: "roblox verify verification rowifi bloxlink binds rankbinds group rank update nickname linked account",
  access: "access staff admins admin roles dashboard permission who can use let",
  voicemaster: "voice vc join to create channels temporary voicemaster",
  music: "music songs play 24/7 radio spotify player",
  botprofile: "bot profile avatar name banner bio look custom",
  embeds: "embed embeds message builder announcement buttons",
};

/** How well a page matches what someone typed: 3 for a word in its name, 1 for a word in its description or the words people use for it. */
export function score(q: string, item: NavItem) {
  const words = q.toLowerCase().split(/[^a-z0-9/]+/).filter((w) => w.length > 1);
  const hay = `${item.label} ${item.desc} ${WORDS[item.id] ?? ""}`.toLowerCase();
  return words.reduce((n, w) => n + (hay.includes(w) ? (item.label.toLowerCase().includes(w) ? 3 : 1) : 0), 0);
}

export { AssistantPage } from "./assistant";

/* --------------------------------------------------------------------- premium */

type PremiumMe = { me: { active: boolean; slots: number; admin: boolean }; servers: { id: string; active: boolean }[] };

export function PremiumTab({ id }: { id: string }) {
  const guild = useBotGuild(id);
  const queryClient = useQueryClient();
  const mine = useQuery({ queryKey: ["premium-me"], queryFn: () => botApi<PremiumMe>("premium"), retry: false });
  const turn = useMutation({
    mutationFn: (on: boolean) => botApi("premium/servers", { method: on ? "POST" : "DELETE", body: { guildId: id } }),
    onSuccess: (_d, on) => { void queryClient.invalidateQueries({ queryKey: ["bot-guild", id] }); void queryClient.invalidateQueries({ queryKey: ["premium-me"] }); toast.success(on ? "Premium is on for this server." : "Premium is off for this server."); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (guild.isPending) return <><PageHead title="Premium" /><Loading /></>;
  if (guild.error) return <><PageHead title="Premium" /><Problem error={guild.error} onRetry={() => void guild.refetch()} /></>;
  const p = guild.data.premium;
  const used = mine.data?.servers.filter((s) => s.active).length ?? 0;
  const slots = mine.data?.me.slots ?? 0;
  const mineHere = mine.data?.servers.some((s) => s.id === id && s.active);
  const limits = Object.entries(guild.data.limits ?? {});
  return (
    <div>
      <PageHead title="Premium" desc="Higher limits and extras for this server. One Premium plan covers your own account and switches on for your servers." />
      <Panel className="g-rise">
        <div className="g-row items-start">
          <div className="g-row-main">
            <div className="flex items-center gap-3"><span className="rd-state" data-on={p.active ? "" : undefined} /><span className="font-display text-[19px] font-bold tracking-[-0.02em]">{p.active ? "Premium is on here" : "This server is on the free plan"}</span></div>
            <p className="g-row-desc !mt-2">{p.active ? (p.expiresAt ? `Paid until ${new Date(p.expiresAt).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" })}.` : "No end date.") : "Turn it on with one of your Premium slots, or get Premium first."}</p>
          </div>
          <Crown className="size-6 shrink-0 text-[#c9c9cf]" fill="currentColor" />
        </div>
        <div className="g-foot">
          <span className="g-foot-note">{mine.data ? (mine.data.me.active ? `${used} of ${mine.data.me.admin ? "∞" : slots} of your server slots in use` : "You don't have Premium yet") : " "}</span>
          {mineHere ? <button type="button" className="g-btn g-btn-dark" disabled={turn.isPending} onClick={() => turn.mutate(false)}>Turn off here</button>
            : mine.data?.me.active && !p.active ? <button type="button" className="g-btn g-btn-light" disabled={turn.isPending || (!mine.data.me.admin && used >= slots)} onClick={() => turn.mutate(true)}>Turn on here</button>
              : <Link to="/premium" className="g-btn g-btn-light">See plans</Link>}
        </div>
      </Panel>
      {limits.length > 0 && (
        <>
          <SectionLabel>This server's limits</SectionLabel>
          <Panel>
            {limits.map(([k, n]) => <Row key={k} title={k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (c) => c.toUpperCase())}><span className="text-[15px] tabular-nums text-[#c9c9cf]">{Number(n).toLocaleString()}</span></Row>)}
          </Panel>
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------- set up from Discord */

const IN_DISCORD: Record<string, { icon: typeof Music2; title: string; text: string; steps: string[]; link?: { to: string; label: string } }> = {
  music: { icon: Music2, title: "Music is run from Discord", text: "The player, the queue and the 24/7 channel all live in your server.", steps: ["`/music home #channel` makes rival stay in a voice channel 24/7.", "`/play <song or link>` starts playing. Spotify, Apple Music, Deezer and SoundCloud links work.", "The now-playing card has the buttons to pause, skip, loop and shuffle."] },
  embeds: { icon: Braces, title: "Build embeds on rival.cx", text: "Design a message with embeds and buttons, then send it with rival.", steps: ["Open the embed builder and design the message.", "Copy the code and send it with `/embed send`."], link: { to: "/embed", label: "Open the embed builder" } },
};

export function InDiscord({ tab }: { tab: string }) {
  const page = IN_DISCORD[tab];
  if (!page) return <PageHead title="Not found" desc="That dashboard page doesn't exist." />;
  return (
    <div>
      <PageHead title={ALL_TABS.find((t) => t.id === tab)?.label ?? page.title} desc={page.text} />
      <Panel>
        <Empty icon={page.icon} title={page.title}>
          <ol className="mx-auto max-w-md space-y-3 text-left">
            {page.steps.map((s, i) => <li key={i} className="flex gap-3 text-[15px] font-light text-[#a3a3a9]"><span className="g-count shrink-0">{i + 1}</span><span>{rich(s)}</span></li>)}
          </ol>
          {page.link && <Link to={page.link.to} className="g-btn g-btn-light mt-6">{page.link.label} <ArrowRight /></Link>}
        </Empty>
      </Panel>
    </div>
  );
}

