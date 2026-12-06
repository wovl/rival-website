import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/dashboard/$guildId/")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/dashboard/$guildId/$tab", params: { guildId: params.guildId, tab: "overview" }, replace: true });
  },
});
