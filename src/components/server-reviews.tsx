import { Reveal } from "@/components/reveal";

/**
 * A few words from rival's owner, under the reviews. His own message, with the grammar tidied at his request.
 */
const OWNER_NOTE = "Rival has been a passion project for me, and I feel spoilt by it. We wouldn’t have the motivation to make rival without the community’s support, and without people being so passionate about something that doesn’t benefit them. Truly, forever thankful.";

/**
 * Drawn as a card in the site's flat look since 18:02 on 2026-11-23 (hesis, from a screenshot of the old
 * centred grey quote: "update this, it's outdated"): his picture, name and an Owner tag on top, his words under.
 */
export function OwnerNote() {
  return (
    <Reveal as="figure" className="rw-owner">
      <figcaption className="rw-owner-by">
        <img src="/images/pfp-hesis.jpg" alt="" loading="lazy" decoding="async" />
        <span><b>hesis</b><i>Owner</i></span>
      </figcaption>
      <blockquote className="rw-owner-text">{OWNER_NOTE}</blockquote>
    </Reveal>
  );
}
