import { Outlet, createFileRoute, useParams } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { DashFrame, GuildSidebar } from "@/components/dashboard/shell";
import { PlainSidebar } from "@/components/dashboard/plain-nav";
import { ServerView, firstChannel, realKind, type RealChannel } from "@/components/dashboard/server-view";
import { ServerSettings } from "@/components/dashboard/server-settings";
import { findTab } from "@/components/dashboard/nav";
import { guildQuery, sessionQuery } from "@/lib/queries";

export const Route = createFileRoute("/dashboard/$guildId")({
  head: () => ({
    meta: [
      { title: "Manage server — rival dashboard" },
      { name: "description", content: "Configure rival for your Discord server." },
      { property: "og:title", content: "Manage server — rival dashboard" },
      { property: "og:description", content: "Configure rival for your Discord server." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: GuildLayout,
});

function GuildLayout() {
  const { guildId } = Route.useParams();
  const tab = useParams({ strict: false }).tab ?? "overview";
  const { data: session } = useSuspenseQuery(sessionQuery);
  const overview = useQuery(guildQuery(guildId));
  const [picked, setPicked] = useState<string | null>(null);
  // Server Settings over My server. ?settings opens it straight away (read after the first paint).
  const [settings, setSettings] = useState(false);
  useEffect(() => { if (new URLSearchParams(window.location.search).has("settings")) setSettings(true); }, []);
  if (!session) return null;
  const base = session.guilds.find((g) => g.id === guildId);
  const guild = {
    id: guildId, name: overview.data?.name ?? base?.name ?? "Server", icon: overview.data?.icon ?? base?.icon ?? null,
    banner: overview.data?.banner ?? null, online: overview.data?.online ?? null, members: overview.data?.members ?? null,
    boostTier: overview.data?.boostTier ?? null, boosts: overview.data?.boosts ?? null, boostingSince: overview.data?.boostingSince ?? null,
  };
  const meta = findTab(tab);
  const others = session.guilds.filter((g) => g.hasBot);
  // "My server": the server's own channels in Discord's layout. Everything else is a settings page under the plain menu.
  const inServer = tab === "server";
  const channels = (overview.data?.channels ?? []) as RealChannel[];
  const channel = inServer ? channels.find((c) => c.id === picked) ?? firstChannel(channels) : undefined;
  const kind = channel ? realKind(channel.type) : "text";
  if (inServer) {
    return (
      <DashFrame
        guild={guild}
        page={{ id: "server", label: channel?.name ?? "your server", raw: true, kind: kind === "voice" || kind === "stage" ? "voice" : kind === "news" ? "news" : "text" }}
        sidebar={(close, find) => <GuildSidebar user={session.user} guild={guild} tab="server" guilds={others} onPick={close} onFind={find} channels={channels} channelId={channel?.id} onChannel={(id) => { setPicked(id); close(); }} onSettings={() => setSettings(true)} />}
        overlay={settings && <ServerSettings guild={guild} onClose={() => setSettings(false)} />}
      >
        <ServerView guildId={guildId} channel={channel} />
      </DashFrame>
    );
  }
  return (
    <DashFrame
      plain
      guild={guild}
      page={{ id: meta?.id ?? "overview", label: meta?.label ?? "Overview", desc: meta?.desc }}
      sidebar={(close, find) => <PlainSidebar user={session.user} guild={guild} guilds={others} tab={meta?.id ?? tab} onPick={close} onFind={find} />}
    >
      <Outlet />
    </DashFrame>
  );
}
