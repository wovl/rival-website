import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal";
import { PRIVACY } from "@/data/legal";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — rival" },
      { name: "description", content: "What rival and rival.cx collect, why, who handles it, and how to see it or have it deleted." },
      { property: "og:title", content: "rival Privacy Policy" },
      { property: "og:description", content: "What rival and rival.cx collect, why, who handles it, and how to see it or have it deleted." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://rival.cx/privacy" }],
  }),
  component: () => <LegalPage doc={PRIVACY} />,
});
