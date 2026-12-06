import { PREMIUM_ON, cutDeep } from "@/lib/premium-switch";
/**
 * rival's Terms of Service and Privacy Policy (hesis, 2026-11-26: "make a policy and tos page on the website, for
 * the bot"). Shown at /terms and /privacy (src/components/legal.tsx). Inline text may use **bold**, `code` and
 * [words](/path or https://…) links.
 *
 * Every statement about data was checked against the code on 2026-11-26: the bot's tables (its dist/db/schema.js),
 * what it keeps in its cache and for how long (core/cache.js: snipe two hours), what logging does (posts into the
 * server's own log channel, keeps no copy), /settings (private replies, media consent, hiding and deleting name and
 * avatar history), the AI and lookup services it calls, and this site's cookies (session 7 days, human 1 day,
 * rater 1 year) and OAuth scopes (2026-12-05: YouTube's player for the cinema; the recap's previews, its count of opens
 * under the rater ID or the login, and what it keeps in the browser). When a feature starts keeping something new, or a new service handles data,
 * change the page and UPDATED together, or the page stops being true.
 */
export type LegalBlock = { t: "p"; v: string } | { t: "ul"; v: string[] } | { t: "h"; v: string };
export type LegalSection = { id: string; title: string; body: LegalBlock[] };
export type LegalDoc = { slug: "terms" | "privacy"; title: string; lead: string; short: string[]; sections: LegalSection[] };

export const UPDATED = "2026-12-05";
const SUPPORT = "https://discord.gg/rivalbot";

const PRIVACY_ALL: LegalDoc = {
  slug: "privacy",
  title: "Privacy Policy",
  lead: "What rival, the Discord bot, and rival.cx, its website, collect, why, who else handles it, and how to see it or have it deleted.",
  short: [
    "rival keeps what its features need to work: your server's settings, and things like levels, cases, tickets and giveaway entries.",
    "It reads messages to run commands and the features a server turns on, and keeps message text only where a feature needs it.",
    "We don't sell your data or use it for advertising.",
    "Payments go through Stripe. We never see your card details.",
    `Ask in the [support server](${SUPPORT}) to get a copy of what we hold about you, or to have it deleted.`,
  ],
  sections: [
    {
      id: "who",
      title: "Who we are",
      body: [
        { t: "p", v: "rival is a Discord bot and the website rival.cx, run by the rival team. In this policy \"we\" and \"us\" means the rival team, and \"rival\" means the bot and the website together." },
        { t: "p", v: `You can reach us in the [rival support server](${SUPPORT}). That is also where to send any request about your data.` },
      ],
    },
    {
      id: "bot",
      title: "What the bot collects",
      body: [
        { t: "h", v: "Discord basics" },
        { t: "p", v: "IDs for users, servers, channels, roles and messages, and the names and pictures Discord shares with bots, so rival can act on them and show them in its replies." },
        { t: "h", v: "Your server's settings" },
        { t: "p", v: "Everything a server sets up: prefix, channels, roles, welcome and other messages, embeds, which modules are on, permissions and the way rival looks there." },
        { t: "h", v: "Data that features keep" },
        { t: "p", v: "When a server uses a feature, rival keeps what that feature needs. For example:" },
        { t: "ul", v: [
          "moderation cases, warnings and hardbans;",
          "levels and XP, economy balances, counting and leaderboards;",
          "giveaways, who entered, the winners and the answers winners give in a winner form;",
          "polls and votes, suggestions and votes, starboard entries and reaction roles;",
          "tickets, applications and the answers given in them;",
          "tags, autoresponders, saved embeds, reminders and to-do lists;",
          "AI characters a server's staff set up: each one's name, description and picture;",
          "birthdays you enter, booster roles, invites and who invited whom;",
          "VoiceMaster channels and their settings;",
          "backups of a server's channel and role layout, and the snapshots antinuke uses to restore it.",
        ] },
        { t: "h", v: "Activity counts" },
        { t: "p", v: "How many messages and reactions each person sends a day, how long they spend in voice, and when people join and leave. These are counts for stats and leaderboards, not the text of messages." },
        { t: "h", v: "Message text, only where a feature needs it" },
        { t: "ul", v: [
          "rival reads messages as they arrive to run typed commands and the features a server has on, such as automod, autoresponders, counting, leveling and AI replies. Reading a message to act on it does not mean keeping it.",
          "**Logging** posts edited and deleted messages into the server's own log channel. rival does not keep its own copy.",
          "**Snipe** keeps the last 20 deleted messages in each channel for two hours, then they are gone.",
          "**AI conversations** are remembered for a short time so the AI can follow the chat: the last few messages, for 30 minutes (3 hours with Premium), then they are gone. `/ai reset` clears yours at once.",
          "**AI characters**: where a server's staff have set one up in a channel, a message that says its name or replies to it is sent, with your display name, to an AI provider to write its answer. If staff set a character to answer every message, that is every message in that channel.",
          "**Ticket transcripts** keep a copy of a closed ticket's messages, opened only through a private link sent to the people in that ticket.",
          "**Tags, saved messages and quotes** keep the text someone chose to save or quote. **Starboard** reposts messages that get enough reactions.",
          "**Confessions** are posted without a name. A server can turn on a staff-only log that shows its staff who sent each one.",
        ] },
        { t: "h", v: "Your own settings" },
        { t: "p", v: "What you set for yourself: private replies, media consent and history in `/settings`, your colour and timezone, your Last.fm username and its access key if you link Last.fm, songs you like, quote styles and your AI model choice. If you link your own AI key with `/ai key`, it is stored encrypted (AES-256-GCM), shown again only as its last four characters, and removed when you unlink it." },
        { t: "h", v: "Premium" },
        { t: "p", v: "Who has Premium and for which server, the Stripe customer and subscription IDs that go with it, and Premium gifts. Card details are handled by Stripe and never reach us." },
        { t: "h", v: "Other" },
        { t: "ul", v: [
          "Which commands are used and how often, for stats and limits.",
          "If you host your own bot through rival, its token, stored encrypted (AES-256-GCM).",
          "Past names, avatars and banners where rival holds them for someone. You can hide or delete yours in `/settings`.",
        ] },
      ],
    },
    {
      id: "site",
      title: "What the website collects",
      body: [
        { t: "h", v: "Logging in with Discord" },
        { t: "p", v: "Discord gives us your user ID, username, picture and the servers you are in (the `identify` and `guilds` permissions). `guilds.join` is asked for only if you choose to join the support server, and adding rival to a server asks for `bot` and `applications.commands`. Your login is kept in a signed cookie in your browser for 7 days, not in a database." },
        { t: "h", v: "What you tell us" },
        { t: "ul", v: [
          "Your answers to the welcome questions (how you found rival, what you use it for, how big your server is) and when you accepted these terms.",
          "Support forum posts and the screenshots you upload, Discover listings and community embeds you publish.",
          "Ratings of rival: one per Discord account, or one per browser using a random ID in a cookie. To stop abuse the site sends rival a keyed hash of your connection's address, never the address itself.",
          "Opening the recap: that you opened it, how many times, and when first and last. It is kept under your Discord ID if you are logged in, otherwise under the same random ID in a cookie, and it is what the recap's count of people is made from. The keyed hash of your connection's address is used here too, held in memory for a day to limit how many new browsers one connection can add, and never saved.",
        ] },
        { t: "h", v: "The dashboard" },
        { t: "p", v: "Settings you change are sent to the bot and saved there. Messages you send from \"My server\" are posted by rival, as rival, in that channel. The dashboard shows a channel's messages only if you can see that channel in Discord yourself. Chats with the dashboard's assistant are kept in your browser only." },
        { t: "h", v: "Cookies and storage" },
        { t: "ul", v: [
          "`session`: your login, 7 days.",
          "`human`: that you passed the \"are you human\" check, 1 day.",
          "`rater`: a random ID for this browser, used when you rate rival or open the recap without logging in, 1 year.",
          "Short-lived cookies used while logging in or adding rival, removed within minutes.",
          "Your browser's own storage keeps small choices on your device: the dashboard's theme, starred commands, whether you've seen a message, and which parts of the recap you've seen and whether its sound is off.",
        ] },
        { t: "p", v: "There are no advertising or tracking cookies." },
        { t: "h", v: "Security and music" },
        { t: "ul", v: [
          "Cloudflare checks visitors to keep out scripts (Turnstile). The site keeps short technical notes when something fails (which address was tried and the error), with no personal data in them.",
          "The music player's searches go to Spotify (through rival) and Deezer, and previews play from Deezer or Apple, so those services see what you search for and play. The recap's songs are 30-second previews played from Deezer or Apple in the same way.",
          "A cinema watch party plays in YouTube's own player, so YouTube sees what is played there.",
        ] },
      ],
    },
    {
      id: "why",
      title: "Why we use it",
      body: [
        { t: "p", v: "We use data only to run rival and keep it safe:" },
        { t: "ul", v: [
          "to give you and your server the features you ask for (this is how rival works, and in UK and EU terms it is needed to provide the service or is in our legitimate interest);",
          "to keep rival secure and stop abuse, spam and raids (legitimate interest);",
          "to take payments for Premium (needed for the purchase);",
          "where you choose to give us something, such as a rating or a welcome answer (your choice, which you can take back).",
        ] },
        { t: "p", v: "We don't sell data, rent it or share it for advertising." },
      ],
    },
    {
      id: "others",
      title: "Who else handles it",
      body: [
        { t: "p", v: "rival runs on other companies' services. Each handles data only to provide its service to us:" },
        { t: "ul", v: [
          "**Discord**: the platform rival runs on.",
          "**Wispbyte**: hosts the bot.",
          "**Neon**: the bot's database, in the United States.",
          "**Vercel**: hosts the website, in the United States.",
          "**Supabase**: the website's database.",
          "**Cloudflare**: the website's domain and its \"are you human\" check.",
          "**Stripe**: Premium payments.",
          "**AI providers** (Google Gemini, Anthropic, Ollama and OpenRouter): when you use rival's AI features, such as the AI command, the support helper, the dashboard's assistant or the embed builder's writing help, or talk to an AI character a server has set up, what you write and the context needed to answer it are sent to one of them. If you link your own AI key, your requests go to that key's provider instead (Anthropic, OpenAI, Google, xAI, Groq, OpenRouter, DeepSeek or Mistral), on your own account.",
          "**Lookups and music**: when you look something up (for example Roblox, Fortnite, Last.fm, Spotify, GitHub or Google), what you search for is sent to that service. Songs in voice are streamed through audio servers run by others.",
        ] },
        { t: "p", v: "Some of these are outside the UK and EU, mostly in the United States, so your data may be handled there." },
      ],
    },
    {
      id: "keep",
      title: "How long we keep it",
      body: [
        { t: "ul", v: [
          "**Server data** stays while rival is in a server, and after it leaves, because a kick is often a mistake and re-adding rival brings the settings back. A server owner can ask us to delete it at any time.",
          "**Snipe**: two hours. **AI conversation memory**: 30 minutes, or 3 hours with Premium. **Login**: 7 days. **Human check**: 1 day.",
          "**Feature data** (cases, levels, tickets, transcripts and the rest) stays until the server removes it, a command deletes it, or you ask us to.",
          "**Payment records** are kept as long as we need them for accounts.",
        ] },
      ],
    },
    {
      id: "rights",
      title: "Your choices and rights",
      body: [
        { t: "ul", v: [
          "In `/settings` you can turn on private replies, turn off media consent (so nobody else can put you in a generated picture), and hide or delete your name and avatar history.",
          "Leaving a server, or removing rival from yours, stops new data being collected there.",
          `You can ask for a copy of what we hold about you, to correct it, or to delete it, in the [support server](${SUPPORT}). We may ask you to show the account is yours, for example by messaging us from it.`,
          "If you are in the UK or EU you also have the right to object to how we use your data and to complain to your data protection authority (in the UK, the Information Commissioner's Office).",
        ] },
      ],
    },
    {
      id: "children",
      title: "Children",
      body: [
        { t: "p", v: "rival is for people old enough to use Discord: at least 13, or older where the law where you live says so. We don't knowingly collect data from anyone younger. If you think we have, tell us and we'll delete it." },
      ],
    },
    {
      id: "security",
      title: "Security",
      body: [
        { t: "p", v: "Logins are signed cookies, bot tokens are encrypted, the website's requests to the bot are signed, and only the people who run rival can reach its databases. No system is perfectly safe, so if you find a problem, please tell us in the support server." },
      ],
    },
    {
      id: "changes",
      title: "Changes to this policy",
      body: [
        { t: "p", v: "When this policy changes we update this page and the date at the top. Big changes are announced in the [changelog](/changelog) and the support server." },
      ],
    },
  ],
};

const TERMS_ALL: LegalDoc = {
  slug: "terms",
  title: "Terms of Service",
  lead: "The rules for using rival, the Discord bot, and rival.cx, its website.",
  short: [
    "Follow Discord's rules and these terms.",
    "Don't use rival to hurt people, deceive them or break things.",
    "Server staff decide what rival does in their server, and are responsible for it.",
    "Premium is a subscription you can cancel at any time.",
    "rival is provided as it is. We work to keep it running but can't promise it will never go down.",
  ],
  sections: [
    {
      id: "agreement",
      title: "Agreeing to these terms",
      body: [
        { t: "p", v: "By adding rival to a server, using its commands or using rival.cx, you agree to these terms and to our [Privacy Policy](/privacy). If you don't agree, please don't use rival." },
        { t: "p", v: "You also have to follow Discord's own [Terms of Service](https://discord.com/terms) and [Community Guidelines](https://discord.com/guidelines). rival is not made by Discord or connected with it." },
      ],
    },
    {
      id: "who",
      title: "Who can use rival",
      body: [
        { t: "p", v: "You need to be old enough to use Discord where you live (at least 13) and allowed to use Discord. If you add rival to a server on behalf of a group, you confirm you're allowed to do that for them." },
      ],
    },
    {
      id: "use",
      title: "Using rival fairly",
      body: [
        { t: "p", v: "Don't use rival to:" },
        { t: "ul", v: [
          "harass, threaten or bully anyone, or spam or raid servers;",
          "impersonate, scam or deceive people, including passing off pictures from rival's generators (fake messages, profiles and the like) as real;",
          "share anything illegal, or anything that sexualises minors;",
          "collect other people's data without their permission;",
          "break, overload or attack rival, or get around its limits, cooldowns, permissions or Premium;",
          "run commands automatically with a self-bot or script;",
          "resell rival or pass it off as your own.",
        ] },
      ],
    },
    {
      id: "servers",
      title: "Servers and the people in them",
      body: [
        { t: "p", v: "Server owners and staff decide what rival does in their server: what it logs, whether it keeps ticket transcripts, whether confessions have a staff log, what automod removes and so on. If you run a server, you're responsible for how rival is set up there, for telling your members what it does, and for following any laws that apply to your server." },
      ],
    },
    {
      id: "content",
      title: "What you post",
      body: [
        { t: "p", v: "What you post through rival (messages, tags, embeds, forms, support posts) stays yours. You let us store, show and process it as much as is needed to run the features you use. You're responsible for it, and we may remove anything that breaks these terms." },
      ],
    },
    {
      id: "premium",
      title: "Premium",
      body: [
        { t: "ul", v: [
          "Premium is a monthly or yearly subscription at the prices on the [Premium page](/premium), in pounds. It renews by itself until you cancel. Premium gifts are a one-time payment.",
          "Payments are taken by Stripe, under Stripe's own terms.",
          "You can cancel at any time. Premium then stays on until the end of the period you paid for and doesn't renew.",
          "Refunds are covered in the [refund policy](/docs/refunds).",
          "We may change Premium's perks or prices. A change to the price applies from your next renewal, and we'll say so before it does.",
          "If Premium is removed because these terms were broken, the time left isn't refunded.",
          "Nothing here takes away rights you have under the consumer laws where you live.",
        ] },
      ],
    },
    {
      id: "service",
      title: "Our part",
      body: [
        { t: "p", v: "We work hard to keep rival running and your data safe, but rival is provided as it is and as available. Features can change, be added or be removed. We can't promise rival will always be online, that every feature will suit you, or that data will never be lost, so keep your own copy of anything important." },
      ],
    },
    {
      id: "ending",
      title: "Ending",
      body: [
        { t: "p", v: "You can stop using rival at any time by removing it from your server or not using it. We may limit, suspend or stop rival for a user or server that breaks these terms, harms other people, or puts rival or its users at risk." },
      ],
    },
    {
      id: "liability",
      title: "Liability",
      body: [
        { t: "p", v: "As far as the law allows, we aren't responsible for indirect losses, lost data or profits, or for what other people do with rival, and our total responsibility to you is limited to what you paid us in the 12 months before the problem. Nothing in these terms limits anything the law doesn't allow us to limit." },
      ],
    },
    {
      id: "others",
      title: "Other services",
      body: [
        { t: "p", v: "rival connects to services such as Discord, Stripe, Spotify and others, which have their own terms. Their names and logos belong to their owners." },
      ],
    },
    {
      id: "changes",
      title: "Changes to these terms",
      body: [
        { t: "p", v: "We may update these terms. When we do, we change this page and the date at the top, and announce big changes in the [changelog](/changelog) and the support server. Using rival after a change means you accept the new terms." },
      ],
    },
    {
      id: "contact",
      title: "Contact",
      body: [
        { t: "p", v: `Questions about these terms go to the [support server](${SUPPORT}).` },
      ],
    },
  ],
};

/**
 * While Premium is off (src/lib/premium-switch.ts) the two pages do not name it: nothing is sold, so the lines about
 * paying, the Premium section of the terms and the lines naming it are left out. They come back with the switch.
 */
const withoutPremium = (doc: LegalDoc): LegalDoc => (PREMIUM_ON ? doc : cutDeep({ ...doc, sections: doc.sections.filter((s) => s.id !== "premium") }));
export const PRIVACY: LegalDoc = withoutPremium(PRIVACY_ALL);
export const TERMS: LegalDoc = withoutPremium(TERMS_ALL);
