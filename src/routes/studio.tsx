import { createFileRoute, redirect } from "@tanstack/react-router";

// Studio was taken off the site on 2026-11-27 (hesis: "remove the studio page, it's impossible"). Old links land on
// the homepage. The route file stays so the route tree needs no hand edit; nothing links here any more.
export const Route = createFileRoute("/studio")({
  beforeLoad: () => { throw redirect({ to: "/", replace: true }); },
});
