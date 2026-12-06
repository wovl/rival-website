import { createFileRoute } from "@tanstack/react-router";
import { LegalPage } from "@/components/legal";
import { TERMS } from "@/data/legal";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms of Service — rival" },
      { name: "description", content: "The rules for using rival, the Discord bot, and rival.cx." },
      { property: "og:title", content: "rival Terms of Service" },
      { property: "og:description", content: "The rules for using rival, the Discord bot, and rival.cx." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
    links: [{ rel: "canonical", href: "https://rival.cx/terms" }],
  }),
  component: () => <LegalPage doc={TERMS} />,
});
