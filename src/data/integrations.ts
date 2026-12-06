import {
  siApplemusic,
  siFortnite,
  siGenius,
  siGithub,
  siInstagram,
  siKick,
  siLastdotfm,
  siPinterest,
  siReddit,
  siRoblox,
  siSnapchat,
  siSoundcloud,
  siSpotify,
  siTelegram,
  siTiktok,
  siTwitch,
  siValorant,
  siX,
  siYoutube,
  type SimpleIcon,
} from "simple-icons";

export type Integration = {
  name: string;
  icon: SimpleIcon;
  /** Card tint + highlight colour (brand colour, lightened for dark-on-dark logos). */
  tint: string;
  /** Text with **highlighted** fragments. */
  text: string;
};

export const INTEGRATIONS: Integration[] = [
  { name: "YouTube", icon: siYoutube, tint: "#ff3b30", text: "Look up **channels**, **videos**, **playlists**, and **comments** without leaving chat." },
  { name: "Spotify", icon: siSpotify, tint: "#1ed760", text: "Look up any **Spotify track**, **album** or **artist**, straight into your channel." },
  { name: "TikTok", icon: siTiktok, tint: "#25f4ee", text: "**Download** TikToks, read **comments** and pull full **transcripts**." },
  { name: "Instagram", icon: siInstagram, tint: "#ff3d8b", text: "Profiles, **posts**, **reels** and **downloads** from any public account." },
  { name: "Roblox", icon: siRoblox, tint: "#ffffff", text: "**Verification** with roles from groups and ranks, plus profiles, **avatars**, **friends**, **badges** and game history." },
  { name: "Last.fm", icon: siLastdotfm, tint: "#ff3b2f", text: "**Now playing**, **crowns**, **collages** and **16 commands** for your scrobbles." },
  { name: "X", icon: siX, tint: "#ffffff", text: "Look up **users** and set up **live feeds** for any account." },
  { name: "Twitch", icon: siTwitch, tint: "#a970ff", text: "**Clips**, **profiles**, **videos** and **live alerts** for your favourite streamers." },
  { name: "SoundCloud", icon: siSoundcloud, tint: "#ff7a1a", text: "Search **artists** and **tracks** on SoundCloud." },
  { name: "Pinterest", icon: siPinterest, tint: "#ff3b4e", text: "Browse **pins**, **boards** and live **feeds** from Pinterest." },
  { name: "Reddit", icon: siReddit, tint: "#ff6a2b", text: "**Posts**, **subreddits** and **search** across all of Reddit." },
  { name: "Apple Music", icon: siApplemusic, tint: "#ff4e6a", text: "**Tracks**, **albums** and **artists** from Apple Music." },
  { name: "Genius", icon: siGenius, tint: "#fff36b", text: "Full **lyrics**, **songs** and **artists** from Genius." },
  { name: "Snapchat", icon: siSnapchat, tint: "#fffc00", text: "Look up **profiles** and **Spotlight** videos." },
  { name: "GitHub", icon: siGithub, tint: "#ffffff", text: "**Repos**, **activity** and **trending** projects." },
  { name: "Fortnite", icon: siFortnite, tint: "#4fb3ff", text: "Item **shop**, player **stats**, the **map** and **news**." },
  { name: "Valorant", icon: siValorant, tint: "#ff4655", text: "**Accounts**, **MMR** and full **match history**." },
  { name: "Telegram", icon: siTelegram, tint: "#2aabee", text: "Look up **channels** and their latest **posts**." },
  { name: "Kick", icon: siKick, tint: "#53fc19", text: "Look up **Kick** streamers and their channels." },
];
