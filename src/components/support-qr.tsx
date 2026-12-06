import { SUPPORT_URL } from "@/lib/site";

/**
 * The support server's QR code with a line and a link (hesis, 19:59 on 2026-12-03: "make the cat pop-in disappear,
 * put the QR code in the docs and at the bottom of the homepage"). The picture is his (public/images/brand/support-qr.png,
 * it opens discord.gg/rivalbot); on a phone, where scanning your own screen doesn't work, the card itself is the link.
 */
export function SupportQr({ className }: { className?: string }) {
  return (
    <a href={SUPPORT_URL} target="_blank" rel="noreferrer" className={className ? `sq ${className}` : "sq"} aria-label="Join rival's support server">
      <img src="/images/brand/support-qr.png?v=3" alt="QR code for rival's support server" width={132} height={132} loading="lazy" />
      <span className="sq-words">
        <b>Need a hand?</b>
        <span>Scan to join the support server, or tap here.</span>
      </span>
    </a>
  );
}
