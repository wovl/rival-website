import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

/** Keeps overlays viewport-fixed even inside animated page containers. */
export function OverlayPortal({ children }: { children: ReactNode }) {
  const [container, setContainer] = useState<HTMLElement | null>(null);

  useEffect(() => setContainer(document.body), []);

  return container ? createPortal(children, container) : null;
}
