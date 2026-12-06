import { createFileRoute, Link } from "@tanstack/react-router";
import { ListFilter, Tag, ArrowUpRight, Building2, Search, Copy, Check, Plus, X, Braces, Compass, ChevronDown, Users, LogIn, Link2, Trash2 } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { useState } from "react";
import { queryOptions, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { EmbedMessagePreview } from "@/components/embed-message-preview";
import { EMBED_CATEGORIES, embedMessageSchema } from "@/lib/embed-message";
import {
  listEmbeds,
  publishEmbed,
  deleteEmbed,
  type CommunityEmbed,
} from "@/lib/community-embeds.functions";
import { fmt, guildIcon } from "@/lib/site";
import { cn } from "@/lib/utils";
import { listServers, addServer } from "@/lib/discover.functions";
import { sessionQuery } from "@/lib/queries";
import { Empty } from "@/components/g";
import { FlatChips, FlatSeg, FlatTop } from "@/components/flat";
import { DiscordIcon } from "@/components/icons";

export const serversQuery = queryOptions({
  queryKey: ["discover"],
  queryFn: () => listServers(),
  staleTime: 30_000,
  refetchInterval: 30_000,
});
export const embedsQuery = queryOptions({
  queryKey: ["community-embeds"],
  queryFn: () => listEmbeds(),
  staleTime: 15_000,
  refetchInterval: 15_000,
});

export const Route = createFileRoute("/discover/")({
  head: () => ({
    meta: [
      { title: "Discover — rival" },
      {
        name: "description",
        content:
          "Find communities using rival and explore Discord embeds shared by their creators.",
      },
      { property: "og:title", content: "Discover — rival" },
      {
        property: "og:description",
        content: "Community servers and creator-made Discord messages, gathered in one place.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(serversQuery),
      context.queryClient.ensureQueryData(embedsQuery),
    ]),
  component: Discover,
});

function Discover() {
  const { data: servers } = useSuspenseQuery(serversQuery);
  const { data: embeds } = useSuspenseQuery(embedsQuery);
  const { data: session } = useQuery(sessionQuery);
  const [tab, setTab] = useState<"servers" | "scripts">("servers");
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [category, setCategory] = useState("");
  const [sort, setSort] = useState("members");
  const [filtering, setFiltering] = useState(false);
  const list = servers
    .filter(
      (l) =>
        `${l.name} ${l.description}`.toLowerCase().includes(q.toLowerCase()) &&
        (!category || l.tags?.includes(category)),
    )
    .sort((a, b) =>
      sort === "members"
        ? b.members - a.members
        : (Date.parse(b.created_at) || 0) - (Date.parse(a.created_at) || 0) || b.members - a.members,
    );
  const scripts = embeds.filter(
    (e) =>
      `${e.title} ${e.description} ${e.author_name}`.toLowerCase().includes(q.toLowerCase()) &&
      (!category || e.category === category),
  );
  const filters =
    tab === "scripts" ? [...EMBED_CATEGORIES] : [...new Set(servers.flatMap((s) => s.tags ?? []))];
  const counts = (tag: string) => tab === "servers" ? servers.filter((x) => x.tags?.includes(tag)).length : embeds.filter((e) => e.category === tag).length;
  const empty = (tab === "servers" ? list.length : scripts.length) === 0;
  return (
    <main className="g-wrap fl dv pt-10 pb-24 sm:pt-14">
      <FlatTop
        icon={Compass}
        title="Discover"
        lead="Every server rival is in, and messages made by people who use it."
      >
        <FlatSeg
          label="Listing type"
          value={tab}
          onChange={(t) => { setTab(t); setCategory(""); setAdding(false); }}
          items={[
            { id: "servers", label: "Servers", icon: Building2, count: servers.length },
            { id: "scripts", label: "Embeds", icon: Braces, count: embeds.length },
          ]}
        />
        <button type="button" className={adding ? "fl-btn fl-btn-dark" : "fl-btn"} onClick={() => setAdding(!adding)} aria-expanded={adding}>
          {adding ? <X /> : <Plus />}
          {adding ? "Close" : tab === "servers" ? "Add your details" : "Share an embed"}
        </button>
      </FlatTop>

      {adding && (
        <div className="dv-add-wrap">
          {tab === "servers" ? <AddServer onDone={() => setAdding(false)} /> : <ShareEmbed onDone={() => setAdding(false)} />}
        </div>
      )}

      <div className="dv-tools">
        <label className="fl-search">
          <Search aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tab === "servers" ? "Search communities" : "Search embeds"}
            aria-label="Search listings"
          />
          {q && <button type="button" className="fl-clear" aria-label="Clear the search" onClick={() => setQ("")}><X /></button>}
        </label>
        {filters.length > 0 && (
          <button type="button" className="dv-filter" data-on={category ? "" : undefined} aria-haspopup="dialog" onClick={() => setFiltering(true)}>
            <ListFilter aria-hidden />{category || "Filter"}
          </button>
        )}
        {tab === "servers" && (
          <label className="fl-select-wrap">
            <select aria-label="Sort listings" value={sort} onChange={(e) => setSort(e.target.value)} className="fl-select">
              <option value="members">Most members</option>
              <option value="newest">Recently listed</option>
            </select>
            <ChevronDown aria-hidden />
          </label>
        )}
      </div>
      {/* Tags in a sheet from the bottom (after greed's "Filter by tag", 2026-11-28), not a row of chips. */}
      <Sheet open={filtering} onClose={() => setFiltering(false)} label="Filter by tag" title="Filter by tag">
        <div className="gq-opts" role="listbox" aria-label="Tags">
          {[{ id: "", label: "Everything", n: tab === "servers" ? servers.length : embeds.length }, ...filters.map((tag) => ({ id: tag, label: tag, n: counts(tag) }))].map((t) => (
            <button key={t.id || "all"} type="button" role="option" aria-selected={category === t.id} data-on={category === t.id || undefined}
              onClick={() => { setCategory(t.id); setFiltering(false); }}>
              <span className="gq-tick" aria-hidden>{category === t.id && <Check />}</span>
              <Tag aria-hidden /><span className="gq-opt-name">{t.label}</span><span className="gq-opt-n">{t.n.toLocaleString()}</span>
            </button>
          ))}
        </div>
      </Sheet>
      {tab === "servers" ? (
        <div className="dv-grid">
          {list.map((l) => <ServerCard key={l.guild_id} l={l} />)}
        </div>
      ) : (
        <div className="dv-grid dv-grid-embeds">
          {scripts.map((embed) => (
            <EmbedListing key={embed.id} embed={embed} own={session?.user.id === embed.author_id} />
          ))}
        </div>
      )}
      {empty && (
        <Empty
          icon={tab === "servers" ? Building2 : Braces}
          title={q || category ? "Nothing matches yet" : tab === "servers" ? "No servers yet" : "No embeds yet"}
          text={q || category ? "Try another search or tag." : tab === "servers" ? "The server list couldn't be loaded. Try again in a moment." : "No embeds have been shared yet. Yours could start the collection."}
        />
      )}
    </main>
  );
}

/** One listed server: its banner (or a plain plum strip), icon, name, what it says about itself, members and tags. */
function ServerCard({ l }: { l: Awaited<ReturnType<typeof listServers>>[number] }) {
  return (
    <Link to="/discover/$serverId" params={{ serverId: l.guild_id }} className="fl-card dv-card">
      <div className="dv-banner" data-none={!l.banner || undefined}>
        {l.banner && <img src={l.banner} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
      </div>
      <div className="dv-body">
        <Icon src={l.icon} name={l.name} className="dv-icon" />
        <div className="dv-name"><h2>{l.name}</h2><ArrowUpRight aria-hidden /></div>
        {l.description && <p className="dv-desc">{l.description}</p>}
        <div className="dv-meta">
          <span className="dv-members"><Users aria-hidden />{fmt(l.members)} members</span>
          {l.tags?.slice(0, 3).map((tag) => <span key={tag} className="fl-tag">{tag}</span>)}
        </div>
      </div>
    </Link>
  );
}

function EmbedListing({ embed, own }: { embed: CommunityEmbed; own: boolean }) {
  const [copied, setCopied] = useState(false);
  const remove = useServerFn(deleteEmbed);
  const qc = useQueryClient();
  const code = JSON.stringify(embed.message, null, 2);
  return (
    <article className="fl-card dv-embed">
      <EmbedMessagePreview message={embed.message} />
      <div className="dv-embed-head">
        <h2>{embed.title}</h2>
        <span className="fl-tag">{embed.category}</span>
      </div>
      {embed.description && <p className="dv-desc">{embed.description}</p>}
      <details className="dv-json">
        <summary>Message JSON</summary>
        <pre>{code}</pre>
      </details>
      <div className="dv-embed-foot">
        <div className="dv-author">
          <img src={embed.author_avatar} alt="" />
          <div><b>{embed.author_name}</b><span>@{embed.author_username}</span></div>
        </div>
        <button
          type="button"
          className="fl-btn fl-btn-dark fl-btn-sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setCopied(true);
              setTimeout(() => setCopied(false), 1800);
            } catch {
              toast.error("Couldn't copy this message.");
            }
          }}
        >
          {copied ? <Check /> : <Copy />}
          {copied ? "Copied" : "Copy code"}
        </button>
      </div>
      {own && (
        <button
          type="button"
          className="dv-remove"
          onClick={async () => {
            try {
              await remove({ data: { id: embed.id } });
              await qc.invalidateQueries({ queryKey: ["community-embeds"] });
            } catch (e) {
              toast.error(e instanceof Error ? e.message : "Couldn't remove embed");
            }
          }}
        >
          <Trash2 /> Remove my embed
        </button>
      )}
    </article>
  );
}

/** Log in first: the same card wherever something needs a login. */
function LoginCard({ text }: { text: string }) {
  return (
    <div className="fl-card dv-login">
      <span className="fl-tile" aria-hidden><LogIn /></span>
      <p>{text}</p>
      <a href="/api/public/auth/login?next=%2Fdiscover" className="fl-btn"><DiscordIcon /> Log in with Discord</a>
    </div>
  );
}

function ShareEmbed({ onDone }: { onDone: () => void }) {
  const { data: session, isLoading } = useQuery(sessionQuery);
  const share = useServerFn(publishEmbed);
  const qc = useQueryClient();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<(typeof EMBED_CATEGORIES)[number]>("Welcome");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const parsed = (() => {
    try {
      return embedMessageSchema.safeParse(JSON.parse(code));
    } catch {
      return null;
    }
  })();
  if (isLoading) return <div className="fl-card dv-form"><p className="dv-muted">Loading your account…</p></div>;
  if (!session) return <LoginCard text="Log in with Discord to share an embed you made." />;
  return (
    <form
      className="fl-card dv-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!parsed?.success) return;
        setBusy(true);
        try {
          await share({ data: { title, description, category, message: parsed.data } });
          await qc.invalidateQueries({ queryKey: ["community-embeds"] });
          toast.success("Your embed is now shared");
          onDone();
        } catch (error) {
          toast.error(error instanceof Error ? error.message : "Couldn't share embed");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="dv-form-head"><h2>Share an embed</h2><p>Paste the message's JSON; it is checked and previewed before it goes up.</p></div>
      <div className="dv-form-row">
        <label className="fl-field dv-grow"><span>Name</span><input required maxLength={80} placeholder="Embed name" className="fl-input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label className="fl-field"><span>Category</span>
          <span className="fl-select-wrap">
            <select className="fl-select" value={category} onChange={(e) => { const value = EMBED_CATEGORIES.find((c) => c === e.target.value); if (value) setCategory(value); }}>
              {EMBED_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
            <ChevronDown aria-hidden />
          </span>
        </label>
      </div>
      <label className="fl-field"><span>About it</span><input maxLength={300} placeholder="A few words about your message" className="fl-input" value={description} onChange={(e) => setDescription(e.target.value)} /></label>
      <label className="fl-field"><span>Message JSON</span><textarea placeholder='{"content": "…", "embeds": [ … ]}' value={code} onChange={(e) => setCode(e.target.value)} className="fl-input fl-area dv-mono" spellCheck={false} /></label>
      {code && !parsed?.success && (
        <p role="alert" className="dv-error">
          {parsed && !parsed.success ? parsed.error.issues[0]?.message : "Enter valid Discord message JSON with an embeds array."}
        </p>
      )}
      {parsed?.success && <EmbedMessagePreview message={parsed.data} />}
      <div className="dv-form-foot">
        <button disabled={busy || !parsed?.success || !title.trim()} type="submit" className="fl-btn">{busy ? "Publishing…" : "Publish embed"}</button>
      </div>
    </form>
  );
}

export function Icon({
  src,
  name,
  className,
}: {
  src: string | null;
  name: string;
  className?: string;
}) {
  // A picture Discord no longer serves falls back to the server's initials instead of a broken box.
  const [broken, setBroken] = useState(false);
  return src && !broken ? (
    <img src={src} alt="" className={cn("object-cover", className)} onError={() => setBroken(true)} />
  ) : (
    <div className={cn("grid place-items-center bg-[#15171e] text-sm font-semibold text-white", className)}>
      {name.slice(0, 2)}
    </div>
  );
}

/** Listing a server: pick one of yours that has rival, its invite, a line about it and up to five tags. */
function AddServer({ onDone }: { onDone: () => void }) {
  const { data: session, isLoading } = useQuery(sessionQuery);
  const qc = useQueryClient();
  const add = useServerFn(addServer);
  const [id, setId] = useState("");
  const [invite, setInvite] = useState("");
  const [desc, setDesc] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tag, setTag] = useState("");
  const [busy, setBusy] = useState(false);
  if (isLoading) return <div className="fl-card dv-form"><p className="dv-muted">Loading your servers…</p></div>;
  if (!session) return <LoginCard text="Log in with Discord to list a server you manage." />;
  const guilds = (session.guilds as { id: string; name: string; icon: string | null; hasBot?: boolean }[]).filter((g) => g.hasBot);
  const inviteOk = /^(https?:\/\/)?(discord\.gg|discord\.com\/invite)\/[A-Za-z0-9-]{2,32}$/.test(invite.trim());
  const addTag = (raw: string) => {
    const t = raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 24);
    if (t && !tags.includes(t) && tags.length < 5) setTags([...tags, t]);
    setTag("");
  };
  const submit = async () => {
    setBusy(true);
    try {
      await add({ data: { id, invite: invite.trim(), description: desc, tags } });
      await qc.invalidateQueries({ queryKey: ["discover"] });
      toast.success("Your server is now on Discover");
      onDone();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add your server");
    } finally {
      setBusy(false);
    }
  };
  if (guilds.length === 0)
    return (
      <div className="fl-card dv-login">
        <span className="fl-tile" aria-hidden><Building2 /></span>
        <p>None of the servers you manage have rival yet. Add rival to one first, then list it here.</p>
        <Link to="/dashboard" className="fl-btn">Add rival to a server</Link>
      </div>
    );
  return (
    <form className="fl-card dv-form" onSubmit={(e) => { e.preventDefault(); if (id && inviteOk && !busy) void submit(); }}>
      <div className="dv-form-head"><h2>Add your details</h2><p>Every server with rival is already on Discover. Add a description, tags and an invite link so people can find and join yours. The name, icon, banner and member count come from Discord.</p></div>
      <div className="fl-label">Server</div>
      <div className="dv-pick" role="radiogroup" aria-label="Server">
        {guilds.map((g) => {
          const src = g.icon?.startsWith("http") ? g.icon : guildIcon(g.id, g.icon, 128);
          return (
            <button key={g.id} type="button" role="radio" aria-checked={id === g.id} data-on={id === g.id || undefined} onClick={() => setId(g.id)} className="dv-pick-row">
              <Icon src={src} name={g.name} className="dv-pick-icon" />
              <span>{g.name}</span>
              {id === g.id && <Check aria-hidden />}
            </button>
          );
        })}
      </div>
      <label className="fl-field"><span>Invite link</span>
        <span className="fl-input dv-prefixed"><Link2 aria-hidden /><input value={invite} onChange={(e) => setInvite(e.target.value)} placeholder="discord.gg/yourserver" autoCapitalize="none" spellCheck={false} /></span>
      </label>
      {invite && !inviteOk && <p className="dv-error">Use a discord.gg or discord.com/invite link.</p>}
      <label className="fl-field"><span>About your server <i>{desc.length}/300</i></span>
        <textarea value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={300} placeholder="Optional. Leave it empty to use the description on Discord." className="fl-input fl-area dv-short" />
      </label>
      <div className="fl-field"><span>Tags <i>{tags.length}/5</i></span>
        <div className="fl-input dv-taginput">
          {tags.map((t) => <button key={t} type="button" className="fl-tag dv-tag-x" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`Remove ${t}`}>{t}<X /></button>)}
          {tags.length < 5 && (
            <input
              value={tag}
              onChange={(e) => (/[,\s]$/.test(e.target.value) ? addTag(e.target.value) : setTag(e.target.value))}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTag(tag); } else if (e.key === "Backspace" && !tag && tags.length) setTags(tags.slice(0, -1)); }}
              onBlur={() => tag && addTag(tag)}
              placeholder={tags.length ? "" : "gaming, chill, art…"}
              aria-label="Add a tag"
            />
          )}
        </div>
      </div>
      <div className="dv-form-foot">
        <button type="button" className="fl-btn fl-btn-dark" onClick={onDone}>Cancel</button>
        <button type="submit" disabled={!id || !inviteOk || busy} className="fl-btn">{busy ? "Saving…" : "Save details"}</button>
      </div>
    </form>
  );
}
