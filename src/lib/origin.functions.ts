import { createServerFn } from "@tanstack/react-start";
import { getRequestHost, getRequestProtocol } from "@tanstack/react-start/server";

/** Absolute site origin, so link previews (Discord, etc.) get a full image URL. */
export const getSiteOrigin = createServerFn({ method: "GET" }).handler(async () => {
  const host = getRequestHost({ xForwardedHost: true });
  const proto = getRequestProtocol({ xForwardedProto: true });
  return `${proto === "http" && !host.startsWith("localhost") ? "https" : proto}://${host}`;
});
