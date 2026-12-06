import type { Block } from "./docs";

/** Widgets, comparisons and mini-FAQs shown at the end of each docs tab. */
export const SHOWCASE: Record<string, Block[]> = {
  introduction: [
    { t: "stats", v: [["2,100+", "commands"], ["18", "categories"], ["1", "dashboard"], ["24/7", "uptime goal"]] },
    { t: "h", v: "Slash or prefix?" },
    { t: "table", head: ["", "Slash `/`", "Prefix `,`"], rows: [["Autocomplete", "Yes", "No"], ["Speed to type", "Slower", "Faster"], ["Aliases", "No", "Yes"], ["Appears instantly after updates", "Up to an hour", "Instantly"]] },
    { t: "qa", v: [["Is rival free?", "Yes. Every command is free."], ["Can I use it in DMs?", "Lookups and fun commands work anywhere if you add rival to your account."]] },
  ],
  "getting-started": [
    { t: "cards", v: [["1. Invite", "Add rival and keep the permissions it asks for."], ["2. Move its role", "Drag the rival role above the roles it should manage."], ["3. Protect", "Run `,antinuke setup` before anything else."], ["4. Personalise", "Welcome messages, logs and levels next."]] },
    { t: "tip", v: "Run `,help <command>` on anything to see its arguments, aliases and required permissions." },
    { t: "chat", cmd: ",prefix set !", reply: "Prefix updated to `!` for this server." },
    { t: "qa", v: [["rival isn't replying", "Check it can see and send messages in the channel, and that you're using the right prefix (`@rival prefix` tells you)."], ["Do I need Administrator?", "No. The listed permissions are enough."]] },
  ],
  dashboard: [
    { t: "cards", v: [["Overview", "Live member, message and channel stats."], ["Modules", "Turn whole features on or off."], ["Bot profile", "Preview and edit how rival looks."], ["Setup guide", "Five steps to a fully configured server."]] },
    { t: "table", head: ["Task", "Chat", "Dashboard"], rows: [["Bulk settings", "Many commands", "One page"], ["Quick fixes", "Fastest", "Fine"], ["See everything at once", "No", "Yes"]] },
    { t: "qa", v: [["My server isn't listed", "You need Manage Server there. Sign out and back in after getting the role."]] },
  ],
  moderation: [
    { t: "chat", cmd: ",timeout @spammer 30m spamming links", title: "Member timed out", reply: "**spammer** was timed out for 30 minutes · Case #128" },
    { t: "table", head: ["Action", "Leaves server", "Can rejoin", "Reversible"], rows: [["Warn", "No", "—", "`,warn remove`"], ["Timeout", "No", "—", "`,untimeout`"], ["Kick", "Yes", "Yes", "—"], ["Ban", "Yes", "No", "`,unban`"], ["Jail", "No", "—", "`,unjail`"]] },
    { t: "tip", v: "rival can never act on someone whose top role is equal to or higher than its own.", tone: "warn" },
    { t: "qa", v: [["Can I add a reason later?", "Yes, `,case reason <id> <reason>`."], ["Do warnings expire?", "No, they stay in `,history` until removed."]] },
  ],
  security: [
    { t: "stats", v: [["3", "layers: antinuke, antiraid, join gate"], ["<1s", "typical response"]] },
    { t: "table", head: ["Feature", "Stops", "Best for"], rows: [["Antinuke", "Rogue admins deleting or mass banning", "Every server"], ["Antiraid", "Bursts of new accounts joining", "Public servers"], ["Join gate", "Young or default-avatar accounts", "Servers that get bot raids"], ["Honeypot", "Self-bots typing in a bait channel", "Large communities"]] },
    { t: "tip", v: "Whitelist your trusted admins and other bots first, so antinuke doesn't punish legitimate actions." },
    { t: "qa", v: [["Will antinuke punish the owner?", "Never. The owner is always trusted."], ["What punishment is used?", "You choose: strip roles, kick or ban."]] },
  ],
  voicemaster: [
    { t: "cards", v: [["Join to create", "Joining the hub makes a room you own."], ["Panel buttons", "Lock, hide, rename, limit and more."], ["Auto cleanup", "Empty rooms are deleted for you."], ["Transfer", "Hand the room to someone else when you leave."]] },
    { t: "code", v: ",voicemaster setup" },
    { t: "table", head: ["Button", "What it does"], rows: [["Lock / Unlock", "Stop or allow new people joining"], ["Ghost / Reveal", "Hide or show the room"], ["Claim", "Take over a room whose owner left"], ["Rename / Limit", "Change name or member cap"], ["Permit / Reject", "Allow or remove a specific member"], ["Transfer", "Give ownership away"]] },
    { t: "qa", v: [["Rooms aren't being made", "rival needs Manage Channels and Move Members in the VoiceMaster category."], ["Can I set a default name?", "Yes, from the dashboard VoiceMaster page."]] },
  ],
  tickets: [
    { t: "chat", cmd: ",ticket setup Support", title: "Support", reply: "Pick an option below and a private channel opens for you." },
    { t: "cards", v: [["Topics", "Members pick a reason when opening."], ["Staff roles", "Only chosen roles see tickets."], ["Transcripts", "Saved automatically on close."], ["Rename & add", "Pull others in or retitle a ticket."]] },
    { t: "tip", v: "Put the panel in a channel members can read but not type in, so it never gets buried." },
    { t: "cards", v: [["ModMail", "Members DM rival and a staff channel opens."], ["Replies by DM", "Staff type in the channel, rival sends it."], ["Anonymous", "Reply as Staff instead of your name."], ["Saved replies", "Snippets for the answers you give every day."]] },
    { t: "qa", v: [["Where do transcripts go?", "To your ticket log channel, set from the dashboard."], ["Can members open more than one?", "One at a time per member by default."], ["Do I need a panel for ModMail?", "No. Run ,modmail setup and members just DM rival."]] },
  ],
  welcome: [
    { t: "table", head: ["Variable", "Becomes"], rows: [["{user}", "Mentions the member"], ["{user.name}", "Their username"], ["{server}", "Server name"], ["{server.count}", "Member count"]] },
    { t: "chat", cmd: ",welcome test", title: "Welcome!", reply: "Welcome @hesis to rival — you're member #1,204." },
    { t: "qa", v: [["Can I send a DM instead?", "Yes, set the channel to DM in the welcome settings."]] },
  ],
  leveling: [
    { t: "stats", v: [["15–25", "XP per message"], ["60s", "cooldown"]] },
    { t: "chat", cmd: ",rank", title: "hesis · Level 42", reply: "128.6K XP · #1 on the server" },
    { t: "table", head: ["Setting", "Default"], rows: [["XP per message", "15–25"], ["Voice XP", "Off"], ["Level-up message", "Same channel"], ["Stack rewards", "Yes"]] },
    { t: "qa", v: [["Can I stop XP in a channel?", "Yes, add it to ignored channels from the dashboard."]] },
  ],
  roleplay: [
    { t: "cards", v: [["Actions", "Hug, pat, highfive and more with GIFs."], ["Counters", "See how many times you've hugged someone."], ["Marriage", "Propose, marry and divorce."], ["Safe", "No NSFW actions."]] },
    { t: "chat", cmd: ",hug @bane", reply: "**hesis** hugs **bane**! That's their 12th hug." },
  ],
  lookups: [
    { t: "table", head: ["Platform", "Example"], rows: [["Last.fm", "`,fm`"], ["Discord", "`,userinfo @user`"], ["Server", "`,serverinfo`"], ["Avatar", "`,avatar @user`"]] },
    { t: "tip", v: "Link Last.fm once with `,fm set <username>` and every music command works without typing it again." },
  ],
  faq: [
    { t: "tip", v: "Still stuck? The support server is the fastest way to get help from the team." },
  ],
  logging: [
    { t: "table", head: ["Type", "Logs"], rows: [["Moderation", "Bans, kicks, timeouts, warns"], ["Messages", "Edits and deletes"], ["Members", "Joins, leaves, nickname changes"], ["Roles & channels", "Created, deleted, edited"]] },
    { t: "tip", v: "Use separate channels for messages and moderation so important actions don't get lost." },
    { t: "qa", v: [["Can I ignore a channel?", "Yes, ignored channels never send message logs."]] },
  ],
  giveaways: [
    { t: "chat", cmd: ",giveaway start 1d 1w Nitro", title: "🎉 Nitro", reply: "React to enter · Ends in 1 day · 1 winner" },
    { t: "table", head: ["Command", "Use"], rows: [["start", "Begin a giveaway"], ["end", "Finish early"], ["reroll", "Pick a new winner"], ["list", "See running giveaways"]] },
    { t: "qa", v: [["Can I require a role?", "Yes, add role requirements when starting."]] },
  ],
  roles: [
    { t: "table", head: ["Type", "How members get it"], rows: [["Reaction role", "Click an emoji or button"], ["Autorole", "On join"], ["Vanity role", "Having your invite in their status"]] },
    { t: "tip", v: "rival's role must be above any role it hands out.", tone: "warn" },
  ],
  starboard: [
    { t: "stats", v: [["3", "default stars to post"], ["∞", "sticky messages"]] },
    { t: "table", head: ["", "Starboard", "Sticky"], rows: [["Triggered by", "Reactions", "New messages"], ["Purpose", "Highlight the best posts", "Keep rules visible"]] },
  ],
  utility: [
    { t: "cards", v: [["Tags", "Saved replies anyone can recall."], ["Reminders", "DMs at the time you pick."], ["AFK", "Auto-reply when you're pinged."], ["Snipe", "See the last deleted message."]] },
    { t: "chat", cmd: ",remind 2h take a break", reply: "Okay, I'll remind you in 2 hours." },
  ],
};
