import { Link } from "@tanstack/react-router";
import { CheckCircle2, ChevronDown } from "lucide-react";
import { useState } from "react";

/** One answered support question, opening to the accepted reply. Used on doc pages and /docs/answers. */
export function AnswerRow({ a }: { a: { id: string; title: string; question: string; answer: string; answered_by: string } }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="dx-acc" data-open={open || undefined}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="flex min-w-0 items-center gap-2.5"><CheckCircle2 className="size-[18px] shrink-0 text-[var(--dx-ok)]" /><span className="min-w-0">{a.title}</span></span>
        <ChevronDown />
      </button>
      <div className="dx-acc-body"><div>
        <p className="!pb-2 text-[var(--dx-mute)]">{a.question}</p>
        <p className="!pb-2 whitespace-pre-wrap">{a.answer}</p>
        <p className="text-[13.5px]"><span className="text-[var(--dx-mute)]">Answered by {a.answered_by} · </span><Link to="/support/$id" params={{ id: a.id }} className="dx-link">View thread</Link></p>
      </div></div>
    </div>
  );
}

