import { PREMIUM_ON, cutDeep } from "@/lib/premium-switch";
import { SHOWCASE } from "./docs-extras";
import { BOUNTY_MORE, BOUNTY_PAGES } from "./docs-bounty";
export type Block =
  | { t: "p"; v: string }
  | { t: "h"; v: string }
  | { t: "ul"; v: string[] }
  | { t: "ol"; v: string[] }
  | { t: "code"; v: string }
  | { t: "qa"; v: [string, string][] }
  | { t: "tip"; v: string; tone?: "tip" | "warn" }
  | { t: "table"; head: string[]; rows: string[][] }
  | { t: "cards"; v: [string, string][] }
  | { t: "stats"; v: [string, string][] }
  | { t: "chat"; cmd: string; reply: string; title?: string };

export type DocPage = { slug: string; group: string; title: string; blurb: string; body: Block[] };

const RAW: DocPage[] = [
  {
    slug: "introduction",
    group: "Overview",
    title: "Introduction",
    blurb: "Set rival up in your server, then get the most out of it day to day.",
    body: [],
  },
  {
    slug: "getting-started",
    group: "Overview",
    title: "Getting started",
    blurb: "Add rival and get it running in under a minute.",
    body: [
      { t: "p", v: "Every command works with the prefix (default `,`) and as a slash command." },
      {
        t: "ol",
        v: [
          "Add rival with the invite link. Keep the permissions it asks for: moderation and logging need them.",
          "Move rival's role up. In Server Settings → Roles, drag rival above the roles it should manage. Discord never lets a bot act on anyone above it.",
          "Say hi. Run `,help` to browse every command by category, or open the dashboard to set things up without typing.",
        ],
      },
    ],
  },
  {
    slug: "dashboard",
    group: "Overview",
    title: "The dashboard",
    blurb: "Configure everything from your browser.",
    body: [
      { t: "p", v: "Open the dashboard and log in with Discord. You'll see every server where you have Manage Server. Pick one to get:" },
      {
        t: "ul",
        v: [
          "Overview: messages, reactions, voice time and your most active channels and members.",
          "Settings for every module: antinuke, join gate, VoiceMaster, welcome messages, leveling, logging and more.",
          "Commands: turn any command off, or limit it to certain channels or roles.",
          "Lists: hardbans, mod cases, tickets, giveaways, reaction roles, sticky messages and feeds.",
          "Shop and swear jar: your shop's items, settings and orders, and who swears most.",
          "Assistant: say what you want and rival sets it up. Pick which AI answers, with no limit on how much you use it.",
        ],
      },
      { t: "p", v: "Staff without Manage Server can use the dashboard too, if the server owner lets their role in: on the Dashboard access page, or with `,customise dashboard add @role` in Discord." },
    ],
  },
  {
    slug: "moderation",
    group: "Security Setup",
    title: "Moderation",
    blurb: "Cases, hardbans, purge and nuke.",
    body: [
      { t: "p", v: "Every action is logged as a numbered case, and members get a DM explaining why (you can turn that off in the dashboard under Moderation)." },
      { t: "h", v: "Hardbans" },
      { t: "p", v: "A hardban is a ban that sticks. If anyone unbans the person, rival bans them again immediately, and they're banned on sight if they ever rejoin. Only admins can place or lift one." },
      { t: "h", v: "Purge & nuke" },
      { t: "code", v: ",purge 50\n,purge 100 bots\n,purge 25 user @someone" },
      { t: "p", v: "Filters: bots, humans, links, invites, images, embeds, mentions, stickers, reactions, contains, startswith, endswith, user and more." },
    ],
  },
  {
    slug: "security",
    group: "Security Setup",
    title: "Security",
    blurb: "Nuke shield, antinuke, honeypot and join gate.",
    body: [
      { t: "h", v: "Nuke shield" },
      { t: "p", v: "On in every server from the moment rival joins. If someone deletes 5 channels or roles in a minute, makes 10 channels, removes 10 members, makes 5 webhooks or floods @everyone, rival stops them, deletes what they made and puts back what they deleted: channels with their permissions, roles, and people's roles. The owner gets a DM saying what happened. rival backs the server's layout up every few hours for this; `,antinuke restore` puts back anything a backup has that the server lost." },
      { t: "h", v: "Antinuke" },
      { t: "p", v: "`,antinuke setup` turns on 17 rules: channel and role deletes, creates and edits, dangerous permissions, bans, kicks, prunes, bots, webhooks, emojis, the server's name and icon, integrations, AutoMod and @everyone pings. Anyone who reaches a limit inside the time window is banned, kicked, quarantined or stripped of their roles; bots are always banned, and so is whoever added them. Dangerous permissions, server renames and added bots are undone on the spot. `,antinuke` opens the panel; exempt the bots you trust, and pick trusted admins with `,antinuke admin`." },
      { t: "h", v: "Honeypot" },
      { t: "p", v: "`,honeypot setup` creates a channel nobody should ever post in. Spam bots post everywhere, so anything that lands there is banned (or kicked or timed out; your choice)." },
      { t: "h", v: "Join gate" },
      { t: "p", v: "`,verification setup @Verified #verify` posts a verify button. New members only get the role after pressing it. Refuse brand-new alt accounts with a minimum account age in the dashboard." },
    ],
  },
  {
    slug: "voicemaster",
    group: "Server Configuration",
    title: "VoiceMaster",
    blurb: "Temporary voice channels members control.",
    body: [{ t: "p", v: "Members join Join to create and instantly get their own channel, which they control. It disappears when everyone leaves." }],
  },
  {
    slug: "tickets",
    group: "Server Configuration",
    title: "Tickets",
    blurb: "Private support channels with transcripts.",
    body: [
      {
        t: "ol",
        v: [
          "Run `,ticket setup Support` in the channel where the panel should go.",
          "Pick who answers: `,ticket support @Staff`.",
          "Optional topics: `,ticket topic add Billing`, and members choose one when they open a ticket.",
        ],
      },
      { t: "p", v: "Staff can `,ticket add @user`, `,ticket rename` and `,ticket close`. A transcript is saved when a ticket closes." },
      { t: "p", v: "ModMail works alongside tickets: run `,modmail setup @Staff` and members can DM rival to reach your staff, with no panel to find. A private channel opens for staff and replies go back by DM." },
    ],
  },
  {
    slug: "welcome",
    group: "Server Configuration",
    title: "Welcome messages",
    blurb: "Welcome, goodbye and boost messages.",
    body: [
      { t: "p", v: "Use these variables in any welcome, goodbye or boost message:" },
      { t: "code", v: "{user}  {user.name}  {user.avatar}\n{server}  {server.count}  {server.icon}" },
    ],
  },
  {
    slug: "leveling",
    group: "Server Configuration",
    title: "Leveling & rewards",
    blurb: "XP for chatting, roles for levels.",
    body: [{ t: "p", v: "Members earn XP as they chat. Add role rewards for any level from the dashboard or with `,level reward add`." }],
  },
  {
    slug: "roleplay",
    group: "Fun & Lookups",
    title: "Roleplay",
    blurb: "24 actions with anime GIFs.",
    body: [{ t: "p", v: 'rival keeps count ("mia has hugged rin 12 times"), and the other person gets a button to send it right back.' }],
  },
  {
    slug: "lookups",
    group: "Fun & Lookups",
    title: "Lookups & games",
    blurb: "Instagram, Roblox, TikTok, Last.fm and more.",
    body: [
      { t: "p", v: "Look up profiles on Instagram, Roblox, TikTok, GitHub, Fortnite, Snapchat, X and Last.fm right in chat." },
      { t: "h", v: "Free usernames" },
      { t: "p", v: "`,lookup 4` lists Discord usernames of that many characters that rival found free in the last 30 days, newest first, ten a page. Any length from 2 to 32. A name was free when rival checked; someone may have taken it since." },
      { t: "h", v: "Chat races" },
      { t: "p", v: "The first person to answer in the channel wins. One race per channel at a time." },
    ],
  },
  {
    slug: "faq",
    group: "Overview",
    title: "FAQ",
    blurb: "Common questions.",
    body: [
      {
        t: "qa",
        v: [
          ["rival can't ban or mute someone", "Its role has to be higher than theirs in Server Settings → Roles, and it needs the matching permission. It can never act on the server owner."],
          ["Slash commands aren't showing", "New or changed slash commands can take up to an hour to appear. Prefix commands work right away."],
          ["How do I turn a command off?", "In the dashboard: Commands for single commands, and Settings → Modules for whole groups."],
          ["Can I change the embed colour?", "Yes. Dashboard → Settings → Accent colour, or `,embedcolor #hex`."],
          ["Something's broken", "Come to the support server and tell us what you ran and what happened."],
        ],
      },
    ],
  },
];

/** Extra detail appended to each page (and extra pages). */
const MORE: Record<string, Block[]> = {
  introduction: [
    { t: "p", v: "rival is an all-in-one Discord bot: moderation, antinuke, antiraid, tickets, VoiceMaster, welcome messages, leveling, giveaways, starboard, Last.fm, lookups and hundreds of fun commands. Everything can be run from chat or set up from the dashboard." },
    { t: "h", v: "What you can do" },
    { t: "ul", v: ["Protect your server with antinuke, antiraid, honeypot channels and a join gate.", "Moderate with numbered cases, hardbans, jail, warns, timeouts and powerful purge filters.", "Run your community with tickets, ModMail, welcome/goodbye messages, reaction roles, sticky messages and vanity rewards.", "Have fun with leveling, giveaways, starboard, roleplay, chat races and Last.fm."] },
    { t: "h", v: "How commands work" },
    { t: "p", v: "Every command works with the prefix (`,` by default) and most also work as slash commands. Arguments in `<angle brackets>` are required, `[square brackets]` are optional." },
    { t: "code", v: ",help              → browse every category\n,help antinuke     → details for one command\n,prefix set !      → change the prefix" },
    { t: "p", v: "Use the sidebar to jump to a module, or search the full list on the Commands page." },
  ],
  "getting-started": [
    { t: "h", v: "Permissions rival needs" },
    { t: "ul", v: ["Manage Server: settings, webhooks and invites.", "Manage Roles: reaction roles, autoroles, jail and level rewards.", "Ban / Kick / Moderate Members: moderation and security punishments.", "Manage Channels: tickets, VoiceMaster, lockdowns.", "Manage Messages + Read History: purge, sticky messages, starboard."] },
    { t: "h", v: "Recommended first setup" },
    { t: "code", v: ",antinuke setup\n,antiraid enable\n,log moderation #mod-logs\n,welcome channel #welcome\n,welcome message Welcome {user} to {server}!" },
    { t: "p", v: "Run `,welcome test` to preview your message, and `,antinuke config` to check your limits." },
  ],
  dashboard: [
    { t: "h", v: "Who can use it" },
    { t: "p", v: "Anyone with Manage Server (or Administrator) in a server where rival is added. Permissions are re-checked against your current Discord roles every time you load a page, so removing someone's role removes their access instantly." },
    { t: "h", v: "Tips" },
    { t: "ul", v: ["Servers without rival show an Add button that invites it straight into that server.", "Changes made in chat show up in the dashboard and vice versa.", "Sign out from the menu to clear your session on shared computers."] },
  ],
  moderation: [
    { t: "h", v: "Core commands" },
    { t: "code", v: ",ban @user [reason]\n,kick @user [reason]\n,timeout @user 10m [reason]\n,warn @user <reason>\n,jail @user [reason]" },
    { t: "p", v: "Durations accept `s`, `m`, `h`, `d` and `w`, e.g. `30m`, `2h`, `7d`." },
    { t: "h", v: "Cases & history" },
    { t: "ul", v: ["`,history @user` lists every action taken against a member.", "`,case reason <id> <reason>` edits the reason on a case.", "`,case user <id>` shows who a case belongs to."] },
    { t: "h", v: "Jail" },
    { t: "p", v: "`,jail setup` creates a Jailed role and a #jail channel. Jailed members lose their roles and can only see #jail; `,unjail` gives everything back." },
    { t: "h", v: "Locking channels" },
    { t: "code", v: ",lock            → stop members talking here\n,lock hide       → hide this channel\n,lock all        → lock every channel (raid response)" },
  ],
  security: [
    { t: "h", v: "Antinuke setup" },
    { t: "code", v: ",antinuke setup\n,antinuke limit ban 3\n,antinuke window 60\n,antinuke punishment ban\n,antinuke whitelist @trusted" },
    { t: "ul", v: ["Only the server owner and antinuke admins can change these settings.", "Whitelisted users and bots are never punished. Keep this list short.", "`,antinuke logs #channel` posts every trigger with what happened and who did it."] },
    { t: "h", v: "Antiraid" },
    { t: "p", v: "Detects join floods and suspicious accounts." },
    { t: "code", v: ",antiraid enable\n,antiraid joins 10        → 10 joins in the window triggers it\n,antiraid age 7d          → flag accounts younger than 7 days\n,antiraid avatar on       → flag accounts with no avatar\n,antiraid action kick\n,antiraid end             → end an active raid lockdown" },
    { t: "h", v: "Automod" },
    { t: "p", v: "`,server automod` blocks invites, links, spam, mass mentions and custom words. Add words with `,server automod addword`, exempt staff with `,server automod exempt @Staff`, and choose a punishment with `,server automod action`." },
    { t: "h", v: "Honeypot options" },
    { t: "ul", v: ["`,honeypot action ban|kick|timeout` picks the punishment.", "`,honeypot age` only punishes accounts younger than a set age.", "`,honeypot counter` shows how many bots it has caught."] },
  ],
  voicemaster: [
    { t: "h", v: "Setup" },
    { t: "code", v: ",voicemaster setup\n,voicemaster defaultname {user}'s channel\n,voicemaster defaultlimit 5" },
    { t: "p", v: "Setup creates a category, a Join to create channel and an interface channel with buttons." },
    { t: "h", v: "What owners can do" },
    { t: "ul", v: ["Lock, unlock, hide or reveal their channel.", "Rename it and set a user limit.", "Permit or reject specific members.", "Claim the channel if the owner leaves.", "Transfer ownership to someone else."] },
    { t: "p", v: "`,voicemaster interface` reposts the button panel; `,voicemaster reset` removes everything." },
  ],
  tickets: [
    { t: "h", v: "Customising the panel" },
    { t: "code", v: ",ticket title Need help?\n,ticket description Press the button below.\n,ticket color #5865F2" },
    { t: "h", v: "Transcripts" },
    { t: "p", v: "Set `,ticket transcripts #ticket-logs` and every closed ticket is saved there, with who opened it, who closed it and the full conversation." },
    { t: "h", v: "ModMail" },
    { t: "p", v: "Members DM rival and a private channel opens for your staff, named after them. Their messages, pictures and files appear there, and whatever staff type is sent back to them by DM. If they share more than one ModMail server with rival, they pick which one first." },
    { t: "code", v: ",modmail setup @Staff            → makes a ModMail category and log channel and turns it on\n,modmail reply Thanks, checking now → reply (plain messages in the channel are sent too)\n// only staff see this             → a line starting // stays in the channel\n,modmail areply ...                → reply as \"Staff\" instead of your name\n,modmail snippetadd hi Hello!      → save a reply, then ,modmail snippet hi\n,modmail close in 2h resolved      → close later; it is cancelled if they write again\n,modmail close silent              → close without telling them" },
    { t: "ul", v: ["Closing DMs them the closing message and a transcript link on rival.cx, and logs it in your log channel.", "`,modmail contact @user` starts a conversation with someone; `,modmail history @user` lists their past ones.", "`,modmail block @user 7d spam` stops someone for a while or for good; `,modmail blocked` lists them.", "`,modmail claim`, `subscribe` (get pinged on each message), `move <category>`, `edit` and `delete` (your last reply).", "Settings: `,modmail set anonymous on`, `greeting`, `closing`, `staff @role`, `accountage 7`, `memberdays 1`, or the dashboard's Tickets page.", "`,ticket close` works in a ModMail channel too. On slash it is `/ticket modmail`."] },
  ],
  welcome: [
    { t: "h", v: "Setup" },
    { t: "code", v: ",welcome channel #welcome\n,welcome message Hey {user}, you're member #{server.count}!\n,welcome embed on\n,welcome test" },
    { t: "ul", v: ["`,welcome dm on` also sends the message in DMs.", "`,welcome autorole @Member` gives a role to everyone who joins.", "`,welcome variables` lists every variable you can use.", "Goodbye messages work the same way with `,goodbye`."] },
    { t: "h", v: "Using embeds" },
    { t: "p", v: "Build a message in the Embed builder, copy its code, and paste it after `,welcome message` to send a full embed with images and buttons." },
    { t: "h", v: "Ping on join" },
    { t: "p", v: "rival can mention each new member in the channels you pick (rules, roles, introductions) and delete the mention a few seconds later. They get the notification; the channel stays clean." },
    { t: "code", v: ",pingonjoin channel #rules #roles     → pick channels (name one again to take it off)\n,pingonjoin message {user} start here   → what it says ({user} is the ping)\n,pingonjoin delafter 3                 → seconds before it is deleted (off keeps it)\n,pingonjoin test                       → ping yourself to see it\n,pingonjoin variables                  → every variable you can use" },
    { t: "ul", v: ["Up to 10 channels.", "Only the new member is pinged: `@everyone` and role mentions in the message never ping.", "Bots that join are not pinged, and pings pause during a raid (more than 12 joins in 10 seconds).", "`,pingonjoin toggle` pauses it, `,pingonjoin config` shows the setup. On slash it is `/welcome pingonjoin`. The dashboard has it under New members."] },
  ],
  leveling: [
    { t: "h", v: "Commands" },
    { t: "code", v: ",leveling enable\n,leveling rate 1.5          → XP multiplier\n,leveling cooldown 60       → seconds between XP gains\n,leveling channel #levels\n,leveling message GG {user}, you hit level {level}!\n,leveling role 10 @Active" },
    { t: "ul", v: ["`,leveling stack on` keeps old reward roles; off removes them when a new one is given.", "`,leveling noxp #channel` stops XP in a channel (great for spam or bot channels).", "`,leveling setxp @user 500` and `,leveling reset` let admins fix numbers."] },
  ],
  roleplay: [
    { t: "p", v: "Actions include hug, kiss, pat, cuddle, slap, bite, poke, highfive, wave, feed, tickle and more. Mention someone to target them, e.g. `,hug @rin`." },
    { t: "p", v: "Admins can disable roleplay in any channel from the dashboard's Commands page." },
  ],
  lookups: [
    { t: "h", v: "Last.fm" },
    { t: "code", v: ",lastfm set yourname\n,lastfm nowplaying\n,lastfm topartists\n,lastfm whoknows <artist>" },
    { t: "p", v: "`whoknows` ranks everyone in the server who listens to an artist. `,lastfm cover` shows the album art of what you're playing." },
  ],
};

const EXTRA_PAGES: DocPage[] = [
  {
    slug: "logging", group: "Server Configuration", title: "Logging", blurb: "Send server events to channels.",
    body: [
      { t: "p", v: "Pick a channel for each kind of event. Logs include who did it, when, and a before/after where it makes sense." },
      { t: "code", v: ",log messages #message-logs\n,log members #join-logs\n,log moderation #mod-logs\n,log voice #voice-logs" },
      { t: "ul", v: ["messages: edits and deletes (with content).", "images: deleted attachments.", "members: joins, leaves, nickname and avatar changes.", "roles, channels, emojis, threads, webhooks, invites, server: changes to each.", "automod: everything automod blocks."] },
    ],
  },
  {
    slug: "giveaways", group: "Server Configuration", title: "Giveaways", blurb: "Run giveaways with requirements.",
    body: [
      { t: "code", v: ",giveaway start 1d 1 Nitro Classic\n,giveaway requirement role @Member\n,giveaway end <message>\n,giveaway reroll <message>" },
      { t: "ul", v: ["Members enter with a button (or a reaction with `,giveaway react`).", "Add requirements like a role or account age.", "`,giveaway entries` shows who entered; `,giveaway list` shows running giveaways.", "`,giveaway edit` changes the prize, winners or end time after it starts."] },
    ],
  },
  {
    slug: "roles", group: "Server Configuration", title: "Reaction roles & vanity", blurb: "Self-roles and status rewards.",
    body: [
      { t: "h", v: "Reaction roles" },
      { t: "code", v: ",reactionrole add <message link> 🎨 @Artist\n,reactionrole remove <message link> 🎨\n,reactionrole list" },
      { t: "h", v: "Vanity rewards" },
      { t: "p", v: "Reward members who put your server's vanity in their status." },
      { t: "code", v: ",vanity setup\n,vanity text /yourserver\n,vanity role @Supporter\n,vanity channel #thanks" },
      { t: "p", v: "The role is removed automatically if they take it out of their status. `,vanity check` shows everyone currently repping." },
    ],
  },
  {
    slug: "roblox-verification", group: "Server Configuration", title: "Roblox verification", blurb: "Roles and nicknames from Roblox groups.",
    body: [
      { t: "p", v: "Members link their Roblox account once and rival gives them roles and a nickname in every server that uses it, from the groups they are in and their rank in each. It works like RoWifi and Bloxlink." },
      { t: "h", v: "Linking an account" },
      { t: "ul", v: [
        "`/verify` (or `,verify`) gives a Link Account button. It opens rival.cx/verify, where you sign in with Discord and then with Roblox. Roblox only shares your user ID and public profile with rival, never your password.",
        "No Roblox sign-in? Press Use a code instead. rival gives you a few words to put in your Roblox profile's About; press Check and you are linked. You can take the words out afterwards.",
        "Up to 10 accounts. The first is your default; `,account default <username>` changes it, and `,account server <username>` uses a different one in just this server. `,account unlink <username>` removes one. The same is on rival.cx/verify.",
      ] },
      { t: "h", v: "Setting up a server" },
      { t: "code", v: ",binds verified @Verified\n,binds unverified @Unverified\n,binds rank 964829128 200-255 @Officer OF-9\n,binds group 964829128 @Member\n,binds guest 964829128 @Visitor\n,binds nickname {smart-name}" },
      { t: "p", v: "A rank bind covers one rank or a range (`20`, `1-10`) and can add a nickname prefix in brackets: `[OF-9] jearpabr8`. A group bind is anyone in the group, a guest bind is anyone not in it. `,binds view` lists them with their codes and `,binds remove <code>` takes one away. The dashboard's Roblox page does the same, with each group's ranks picked by name." },
      { t: "h", v: "A verify panel" },
      { t: "code", v: ",binds panel #verify\n,binds paneltext Nate's British Army | Welcome! Press **Link Account**, then **Update Roles**.\n,binds panelcolor #F7E03C\n,binds panelimage https://…/banner.png\n,binds panelhelp https://discord.com/channels/…" },
      { t: "p", v: "The panel is a message for your verify channel with your own title, text, colour and picture. **Link Account** opens rival.cx/verify for your server, **Update Roles** gives the person their roles (only they see the answer), and **Need help?** appears when you give it a link. Changing the text, colour or picture edits the posted panel. It's also on the dashboard under Roblox → Verify panel, with a preview." },
      { t: "h", v: "Items, badges and conditions" },
      { t: "code", v: ",binds asset 1365767 @Valk\n,binds pass 1234567 @VIP\n,binds badge 2124445684 @Graduate\n,binds custom @Officer IsInGroup(964829128) and GetRank(964829128) >= 50\n,binds prefix <code> OF-9\n,binds priority <code> 500" },
      { t: "p", v: "Item and gamepass binds give roles to people who own it, and badge binds to people who have the badge. Roblox only shows what someone owns when their inventory is public, so people with a private inventory are told to open it (badges are always visible). A link from roblox.com works in place of the ID." },
      { t: "p", v: "A custom bind gives its roles when its condition is true. When several binds with a prefix match, the one with the highest priority decides the nickname; `,binds prefix` and `,binds priority` change an existing bind." },
      { t: "table", head: ["In a condition", "Means"], rows: [
        ["IsInGroup(group)", "In the group, any rank"],
        ["GetRank(group)", "Their rank number in it (0 when not in it)"],
        ["HasRank(group, rank)", "Exactly that rank; HasRank(group, 10, 20) for a range"],
        ["HasAsset(id) / HasGamepass(id) / HasBadge(id)", "Owns the item or gamepass, has the badge"],
        ["HasRole(role ID)", "Has that Discord role here"],
        ["IsUser(Roblox ID)", "Is that Roblox account"],
        ["AccountAge", "Days since the Roblox account was made"],
        ["and, or, not, ( )", "Join checks; also == != > >= < <="],
      ] },
      { t: "h", v: "Deny list" },
      { t: "code", v: ",denylist user builderman alt account\n,denylist group 964829128 rival group\n,denylist custom AccountAge < 7 | brand-new account\n,denylist action kick\n,denylist view" },
      { t: "p", v: "People on the deny list get no roles here, only the unverified role. With `,denylist action kick` or `ban` they are also kicked or banned when they're updated (on join, with `/update` or update-all). `,binds logs #channel` posts those, and every update-all run, in a channel." },
      { t: "h", v: "Updating everyone" },
      { t: "p", v: "`,updateall` (or `/roblox updateall`) updates every member after you change binds; `,updateall @Role` only those with a role. rival goes one member at a time so Discord and Roblox keep up, shows how far it got, and anyone with Manage Server can press Stop. Three runs an hour. The dashboard's Binds tab has the same button." },
      { t: "table", head: ["In a nickname", "Becomes"], rows: [
        ["{roblox-username}", "The Roblox username"],
        ["{display-name}", "The Roblox display name"],
        ["{smart-name}", "Display name (@username), or just one if they are the same"],
        ["{roblox-id}", "The Roblox user ID"],
        ["{discord-name} / {discord-display}", "Their Discord username or display name"],
        ["{rank-name} / {group-name}", "The rank and group of the bind that won"],
        ["{prefix}", "The winning bind's prefix (put in front in brackets if you leave this out)"],
      ] },
      { t: "h", v: "Updating" },
      { t: "ul", v: [
        "`/update` gives someone the roles their account earns now and takes away the ones it no longer earns. rival only touches roles that one of the binds (or the verified and unverified roles) hands out.",
        "With auto update on (`,binds autoupdate on`), people are updated as they join.",
        "`,binds bypass @Role` leaves members with that role alone, and rival never changes the server owner's nickname.",
        "`,binds debug [member]` shows what an update would do and why: which bind chose the nickname, and any role rival can't give because it sits above rival's own role.",
      ] },
      { t: "tip", v: "rival needs Manage Roles and Manage Nicknames, and its role has to be above every role it gives out." },
    ],
  },
  {
    slug: "starboard", group: "Server Configuration", title: "Starboard & sticky", blurb: "Highlight messages, pin reminders.",
    body: [
      { t: "h", v: "Starboard" },
      { t: "code", v: ",starboard setup #starboard\n,starboard emoji ⭐\n,starboard threshold 3\n,starboard selfstar off" },
      { t: "p", v: "`,starboard top` shows the most starred messages, `,starboard stats` shows who gets starred most." },
      { t: "h", v: "Sticky messages" },
      { t: "p", v: "A sticky message reposts itself at the bottom of a channel so rules or info are always visible." },
      { t: "code", v: ",sticky channel #general\n,sticky title Read the rules\n,sticky embed on" },
    ],
  },
  {
    slug: "cinema", group: "Fun & Lookups", title: "Cinema", blurb: "Watch YouTube together, in sync.",
    body: [
      { t: "p", v: "`,cinema start` opens a watch party in the channel. Give it a YouTube link, or some words and pick from what rival finds. rival posts the cinema: the video on top with Watch, and under it everyone who pressed Join as a round picture of their avatar, side by side." },
      { t: "p", v: "Watch opens the cinema on rival.cx. Everyone sees the same second: press Take your seat, and if your player falls behind or is paused it catches up by itself." },
      { t: "h", v: "Hosting" },
      { t: "ul", v: [
        "Only the person who started it controls it: pause and play, back 10 seconds, forward 30, End. The buttons are on the message, and Host link gives you the same controls with a timeline on the website. Keep that link to yourself.",
        "`,cinema play <video>` changes what is showing, `,cinema seek 1:02:30` (or `+30`, `-10`) jumps, `,cinema pause`, `,cinema resume` and `,cinema end` do what they say.",
        "Anyone with Manage Server can end a cinema. One cinema per channel; it closes by itself after 12 hours without use.",
      ] },
      { t: "tip", v: "YouTube only. Netflix, Disney+, Prime Video and the other paid services lock their films to their own apps, so no bot can show them in a watch party. Some YouTube videos can only be played on YouTube itself (their owner turned it off, or they are age-restricted); rival says so and leaves them out of searches." },
    ],
  },
  {
    slug: "utility", group: "Fun & Lookups", title: "Utility", blurb: "Tags, reminders, AFK, snipe.",
    body: [
      { t: "ul", v: ["`,tag create <name> <text>` saves a reply anyone can recall with `,tag <name>`.", "`,remind 2h take a break` DMs you later; `,remind list` shows pending reminders.", "`,afk [reason]` tells anyone who pings you that you're away.", "`,snipe` shows the last deleted message in the channel.", "`,server autoresponder add` makes rival reply to trigger words automatically."] },
    ],
  },
];

export const DOC_GROUPS = ["Overview", "Security Setup", "Server Configuration", "Fun & Lookups", "Premium", "Developers", "Resources"] as const;

/** Pages ordered by sidebar group so prev/next follows the sidebar. */
const ORDER_HINT = ["introduction", "how-bounty-works", "getting-started", "using-commands", "dashboard", "faq"];
const rank = (d: DocPage, i: number) => {
  const g = DOC_GROUPS.indexOf(d.group as (typeof DOC_GROUPS)[number]);
  const h = ORDER_HINT.indexOf(d.slug);
  return (g < 0 ? 99 : g) * 10_000 + (h >= 0 ? h : 100 + i);
};
/**
 * While Premium is off (src/lib/premium-switch.ts) the docs do not name it: its own page and the refunds page are
 * left out, the pages that sat in its group move to "Fun & Lookups", a Free / Premium table keeps only what everyone
 * now gets (the Premium column, under "You get"), and any other line naming it is cut.
 */
function withoutPremium(d: DocPage): DocPage | null {
  if (PREMIUM_ON) return d;
  if (d.slug === "premium" || d.slug === "refunds") return null;
  const body = d.body.map((b): Block => {
    if (b.t !== "table") return b;
    const paid = b.head.findIndex((h) => /^premium$/i.test(h));
    const free = b.head.findIndex((h) => /^free$/i.test(h));
    if (paid < 0 || free < 0) return b;
    return { ...b, head: b.head.filter((_h, i) => i !== free).map((h) => (/^premium$/i.test(h) ? "You get" : h)), rows: b.rows.map((r) => r.filter((_c, i) => i !== free)) };
  });
  return cutDeep({ ...d, group: d.group === "Premium" ? "Fun & Lookups" : d.group, body });
}
export const DOCS: DocPage[] = [...RAW, ...EXTRA_PAGES, ...BOUNTY_PAGES]
  .map(withoutPremium).filter((d): d is DocPage => d !== null)
  .map((d, i) => ({ d: { ...d, body: [...d.body, ...(MORE[d.slug] ?? []), ...(BOUNTY_MORE[d.slug] ?? []), ...(SHOWCASE[d.slug] ?? [])] }, r: rank(d, i) }))
  .sort((a, b) => a.r - b.r)
  .map((x) => x.d);
