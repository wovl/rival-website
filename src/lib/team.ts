/** Team shown on the home page. Placeholders stay until real names and pictures arrive. */
export type TeamMember = { name: string; username: string; role: string; img: string; href: string };

export const TEAM: TeamMember[] = [
  { name: "hesis", username: "h3sis", role: "Owner", img: "/images/pfp-hesis.jpg", href: "https://hesis.app" },
  { name: "bane", username: "ba4ne", role: "Admin", img: "/images/pfp-bane.jpg", href: "https://larping.lol" },
];

/**
 * The rival team, as the dashboard's member list shows it: owner, then developers, admins and mods.
 *
 * `id` is the person's Discord ID. With one, their profile (picture, display name, username, banner)
 * is read live from Discord on the server (src/lib/team.functions.ts). Without one, the list shows
 * `name` and `img` from here, so adding someone's ID later is the only change their entry needs.
 */
export type StaffRole = "owner" | "developer" | "admin" | "mod";
export type StaffMember = { name: string; role: StaffRole; id?: string; username?: string; img?: string; href?: string };

export const STAFF_ROLES: { role: StaffRole; label: string }[] = [
  { role: "owner", label: "Owner" },
  { role: "developer", label: "Developer" },
  { role: "admin", label: "Admin" },
  { role: "mod", label: "Mod" },
];

export const STAFF: StaffMember[] = [
  { name: "hesis", role: "owner", username: "h3sis", img: "/images/pfp-hesis.jpg", href: "https://hesis.app" },
  { name: "woke", role: "developer" },
  { name: "aviat", role: "developer" },
  { name: "arc", role: "developer" },
  { name: "Sean", role: "developer", id: "1448344807893369007", img: "/images/pfp-sean.jpg" },
  { name: "bane", role: "admin", username: "ba4ne", img: "/images/pfp-bane.jpg", href: "https://larping.lol" },
  { name: "casqer", role: "admin" },
  { name: "Alvich", role: "admin" },
  { name: "strxu", role: "admin" },
];
