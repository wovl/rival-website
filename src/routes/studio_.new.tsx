import { createFileRoute, redirect } from "@tanstack/react-router";

// See studio.tsx: Studio is gone, old links land on the homepage.
export const Route = createFileRoute("/studio_/new")({
  beforeLoad: () => { throw redirect({ to: "/", replace: true }); },
});
