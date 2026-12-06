import { QueryClient, QueryClientProvider, useQuery } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useState, type ReactNode } from "react";
import { preload } from "react-dom";

import { Header, Footer, ScrollTop, TabBar } from "@/components/site-shell";
import { RecapHost } from "@/components/recap-host";
import { RateBounty } from "@/components/rate-bounty";
import { SiteMotion } from "@/components/motion";
import { SwipeNav } from "@/components/swipe-nav";
import { HumanCheck } from "@/components/human-check";
import { Toaster } from "@/components/ui/sonner";
import { sessionQuery } from "@/lib/queries";
import { getSiteOrigin } from "@/lib/origin.functions";
import { getHumanGate } from "@/lib/human.functions";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

const SITE_BLURB =
  "rival is an all-in-one Discord bot — moderation, security, tickets, leveling, music and lookups for your server.";

function NotFoundComponent() {
  return (
    <main className="g-wrap flex min-h-[70svh] items-center justify-center py-20">
      <div className="g-rise text-center">
        <div className="font-display text-[64px] leading-none font-bold tracking-[-0.06em] text-[#393b43]">404</div>
        <h1 className="g-h1 mt-4 !text-[30px]">Page not found</h1>
        <p className="g-lead mx-auto mt-2 max-w-sm">The page you&apos;re looking for doesn&apos;t exist or has been moved.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <Link to="/" className="g-btn g-btn-light">Go home</Link>
          <Link to="/docs" className="g-btn g-btn-dark">Read the docs</Link>
        </div>
      </div>
    </main>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <main className="g-wrap flex min-h-[70svh] items-center justify-center py-20">
      <div className="g-rise text-center">
        <h1 className="g-h1 !text-[30px]">This page didn&apos;t load</h1>
        <p className="g-lead mx-auto mt-2 max-w-sm">Something went wrong on our end. You can try again or head back home.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="g-btn g-btn-light"
          >
            Try again
          </button>
          <a href="/" className="g-btn g-btn-dark">Go home</a>
        </div>
      </div>
    </main>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // `human` is set when this visitor still has to pass the "are you human" check (human.server.ts).
  loader: async () => {
    const [origin, human] = await Promise.all([getSiteOrigin().catch(() => ""), getHumanGate().catch(() => null)]);
    return { origin, human };
  },
  staleTime: Infinity,
  head: ({ loaderData }) => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "rival — the all-in-one Discord bot" },
      { name: "description", content: SITE_BLURB },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: "rival" },
      { property: "og:title", content: "rival" },
      { property: "og:description", content: SITE_BLURB },
      // The stripe down the side of a Discord link preview: Discord's own embed colour, so there is no visible stripe,
      // like rival's other embeds (hesis, 2026-11-26).
      { name: "theme-color", content: "#121212" },
      { name: "twitter:card", content: "summary" },
      // The picture on a link preview (Discord, X, iMessage), every page: rival's Discord picture, the cat with the
      // fish, cut out as a transparent PNG (hesis, 2026-11-26). "summary" keeps it small beside the words.
      { property: "og:image", content: `${loaderData?.origin || "https://host-it-with-heart.lovable.app"}/images/brand/rival-og.png?v=1` },
      { property: "og:image:type", content: "image/png" },
      { property: "og:image:alt", content: "rival's picture: a silhouette lit in teal" },
      { name: "twitter:image", content: `${loaderData?.origin || "https://host-it-with-heart.lovable.app"}/images/brand/rival-og.png?v=1` },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // The outlined bunny carries its own black body, so it reads on a light tab bar and a dark one.
      // The tab icon is a Santa hat (hesis asked for it on 2026-11-22; the rest of the site shows no logo).
      // The tab icon is rival's cat as a PNG (hesis, 2026-11-26). public/favicon.svg is kept, as the cat too, only
      // because the docs/support subdomain check fetches it; it is not linked here, so browsers use the PNG.
      { rel: "icon", type: "image/png", sizes: "32x32", href: "/favicon-32.png?v=13" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/favicon.png?v=13" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon.png?v=13" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Geist:wght@300..700&family=Geist+Mono:wght@400;500&family=Poppins:wght@300;400;500;600;700;800;900&family=Archivo:wdth,wght@125,800..900&family=Noto+Sans:wght@400;500;600;700&family=Jost:wght@300;400;500&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const { human } = Route.useLoaderData();
  const [passed, setPassed] = useState(false);

  // The check stands in for the whole site until it is passed. The page's title and link-preview tags are
  // already in the head, and the server answers with the cookie that keeps the check away for a day.
  if (human && !passed) return <HumanCheck siteKey={human.siteKey} ray={human.ray} onPass={() => setPassed(true)} />;

  return (
    <QueryClientProvider client={queryClient}>
      <Chrome>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
      </Chrome>
      <Toaster position="bottom-right" />
    </QueryClientProvider>
  );
}

/** A thin bar across the top while a page is loading. It only shows when that takes longer than a blink (the delay is in the CSS). */
function NavProgress() {
  const loading = useRouterState({ select: (s) => s.status === "pending" });
  return <div className="nav-progress" data-on={loading || undefined} aria-hidden><i /></div>;
}

/** Docs and the logged-out login screen bring their own full-screen chrome. */
function Chrome({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { data: session, isFetched } = useQuery({ ...sessionQuery, enabled: pathname === "/dashboard" });
  const dash = pathname.startsWith("/dashboard");
  const bare = pathname.startsWith("/cinema/") || pathname.startsWith("/docs") || pathname.startsWith("/support") || pathname === "/welcome" || pathname === "/verify" || pathname.startsWith("/verify/") || dash || (pathname === "/dashboard" && isFetched && !session);
  // The public pages' lettering (Kanit, served from the site) is fetched with the page, so the words do not change
  // face after they appear.
  if (!bare) preload("/fonts/figtree-latin-wght-normal.woff2", { as: "font", type: "font/woff2", crossOrigin: "anonymous" });
  // The public pages share one frame since 2026-12-04 (the RIVAL block): a flat near-black page, the bar at the top,
  // the page, the footer, and on phones five tabs at the foot with rival's newest update riding on them. Docs, the
  // dashboard and the login screen bring their own.
  // A server's dashboard lays its panels out on a fixed frame, which an animated (transformed) wrapper
  // would shrink to nothing while it plays, so that wrapper comes in without the page animation.
  const inServer = /^\/dashboard\/[^/]+/.test(pathname);
  const page = bare ? (
    <div key={dash ? "dashboard" : pathname} className={inServer ? undefined : "page-transition"}>{children}</div>
  ) : (
    <div className="rl-page">
      <Header />
      <div key={pathname} className="page-transition">{children}</div>
      <Footer />
      <ScrollTop />
      <TabBar />
      <RecapHost />
    </div>
  );
  // SwipeNav holds the page list and the touch gestures, once, for every page.
  return (
    <>
      <NavProgress />
      <SiteMotion />
      {page}
      {/* The star card, opened only from "Rate rival" in the homepage's reviews section. The corner pill of feedback and
          music buttons, and the card opening by itself, were removed at hesis's word (01:32 on 2026-11-26). */}
      <RateBounty auto={false} quiet={bare} />
      <SwipeNav />
    </>
  );
}
