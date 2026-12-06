import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LifeBuoy } from "lucide-react";
import { getDocAnswers } from "@/lib/support.functions";
import { AnswerRow } from "@/components/doc-answers";

export const Route = createFileRoute("/docs/answers")({
  head: () => ({ meta: [
    { title: "Community answers — rival docs" },
    { name: "description", content: "Questions asked on the rival support forum, with their accepted answers." },
  ] }),
  component: Answers,
});

function Answers() {
  const { data, isLoading } = useQuery({ queryKey: ["support", "doc-answers", "all"], queryFn: () => getDocAnswers({ data: { limit: 60 } }), staleTime: 60_000 });
  return (
    <div className="dx-article">
      <div className="dx-eyebrow">Help</div>
      <h1 className="dx-h1">Community answers</h1>
      <p className="dx-lead">Questions people asked on the support forum, with the reply that solved them.</p>
      <div className="mt-8">
        {isLoading ? [0, 1, 2, 3].map((i) => <div key={i} className="dx-skel mb-3 h-14" />)
          : data?.length ? <div className="dx-card overflow-hidden">{data.map((a) => <AnswerRow key={a.id} a={a} />)}</div>
            : <div className="dx-callout"><LifeBuoy /><p>No answered questions yet. <Link to="/support/new" className="dx-link">Ask the first one</Link>.</p></div>}
      </div>
    </div>
  );
}
