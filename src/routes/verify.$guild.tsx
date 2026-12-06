import { createFileRoute } from "@tanstack/react-router";
import { VerifyPage, verifyHead, verifySearch } from "@/components/verify-page";

/** rival.cx/verify/<server id>: the Link Account button in a server opens this, so linking also updates the roles there. */
export const Route = createFileRoute("/verify/$guild")({
  head: verifyHead,
  validateSearch: verifySearch,
  component: Page,
});
function Page() {
  const { guild } = Route.useParams();
  return <VerifyPage guild={/^\d{17,20}$/.test(guild) ? guild : ""} search={Route.useSearch()} />;
}
