import { createFileRoute } from "@tanstack/react-router";
import type { ComponentType } from "react";
import { AnalyticsPage, DashboardOverview, MembersPage } from "@/components/dashboard/overview";
import { ModulePage, hasModulePage } from "@/components/dashboard/modules";
import {
  AutorespondersPage, CasesPage, CommandsPage, CountersPage, FakePermsPage, FeedsPage, GiveawaysPage, HardbansPage,
  InviteRewardsPage, LeaderboardsPage, LoggingPage, ReactionRolesPage, StickyPage, TicketsPage,
} from "@/components/dashboard/lists";
import { BotProfilePage } from "@/components/dashboard/looks";
import { AssistantPage, InDiscord, PremiumTab } from "@/components/dashboard/pages";
import { PageHead } from "@/components/dashboard/kit";
import { AccessPage } from "@/components/dashboard/extras";
import { findTab } from "@/components/dashboard/nav";

export const Route = createFileRoute("/dashboard/$guildId/$tab")({
  head: ({ params }) => {
    const label = findTab(params.tab)?.label ?? "Settings";
    return {
      meta: [
        { title: `${label} — rival dashboard` },
        { name: "description", content: `Manage ${label.toLowerCase()} for your server with rival.` },
        { property: "og:title", content: `${label} — rival dashboard` },
        { property: "og:description", content: `Manage ${label.toLowerCase()} for your server with rival.` },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: TabPage,
});

const PAGES: Record<string, ComponentType<{ id: string }>> = {
  overview: DashboardOverview, assistant: AssistantPage, analytics: AnalyticsPage, members: MembersPage, commands: CommandsPage, premium: PremiumTab,
  cases: CasesPage, logging: LoggingPage, tickets: TicketsPage, hardbans: HardbansPage, fakeperms: FakePermsPage,
  inviterewards: InviteRewardsPage, leaderboards: LeaderboardsPage, reactionroles: ReactionRolesPage, sticky: StickyPage,
  autoresponders: AutorespondersPage, giveaways: GiveawaysPage, feeds: FeedsPage, counters: CountersPage, botprofile: BotProfilePage, access: AccessPage,
};

function TabPage() {
  const { guildId, tab: raw } = Route.useParams();
  const tab = findTab(raw)?.id ?? raw;
  const Page = PAGES[tab];
  // key: a fresh page (and fresh drafts) whenever the server or the tab changes.
  if (Page) return <Page key={`${guildId}-${tab}`} id={guildId} />;
  if (hasModulePage(tab)) return <ModulePage key={`${guildId}-${tab}`} id={guildId} tab={tab} />;
  if (["music", "embeds"].includes(tab)) return <InDiscord tab={tab} />;
  return <PageHead title="Not found" desc="That dashboard page doesn't exist. Pick one from the menu." />;
}
