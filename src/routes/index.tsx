import { createFileRoute, redirect } from "@tanstack/react-router";
import { siteHost } from "@/lib/docs-host.functions";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { statsQuery } from "@/lib/queries";
import { RivalHome } from "@/components/rival-home";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "rival — Discord's powerful all-in-one app" },
      { name: "description", content: "rival: moderation, music, levels, logging, tickets and analytics for Discord, run from one dashboard." },
      { property: "og:title", content: "rival" },
      { property: "og:description", content: "rival is an all-in-one Discord bot — moderation, security, tickets, leveling, music and lookups for your server." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { property: "og:image", content: "https://rival.cx/images/brand/rival-og.png?v=1" },
      { name: "twitter:image", content: "https://rival.cx/images/brand/rival-og.png?v=1" },
    ],
  }),
  // docs.rival.cx opens straight on the docs, support.rival.cx on the support forum.
  beforeLoad: async () => {
    const host = await siteHost();
    if (host === "docs") throw redirect({ to: "/docs", replace: true });
    if (host === "support") throw redirect({ to: "/support", replace: true });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(statsQuery),
  component: Home,
});

function Home() {
  const initial = useSuspenseQuery(statsQuery).data;
  // The numbers on this page stay live: asked again every 15 seconds while the page is open, and when
  // you come back to the tab (the server itself re-reads Discord every 30 seconds, so a change shows
  // within about half a minute, without a refresh).
  // When Discord couldn't be reached at all (no numbers, no servers), it asks again every 3 seconds until it can.
  const { data = initial } = useQuery({ ...statsQuery, staleTime: 10_000, refetchInterval: (q) => (q.state.data?.servers == null ? 3_000 : 15_000), refetchIntervalInBackground: false, refetchOnWindowFocus: true });
  return <RivalHome data={data} />;
}
