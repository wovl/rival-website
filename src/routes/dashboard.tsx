import { Outlet, createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { LoginScreen } from "@/components/login-screen";
import { sessionQuery } from "@/lib/queries";

export const Route = createFileRoute("/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — rival" },
      { name: "description", content: "Log in with Discord to manage rival in your servers." },
      { property: "og:title", content: "Dashboard — rival" },
      { property: "og:description", content: "Log in with Discord to manage rival in your servers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { error?: string } => (typeof s["error"] === "string" ? { error: s["error"] } : {}),
  loader: ({ context }) => context.queryClient.ensureQueryData(sessionQuery),
  component: DashboardLayout,
});

function DashboardLayout() {
  const { data: session } = useSuspenseQuery(sessionQuery);
  const { error } = Route.useSearch();
  if (!session) return <LoginScreen error={error} />;
  return <Outlet />;
}
