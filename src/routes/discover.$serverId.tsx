import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowLeft, Compass, Trash2, Users } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { getServer, removeServer } from "@/lib/discover.functions";
import { sessionQuery } from "@/lib/queries";
import { fmt } from "@/lib/site";
import { Empty } from "@/components/g";
import { DiscordIcon } from "@/components/icons";

export const Route = createFileRoute("/discover/$serverId")({
  loader: async ({ params }) => {
    if (!/^\d{17,20}$/.test(params.serverId)) throw notFound();
    const l = await getServer({ data: { id: params.serverId } });
    if (!l) throw notFound();
    return l;
  },
  head: ({ loaderData }) => ({
    meta: [
      { title: `${loaderData?.name ?? "Server"} — Discover — rival` },
      { name: "description", content: loaderData?.description || "A community running rival." },
      { property: "og:title", content: `${loaderData?.name ?? "Server"} on rival` },
      { property: "og:description", content: loaderData?.description || "A community running rival." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  notFoundComponent: () => (
    <main className="g-wrap fl pt-16 pb-20">
      <Empty icon={Compass} title="Not on Discover" text="rival isn't in this server, or it was taken off Discover.">
        <Link to="/discover" className="fl-btn fl-btn-dark"><ArrowLeft /> Back to Discover</Link>
      </Empty>
    </main>
  ),
  component: ServerPage,
});

function ServerPage() {
  const l = Route.useLoaderData();
  const { data: session } = useQuery(sessionQuery);
  // Only an owner's own listing can be taken down; a server rival is simply in shows for as long as rival is there.
  const canManage = l.listed && !!session?.guilds.some((g) => g.id === l.guild_id);
  const remove = useServerFn(removeServer);
  const qc = useQueryClient();
  const nav = useNavigate();
  return (
    <main className="g-wrap fl dv !max-w-2xl pt-8 pb-24 sm:pt-12">
      <Link to="/discover" className="dv-back"><ArrowLeft aria-hidden /> Discover</Link>
      <article className="fl-card dv-card dv-page">
        <div className="dv-banner" data-none={!l.banner || undefined}>{l.banner && <img src={l.banner} alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />}</div>
        <div className="dv-body">
          {l.icon ? <img src={l.icon} alt="" className="dv-icon" onError={(e) => { e.currentTarget.style.visibility = "hidden"; }} /> : <div className="dv-icon">{l.name.slice(0, 2)}</div>}
          <h1 className="dv-title">{l.name}</h1>
          <div className="dv-meta">
            <span className="dv-members"><Users aria-hidden />{fmt(l.members)} members</span>
            {l.tags?.map((tag) => <span key={tag} className="fl-tag">{tag}</span>)}
          </div>
          {l.description && <p className="dv-desc dv-desc-full">{l.description}</p>}
          <div className="dv-actions">
            {l.invite_url && <a href={l.invite_url} target="_blank" rel="noreferrer" className="fl-btn"><DiscordIcon /> Join server</a>}
            {canManage && (
              <button
                type="button"
                onClick={async () => {
                  try { await remove({ data: { id: l.guild_id } }); await qc.invalidateQueries({ queryKey: ["discover"] }); toast.success("Removed from Discover"); nav({ to: "/discover" }); }
                  catch (e) { toast.error(e instanceof Error ? e.message : "Couldn't remove"); }
                }}
                className="fl-btn fl-btn-danger"
              ><Trash2 /> Remove listing</button>
            )}
          </div>
        </div>
      </article>
    </main>
  );
}
