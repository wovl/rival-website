import { createFileRoute } from "@tanstack/react-router";
import { VerifyPage, verifyHead, verifySearch } from "@/components/verify-page";

/** rival.cx/verify: link Roblox accounts (src/components/verify-page.tsx). /verify/<server id> is the same page for one server. */
export const Route = createFileRoute("/verify/")({
  head: verifyHead,
  validateSearch: verifySearch,
  component: () => <VerifyPage guild="" search={Route.useSearch()} />,
});
