// Pieces shared by the support pages: avatars, tags, the screenshot picker, the toast and the lightbox.
import { Bug, CheckCircle2, CircleHelp, CreditCard, ImagePlus, Lightbulb, Lock, MessageSquare, Pin, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { uploadSupportImage, type SupportCategory, type ThreadStatus } from "@/lib/support.functions";

export const CATEGORY_META: Record<SupportCategory, { label: string; icon: typeof Bug }> = {
  question: { label: "Question", icon: CircleHelp },
  bug: { label: "Bug report", icon: Bug },
  feature: { label: "Feature request", icon: Lightbulb },
  billing: { label: "Billing", icon: CreditCard },
  other: { label: "Other", icon: MessageSquare },
};

export function Avatar({ src, name, size = 40 }: { src: string | null; name: string; size?: number }) {
  return src
    ? <img src={src} alt="" className="dx-avatar" style={{ width: size, height: size }} loading="lazy" />
    : <span className="dx-avatar grid place-items-center font-bold text-[var(--dx-text)]" style={{ width: size, height: size, fontSize: size * 0.4 }}>{name.slice(0, 1).toUpperCase()}</span>;
}

export function ThreadTags({ category, status, pinned }: { category: SupportCategory; status: ThreadStatus; pinned: boolean }) {
  const C = CATEGORY_META[category] ?? CATEGORY_META.other;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {pinned && <span className="dx-tag" data-tone="accent"><Pin /> Pinned</span>}
      {status === "answered" && <span className="dx-tag" data-tone="ok"><CheckCircle2 /> Answered</span>}
      {status === "closed" && <span className="dx-tag" data-tone="mute"><Lock /> Closed</span>}
      <span className="dx-tag"><C.icon /> {C.label}</span>
    </span>
  );
}

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((m: string) => {
    setMsg(m);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(null), 2800);
  }, []);
  const node: ReactNode = msg ? <div key={msg} className="dx-toast" role="status">{msg}</div> : null;
  return { show, node };
}

export function Lightbox({ src, onClose }: { src: string | null; onClose: () => void }) {
  useEffect(() => {
    if (!src) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [src, onClose]);
  if (!src) return null;
  return (
    <div className="dx-lightbox" onClick={onClose} role="dialog" aria-label="Image">
      <button type="button" className="dx-icon-btn absolute top-4 right-4 !text-white" aria-label="Close"><X /></button>
      <img src={src} alt="" />
    </div>
  );
}

const toBase64 = (f: File) => new Promise<string>((ok, bad) => {
  const r = new FileReader();
  r.onload = () => ok(String(r.result).split(",")[1] ?? "");
  r.onerror = () => bad(r.error);
  r.readAsDataURL(f);
});

/** Up to 4 screenshots: pick or paste, uploaded straight away, shown as removable thumbnails. */
export function ShotPicker({ value, onChange, onError }: { value: string[]; onChange: (v: string[]) => void; onError: (m: string) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(0);
  const add = async (files: File[]) => {
    const room = 4 - value.length;
    const list = files.filter((f) => f.type.startsWith("image/")).slice(0, room);
    if (!list.length) { if (files.length) onError(room ? "Only images can be attached." : "Up to 4 images."); return; }
    setBusy((b) => b + list.length);
    const urls: string[] = [];
    for (const f of list) {
      try {
        if (f.size > 4 * 1024 * 1024) throw new Error("Images can be up to 4 MB.");
        const type = f.type as "image/png" | "image/jpeg" | "image/gif" | "image/webp";
        if (!["image/png", "image/jpeg", "image/gif", "image/webp"].includes(type)) throw new Error("Use PNG, JPEG, GIF or WebP images.");
        const { url } = await uploadSupportImage({ data: { type, data: await toBase64(f) } });
        urls.push(url);
      } catch (e) {
        onError(errText(e, "That image didn't upload."));
      } finally {
        setBusy((b) => b - 1);
      }
    }
    if (urls.length) onChange([...value, ...urls].slice(0, 4));
  };
  useEffect(() => {
    const paste = (e: ClipboardEvent) => {
      const files = [...(e.clipboardData?.files ?? [])];
      if (files.some((f) => f.type.startsWith("image/"))) { e.preventDefault(); void add(files); }
    };
    window.addEventListener("paste", paste);
    return () => window.removeEventListener("paste", paste);
  });
  return (
    <div className="flex flex-wrap items-center gap-2">
      {value.map((u) => (
        <span key={u} className="dx-in relative">
          <img src={u} alt="" className="h-16 w-24 rounded-lg border border-[var(--dx-line)] object-cover" />
          <button type="button" aria-label="Remove image" onClick={() => onChange(value.filter((x) => x !== u))} className="absolute -top-2 -right-2 grid size-6 place-items-center rounded-full bg-[var(--dx-bad)] text-white shadow"><X className="size-3.5" /></button>
        </span>
      ))}
      {Array.from({ length: busy }, (_, i) => <span key={`b${i}`} className="dx-skel h-16 w-24" />)}
      {value.length + busy < 4 && (
        <button type="button" className="dx-btn dx-btn-ghost !h-10" onClick={() => input.current?.click()}><ImagePlus /> {value.length ? "Add more" : "Add screenshots"}</button>
      )}
      <input ref={input} type="file" accept="image/png,image/jpeg,image/gif,image/webp" multiple hidden onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ""; }} />
    </div>
  );
}

/** A readable message from a server function error (validation errors arrive as a JSON list). */
export function errText(e: unknown, fallback = "Something went wrong. Try again."): string {
  const m = e instanceof Error ? e.message : typeof e === "string" ? e : "";
  if (!m) return fallback;
  try {
    const j = JSON.parse(m) as { message?: string }[];
    if (Array.isArray(j) && j[0]?.message) return j[0].message;
  } catch { /* plain text */ }
  return m.length > 200 ? fallback : m;
}
