import { createFileRoute } from "@tanstack/react-router";
import { longCookie, safeNext, sharedDomain } from "@/lib/session.server";
import { fromOurPages, notFromOurPages } from "@/lib/security.server";

export const Route = createFileRoute("/api/public/auth/logout")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        // Another site must not be able to log a visitor out by posting a hidden form here.
        if (!fromOurPages(request)) return notFromOurPages();
        const next = safeNext(new URL(request.url).searchParams.get("next")) || "/dashboard";
        const h = new Headers({ Location: next });
        // Clear both the older host-only cookie and the shared *.rival.cx one.
        // (every piece of it: a long login is spread over session, session.1, …)
        for (const line of longCookie("session", "", 0)) h.append("Set-Cookie", line);
        const domain = sharedDomain(request);
        if (domain) for (const line of longCookie("session", "", 0, domain)) h.append("Set-Cookie", line);
        return new Response(null, { status: 303, headers: h });
      },
    },
  },
});
