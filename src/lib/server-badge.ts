export function serverBadge(server: { discoverable?: boolean; boosted?: boolean; community?: boolean }) {
  if (server.discoverable) return "discoverable";
  if (server.boosted) return "boosted";
  if (server.community) return "community";
  return null;
}