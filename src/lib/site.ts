export const CLIENT_ID = "1551012019828691006";
export const INVITE_URL = `https://discord.com/oauth2/authorize?client_id=${CLIENT_ID}&scope=bot%20applications.commands&permissions=8&integration_type=0`;
export const USER_INSTALL_URL = `https://discord.com/oauth2/authorize?client_id=${CLIENT_ID}&scope=applications.commands&integration_type=1`;
export const SUPPORT_URL = "https://discord.gg/rivalbot";
export const PREFIX = ",";

/** Discord's own default picture for an account without one, the way Discord picks it from the ID. */
export function defaultAvatar(id: string | null | undefined) {
  let n = 0;
  try { n = id && /^\d{15,22}$/.test(id) ? Number((BigInt(id) >> 22n) % 6n) : 0; } catch { n = 0; }
  return `https://cdn.discordapp.com/embed/avatars/${n}.png`;
}

export function fmt(n: number | null | undefined) {
  return typeof n === "number" ? n.toLocaleString("en-US") : "—";
}

export function guildIcon(id: string, icon: string | null, size = 64) {
  return icon ? `https://cdn.discordapp.com/icons/${id}/${icon}.png?size=${size}` : null;
}

/** A server's banner. Animated ones (their hash starts with "a_") are served as a GIF. */
export function guildBanner(id: string, banner: string | null | undefined, size = 512) {
  return banner ? `https://cdn.discordapp.com/banners/${id}/${banner}.${banner.startsWith("a_") ? "gif" : "webp"}?size=${size}` : null;
}
