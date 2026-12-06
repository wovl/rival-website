import type { Block, DocPage } from "./docs";

/**
 * Pages written from how rival actually works (the bot's own modules), plus
 * extra sections appended to existing pages. Command names match the bot's
 * registry (src/data/commands.json is generated from it).
 */
export const BOUNTY_PAGES: DocPage[] = [
  /* ------------------------------------------------------------ Overview */
  {
    slug: "how-bounty-works",
    group: "Overview",
    title: "How rival works",
    blurb: "What happens between someone typing a command and rival replying — and why it's fast.",
    body: [
      { t: "stats", v: [["2,100+", "commands"], ["2", "ways to run them"], ["1", "dashboard"], ["24/7", "music homes"]] },
      { t: "h", v: "The short version" },
      { t: "p", v: "rival is one bot process connected to Discord's gateway. Every message, join, voice change and audit log entry arrives as an event. A command router turns messages and slash commands into the same command call, and each module (antinuke, automod, levels, music, VoiceMaster…) listens only for the events it cares about." },
      { t: "h", v: "One command, two front doors" },
      { t: "p", v: "Every command is written once. The prefix parser (`,ban @user spam`) and the slash menu (`/ban user: reason:`) both resolve to the same handler, with the same arguments, cooldowns and permission checks. That's why the help text, the slash picker and this website always agree." },
      { t: "code", v: ",voicemaster default name {user}\n   ↳ voicemaster → default → name   args: [\"{user}\"]\n\n/voicemaster defaultname template:{user}\n   ↳ the same command, same args" },
      { t: "p", v: "Long command families are grouped so they fit Discord's limit of 100 slash commands, but the short prefix forms keep working: `,bal` still runs `economy balance`, `,hardban` still runs `ban hard`." },
      { t: "h", v: "Where your settings live" },
      { t: "ul", v: ["Settings, cases, levels, tickets and stats are stored in Postgres, so nothing is lost when rival restarts.", "Hot data (prefixes, cooldowns, premium status) is cached, so a command doesn't wait on the database.", "If the cache ever goes away, rival falls back to memory and keeps working — just a touch slower."] },
      { t: "h", v: "How the dashboard talks to rival" },
      { t: "p", v: "When you log in at rival.cx, the website signs every request it forwards to the bot with a secret only the two of them share. The bot checks that signature, then checks with Discord that you really have Manage Server in that server before it shows or changes anything." },
      { t: "h", v: "Safety by default" },
      { t: "ul", v: ["rival can never act on anyone whose top role is equal to or higher than its own, or on the server owner.", "Antinuke reacts to audit log events in real time — usually in under a second.", "Destructive setup commands ask for confirmation first."] },
      { t: "cards", v: [["Commands", "Browse every command with its real slash name on the Commands page."], ["Status", "Live gateway, database and cache response times on the Status page."], ["Changelog", "Every release, with how to use each new feature."], ["Support", "Ask anything in the support server."]] },
    ],
  },
  {
    slug: "using-commands",
    group: "Overview",
    title: "Using commands",
    blurb: "Slash or prefix, arguments, aliases, shortcuts and letting roles use commands.",
    body: [
      { t: "h", v: "Reading a command" },
      { t: "table", head: ["You see", "Means"], rows: [["`<user>`", "Required"], ["`[reason]`", "Optional"], ["`<on|off>`", "Pick one"], ["`10m`, `2h`, `7d`", "Durations: s, m, h, d, w"]] },
      { t: "h", v: "Prefix" },
      { t: "p", v: "The default prefix is `,`. Change it per server with `,prefix !`. Mention rival (`@rival`) if you forget what it is." },
      { t: "h", v: "Your own shortcuts" },
      { t: "code", v: ",alias add b ban\n,alias add gm say Good morning everyone!\n,alias list" },
      { t: "p", v: "An alias expands once, so it can point at a full command with arguments, and it can't loop." },
      { t: "h", v: "Fake permissions" },
      { t: "p", v: "Want helpers to use `,timeout` without giving them Discord's Timeout Members permission? Fake permissions only apply to rival's commands." },
      { t: "code", v: ",server fakeperms add @Helpers moderate_members\n,server fakeperms list\n,server fakeperms remove @Helpers" },
      { t: "tip", v: "Run `,help <command>` on anything to see its usage, aliases and the permission it needs." },
    ],
  },

  /* ------------------------------------------------------------ Security */
  {
    slug: "automod",
    group: "Security Setup",
    title: "Automod",
    blurb: "Filter invites, links, spam, caps, mentions and your own word list.",
    body: [
      { t: "code", v: ",server automod enable\n,server automod filter invites on\n,server automod filter mentions 5\n,server automod filter spam 6 5      → 6 messages in 5 seconds\n,server automod action timeout 10\n,server automod exempt @Staff\n,server automod log #automod-logs" },
      { t: "table", head: ["Filter", "Catches"], rows: [["invites", "Discord invite links"], ["links", "Any link not on your allow list (`,server automod allow youtube.com`)"], ["mentions", "Messages with more mentions than you allow"], ["caps", "Mostly-capitals messages"], ["spam", "Too many messages too quickly"], ["newaccount", "Accounts younger than an age you pick (premium)"], ["emojis", "More emojis than you allow (premium)"], ["lines", "Walls of text (premium)"]] },
      { t: "h", v: "Blocked words" },
      { t: "code", v: ",server automod addword badword, another phrase\n,server automod removeword another phrase" },
      { t: "p", v: "Free servers can block 300 words and phrases; premium servers 1,500." },
      { t: "h", v: "Autoresponders" },
      { t: "code", v: ",server autoresponder add hello | Hey {user}! 👋\n,server autoresponder match hello contains\n,server autoresponder cooldown hello 30" },
    ],
  },
  {
    slug: "verification",
    group: "Security Setup",
    title: "Verification",
    blurb: "Gate your server behind a verify button, with an optional question.",
    body: [
      { t: "code", v: ",verification setup @Member #verify\n,verification question What's 3 + 4? | 7\n,verification logs #verify-logs" },
      { t: "ul", v: ["New members only see the verify channel until they press the button.", "Add a question to stop simple bots; the answer is checked without caring about capitals.", "`,verification stats` shows the current setup, `,verification reset` turns it off."] },
      { t: "tip", v: "Combine verification with antiraid and the honeypot for servers that get bot raids." },
    ],
  },

  /* ------------------------------------------------------------ Server config */
  {
    slug: "music",
    group: "Server Configuration",
    title: "Music & 24/7 homes",
    blurb: "Play music, control it with buttons, and give rival a channel it never leaves.",
    body: [
      { t: "code", v: ",play never gonna give you up\n,play https://open.spotify.com/track/…\n,music queue\n,music skip\n,volume 80\n,loop queue\n,lyrics" },
      { t: "p", v: "Every song posts a player card: the album cover and title on a clean see-through image, with grey buttons for previous, pause, skip, stop, shuffle, loop, queue, lyrics and volume." },
      { t: "h", v: "24/7 music home" },
      { t: "p", v: "A music home is a voice channel rival stays in around the clock and always plays in. While a home is set, rival won't follow people into their own VoiceMaster rooms — everyone comes to the home." },
      { t: "code", v: ",music home #Music          → use an existing voice channel\n,music home create          → rival makes one for you\n,music home off             → back to normal" },
      { t: "ul", v: ["`,music stop` in the home stops the song but rival stays in the channel.", "If people can hear nothing but the player says it's playing, `,music reconnect` rejoins voice.", "A song that won't play is tried from another source, then on another music server, before it is skipped. `,music status` shows which music servers are up.", "Homes survive restarts: rival rejoins them when it comes back online."] },
      { t: "qa", v: [["Which links work?", "Search by song name, or paste a Spotify, Apple Music, Deezer or SoundCloud link. YouTube links aren't accepted — search the song name instead."], ["Why can't I control the music?", "You need to be in the same voice channel as rival."]] },
    ],
  },
  {
    slug: "stats",
    group: "Server Configuration",
    title: "Stats, activity & counters",
    blurb: "Charts of who's talking, voice time, growth and live counter channels.",
    body: [
      { t: "h", v: "Stats boards" },
      { t: "code", v: ",stats server\n,stats user @maya 30d\n,stats messages 7d\n,stats voice 14d\n,stats channel #general\n,stats growth 30d" },
      { t: "p", v: "Each one is a single picture: the server board (messages with a chart, voice, members, top members and channels, busiest hour), a member's board (a calendar of their messages, streak, ranks, voice, next milestone), messages against the daily average, and voice. The four buttons under a board refresh it, step to the next chart, go back to the board and change the lookback. On the slash menu these are `/stats server`, `/stats user`, `/stats messages` and `/stats voice`; `,activity` still works when typed." },
      { t: "p", v: "Free servers can look back 1, 7, 14 or 30 days. Premium adds 90 days and 6 months. `,stats backfill` reads old messages to fill in history from before rival joined (premium: up to 180 days). The busiest hour and the longest voice session are counted from the day they were added, so they fill in over time." },
      { t: "h", v: "Member stats" },
      { t: "code", v: ",server members\n,server growth\n,server joins\n,server info" },
      { t: "p", v: "Premium makes these go deeper: 90-day and yearly trends, how many new members stayed, the busiest join hour and day, a 30-day growth chart and a server health report." },
      { t: "h", v: "Counter channels" },
      { t: "p", v: "Locked voice channels whose names show live numbers, like `Members: 1,204`." },
      { t: "code", v: ",counters setup\n,counters add boosts\n,counters rename #members 👥 {count} members\n,counters refresh" },
      { t: "table", head: ["", "Free", "Premium"], rows: [["Counter channels", "10", "20"], ["Extra counters", "—", "messages today, joins this week, leaves today, emojis"], ["Activity history", "30 days", "6 months"]] },
      { t: "p", v: "The dashboard's Overview tab draws the same data: messages, voice minutes, joins and leaves over 24 hours, 7, 30 or 90 days, plus a live feed of recent events." },
    ],
  },
  {
    slug: "feeds",
    group: "Server Configuration",
    title: "Social feeds",
    blurb: "Post alerts when someone uploads on YouTube, goes live on Twitch and more.",
    body: [
      { t: "code", v: ",feed youtube add #uploads @MrBeast\n,feed youtube ping @MrBeast @Notifications\n,feed youtube message @MrBeast {name} just posted: {link}\n,feed twitch add #live xqc\n,feed youtube list" },
      { t: "ul", v: ["Each account can have its own message, role ping and embed/plain style.", "Run `,feed` to see every supported platform.", "Removing is the same shape: `,feed youtube remove #uploads @MrBeast`."] },
    ],
  },
  {
    slug: "embeds",
    group: "Server Configuration",
    title: "Embeds & webhooks",
    blurb: "Build embeds with buttons in Discord or on the website, then send them anywhere.",
    body: [
      { t: "h", v: "In Discord" },
      { t: "code", v: ",embed create\n,embed load rules\n,embed list" },
      { t: "p", v: "`,embed create` opens an editor right under the message: title, description, colour, images, fields and link buttons. Save it with a name and load it again later." },
      { t: "h", v: "On the website" },
      { t: "p", v: "The Embed builder on rival.cx shows a live Discord preview as you type. Copy its code into `,welcome message`, `,boostmsg message` or a sticky to use it anywhere." },
      { t: "h", v: "Premium embed tools" },
      { t: "ul", v: ["Import JSON from Discohook.", "Send an embed under any name and avatar.", "Let AI write the embed from a sentence."] },
      { t: "h", v: "Webhooks" },
      { t: "code", v: ",webhook create #announcements News\n,webhook send News Hello world!\n,webhook list" },
    ],
  },
  {
    slug: "community",
    group: "Server Configuration",
    title: "Birthdays, bumps & suggestions",
    blurb: "The small things that keep a community active.",
    body: [
      { t: "h", v: "Birthdays" },
      { t: "code", v: ",birthday set 14 March\n,birthday channel #birthdays\n,birthday role @Birthday\n,birthday message Happy birthday {user}! 🎂\n,birthday upcoming" },
      { t: "h", v: "Bump reminders" },
      { t: "code", v: ",bumpreminder channel #bump\n,bumpreminder role @Bumpers\n,bumpreminder top" },
      { t: "p", v: "rival reminds you two hours after every Disboard bump and thanks whoever bumped." },
      { t: "h", v: "Suggestions" },
      { t: "code", v: ",suggestion channel #suggestions\n,suggestion threads\n,suggestion approve 12 Coming next update!" },
      { t: "h", v: "Invite tracking" },
      { t: "code", v: ",invites @user\n,invites leaderboard\n,invites who @newbie" },
      { t: "h", v: "Shops and order queues" },
      { t: "p", v: "Sell bundles or services in your server. People pick an item from the shop's menu, and the order is posted in your queue channel as a card your staff mark noted, working on it or completed. Everything here can also be set on the dashboard's Shop page." },
      { t: "code", v: ",shop add Simple bundle | 25€ | ticket system, queue system\n,shop queue #orders\n,shop staff @Sellers\n,shop post #shop\n,shop orders" },
      { t: "ul", v: ["Up to 25 items, each with a price, one line about it and what's included.", "`,shop ticket` links the shop to a ticket panel, so an order can open a ticket too.", "Posted shops update when you post them again."] },
      { t: "h", v: "Swear jar" },
      { t: "p", v: "rival quietly counts every swear word people send and keeps a leaderboard. Nobody gets told off. It's on in every server; turn it off on the dashboard or with `,swear toggle`." },
      { t: "code", v: ",swear leaderboard\n,swear count @user\n,swear toggle\n,swear reset @user" },
    ],
  },

  /* ------------------------------------------------------------ Fun & lookups */
  {
    slug: "roblox",
    group: "Fun & Lookups",
    title: "Roblox",
    blurb: "Profiles, avatars, outfits, badges, groups, games, RAP and DevEx.",
    body: [
      { t: "chat", cmd: "/roblox user builderman", title: "builderman", reply: "Verified · Premium · Joined 2006 · Online status from Rolimons — then pick Avatar Details, Outfits or Recent Game Badges from the View menu." },
      { t: "table", head: ["Command", "Shows"], rows: [["`/roblox user`", "The full profile with a View menu"], ["`/roblox avatar`", "Full, headshot and bust renders"], ["`/roblox wearing`", "What they have on right now"], ["`/roblox outfits`", "Saved outfits"], ["`/roblox recentbadges`", "Latest game badges"], ["`/roblox groups`", "Groups with their rank and owner"], ["`/roblox games`", "Games they made, with descriptions"], ["`/roblox names`", "Up to 500 previous usernames"], ["`/roblox rolimons`", "RAP and value"], ["`/roblox devex 30k`", "What Robux are worth in cash"], ["`/roblox template`", "A classic clothing template image"]] },
      { t: "tip", v: "Verified, Premium and Roblox badges show with their real icons next to the name." },
      { t: "p", v: "To give members roles from their Roblox groups and ranks, see **Roblox verification** under Server Configuration: `/verify`, `/update` and `/roblox binds`." },
    ],
  },
  {
    slug: "ai",
    group: "Fun & Lookups",
    title: "AI",
    blurb: "Ask questions, make images, catch up on a channel and rewrite text.",
    body: [
      { t: "code", v: ",ai ask what's a good name for a gaming server?\n,ai image a cat astronaut, watercolour\n,ai summarize 100\n,ai rewrite formal | yo can u fix this\n,ai models\n,ai limits" },
      { t: "ul", v: ["The AI remembers the last few messages of your conversation; `,ai reset` starts fresh.", "Reply to a message with `,ai explain` to explain it, or with an image and `,ai describe`.", "`,ai channel #ask-ai` makes a channel where rival answers everyone automatically."] },
      { t: "h", v: "AI characters" },
      { t: "p", v: "Give your server a character of its own: a name, a personality and a picture. It talks in the channels you pick, under its own name. Staff with Manage Server set it up, and one card has every control." },
      { t: "code", v: ",ai character\n,ai character create Captain Vex | a dramatic space pirate who narrates everything like a ship's log\n,ai character channel Captain Vex #general\n,ai character off Captain Vex" },
      { t: "ul", v: ["It answers when someone says its name or replies to one of its messages. On its card you can set it to answer every message in its channels instead.", "rival needs Manage Webhooks in a channel to give a character its own name and picture there.", "A character says it is an AI when asked, never flirts or does romance, never pretends to be a real person or staff, and can't ping anyone.", "Its replies come out of the server's own daily allowance, not anyone's personal AI limit."] },
      { t: "table", head: ["", "Free", "Premium"], rows: [["Questions & images a day", "Unlimited", "Unlimited"], ["Memory", "Short", "3× longer, kept 3 hours"], ["Catch-up length", "100 messages", "500 messages"], ["Models", "Standard", "Top models in `,ai models`"], ["AI characters in a server", "3", "10"], ["Character replies a day, per server", "Unlimited", "Unlimited"]] },
    ],
  },
  {
    slug: "generators",
    group: "Fun & Lookups",
    title: "Generators",
    blurb: "Fake messages, profiles, YouTube, TikTok, Roblox, member lists and more.",
    body: [
      { t: "p", v: "Every `/generate` command draws a pixel-accurate image of a real app screen. They're for jokes and mockups — don't use them to deceive anyone." },
      { t: "code", v: "/generate fake-message text:gg ez user:@rin\n/generate fake-profile user:@rin --layout popout\n/generate fake-youtube-video title:I built a bot --views 1.2M\n/generate fake-tiktok-profile username:bounty --followers 94.2M\n/generate fake-member-list @a @b @c --statuses \"online idle dnd\"\n/generate qr https://rival.cx" },
      { t: "h", v: "Realism (premium)" },
      { t: "p", v: "Premium adds a Realism menu under every generated image: an iPhone or Android status bar with your clock and battery, phone resolution and screenshot compression." },
    ],
  },
  {
    slug: "economy",
    group: "Fun & Lookups",
    title: "Economy",
    blurb: "Coins, jobs, pets, businesses, stocks, a casino, and leaderboards for your server and for every server.",
    body: [
      { t: "code", v: ",daily\n,work\n,fish\n,bal\n,dep all\n,shop\n,slots 500\n,rich\n,gtop" },
      { t: "h", v: "Earning" },
      { t: "table", head: ["Command", "Pays", "How often"], rows: [
        ["`,daily`", "1,000, plus 100 for each day of your streak (up to 30 days)", "Once a day"],
        ["`,work`", "600 to 1,400, or 900 to 1,900 with a job (`,job list`)", "Once an hour"],
        ["`,crime`", "900 to 2,800. Four times in ten you are fined 15% of your wallet instead", "Once an hour"],
        ["`,fish` `,hunt` `,dig`", "100 to 360. A rod, rifle or shovel from `,shop` doubles it", "Every 5 minutes"],
        ["`,business collect`", "450 an hour per level, earned while you are away, up to 12 hours", "Whenever you like"],
        ["`,challenge`", "1,500 for today's goal. It counts by itself and pays when you finish", "Once a day"],
        ["`,hourly`", "150 to 350, plus 5% for each claim in a row (within 3 hours of the last), up to +100%", "Once an hour"],
        ["`,crate`", "A free supply crate: Common 100 to 300, up to Mythic 40,000 to 60,000", "Every 30 minutes"],
        ["`,stash`", "600 an hour per stash level while you are away, filling for 6 hours. `,stash upgrade` costs 4,000 × level²", "Whenever you like"],
      ] },
      { t: "h", v: "Keeping it" },
      { t: "ul", v: ["Coins in the bank can't be robbed or fined; your wallet can. `,dep all` puts in what fits.", "The bank starts at 25,000. `,bank upgrade` doubles it each time.", "`,rob @someone` works 45% of the time, or 70% with a lockpick. A padlock stops the next robbery against you. Failing costs 10% of your wallet.", "`,cooldowns` shows everything that is ready right now."] },
      { t: "h", v: "Raids and heists" },
      { t: "ul", v: ["`,raid @someone` takes 30 to 60% of their uncollected stash, 45% of the time, once an hour. Fail and you pay them damages (10% of your wallet, at most 2,000).", "Raided? `,revenge` within the hour works 85% of the time and takes back 1.5× what they stole.", "`,shield` blocks every raid for 8 hours (2,500 coins), up to 24 hours.", "`,wanted @someone 2000` puts a bounty on someone; whoever raids them next collects it. `,wanted` lists the most wanted.", "`,heist` gathers a crew of 2 to 8 for the central bank: 1,000 each for gear, 41% odds with two and 8% better with every extra member, up to 75%. Casino losses, fines and fees fill the bank.", "`,alerts` shows what happened to you while you were away, and turns the DMs about it on or off. `,timers` claims everything ready and can DM you as each timer finishes.", "A world event changes the rules for 3 hours at a time (bigger claims, a crime wave, a lockdown, shorter cooldowns). `/economy world` shows it with the central bank and the day's numbers."] },
      { t: "h", v: "Casino" },
      { t: "ul", v: ["`/gamble` has coinflip, dice, slots, blackjack, poker, roulette, high-low, scratch cards, crash, mines and the lottery, and now limbo, plinko, keno, baccarat, the prize wheel, horse racing, video poker and duels.", "Every game states its odds. `,duel @someone 1000` is winner takes all, less 5% for the central bank."] },
      { t: "h", v: "Leaderboards and prestige" },
      { t: "ul", v: ["`,rich` is your server. `,gtop` is the richest across every server, with the whole economy in numbers. `,economy global hide` takes your name off it.", "At 1,000,000 coins, `,prestige` starts you over with +10% on everything you earn, for good, up to +100%. It asks before it resets anything.", "Admins can `,economy add`, `,economy remove` and `,economy reset`."] },
    ],
  },

  {
    slug: "arcade",
    group: "Fun & Lookups",
    title: "Arcade",
    blurb: "Chess, checkers, Connect Four, word tiles, hold'em, Crazy Eights and Hearts, with coins on the line if you like.",
    body: [
      { t: "code", v: ",chess @friend 500\n,chess bot hard\n,connect4\n,holdem 1000\n,hearts\n,games record" },
      { t: "p", v: "Every game is one message with the board or table drawn on it. Board games are played from menus and buttons; anything private (your tiles, your hole cards, your hand) is shown only to you when you press its button." },
      { t: "table", head: ["Game", "Players", "How"], rows: [
        ["`/games chess`", "2, or you against rival", "Pick a piece, then where it goes, or type a move (`Nf3`, `e2e4`, `O-O`). Full rules: castling, en passant, promotion, draws by repetition and the fifty-move rule"],
        ["`/games checkers`", "2, or you against rival", "Captures are compulsory and jumps must be finished"],
        ["`/games connect4`", "2, or you against rival", "Press a column"],
        ["`/games words`", "2 to 4", "A crossword tile game on a 15×15 board, checked against a 168,000-word dictionary"],
        ["`/games holdem`", "2 to 6", "No-limit Texas hold'em with side pots. Leave any time with your chips"],
        ["`/games eights`", "2 to 4", "Crazy Eights: 8 is wild, 2 draws two, Jack skips, Ace reverses"],
        ["`/games hearts`", "1 to 4", "rival plays any empty seat. Lowest score when someone reaches 50 wins"],
      ] },
      { t: "h", v: "Easy controls" },
      { t: "ul", v: ["Press **Easy controls** on any game (or start it with `controls: Easy`, `--easy` when typed) to play with simple buttons instead of menus and typing.", "Chess and checkers: **Left** and **Right** choose a piece, then press the number drawn on the square it should go to. Connect Four: **Move left**, **Move right**, **Drop**.", "Word tiles: type just the word. It appears where it scores most; the arrows and **Turn** move it, then **Place word**.", "Hearts and Crazy Eights: your cards are numbered, so press the number. Hold'em: ready-made bet sizes instead of typing one."] },
      { t: "h", v: "Challenges and tables" },
      { t: "ul", v: ["Name someone to challenge them, or leave it empty for an open challenge anyone can accept. Name rival (or type `bot`) to play rival at easy, normal or hard.", "Table games open a lobby: people press Join, the host presses Start.", "Each turn has a clock; run out and the game acts for you (or, in a duel, you lose).", "`/games forfeit` leaves whatever game you are in."] },
      { t: "h", v: "Stakes" },
      { t: "ul", v: ["Add a stake to any game (`500`, `2.5k`, `half`, `all`). Everyone puts it in; the winner takes the pot, less 5% for the server's central bank. A draw gives the stakes back.", "Hold'em uses a buy-in instead: your chips are your coins, and you keep whatever you leave with. With no buy-in the table is free.", "Stakes are held safely while a game runs; if rival restarts mid-game, everyone gets theirs back."] },
      { t: "h", v: "Records" },
      { t: "ul", v: ["`/games record` shows wins, losses and draws in every game, `/games leaderboard chess` the most wins in one."] },
    ],
  },

  /* ------------------------------------------------------------ Premium */
  {
    slug: "premium",
    group: "Premium",
    title: "Premium",
    blurb: "What Premium adds, how to buy it and how to put it on a server.",
    body: [
      { t: "stats", v: [["£6.99", "a month"], ["£59.99", "a year"], ["1", "server at a time"], ["0", "new commands"]] },
      { t: "p", v: "Every command is free. Premium is the extra on top of a command: another look, your own colours, a bigger limit, a faster timer." },
      { t: "h", v: "Buying" },
      { t: "ol", v: ["Open the Premium page and press Get Premium, or run `,premium buy` in Discord.", "Log in with Discord so Premium goes to the right account.", "Pay on Stripe's secure page with a card, Apple Pay or Google Pay."] },
      { t: "h", v: "Putting it on a server" },
      { t: "code", v: ",premium activate      → in the server you want\n,premium servers       → where it's on\n,premium deactivate    → frees the slot so you can move it" },
      { t: "h", v: "What you get" },
      { t: "cards", v: [["Server stats", "90-day and yearly trends, retention, peak hours, 30-day growth chart, server health."], ["Lookups", "Deep look on /discord user and 15 more biolink sites."], ["Generators", "Realism menu on every image."], ["Embeds", "Discohook import, custom name and avatar, AI writing."], ["AI", "Premium models, 3× memory, longer answers, 500-message catch-ups."], ["Limits", "250 autoresponders, 1,500 blocked words, 20 counters."], ["Stats layouts", "Compact, Avatars, Podium, Bars, Midnight and Light looks for /server stats."], ["Welcome cards", "Your own colour and background picture."], ["Name effects", "Gradient, Neon, Toon, Pop, Glow, Prism and Gummy on rival's name."], ["Telegram extras", "Bubble colours, the phone keyboard and a typed draft."], ["Auto-posting", "Ten channels instead of two, as fast as every minute."], ["Full exports", "Sticker packs, 2,000-message transcripts and whole member lists in /pro."]] },
      { t: "qa", v: [["Can I cancel?", "Any time. Premium stays on until the end of what you paid for."], ["I paid but nothing changed", "Run `,premium` to check your status, then `,premium activate` in your server. Still stuck? Open a ticket in the support server."]] },
    ],
  },
  {
    slug: "botprofile",
    group: "Server Configuration",
    title: "Bot profile",
    blurb: "Give rival your server's name, avatar, banner, bio and name colour.",
    body: [
      { t: "code", v: "/botprofile nick Night Watch\n/botprofile avatar image:<upload>\n/botprofile banner image:<upload>\n/botprofile bio Keeping the peace since 2026.\n/botprofile color #ff0080 #7928ca\n/botprofile color holographic\n/botprofile view" },
      { t: "ul", v: ["Changes only apply in your server — everywhere else rival looks normal.", "Two colours make a gradient; styles include holographic, sunset, ocean and candy. All of it is free.", "`/botprofile view` draws a preview of exactly how rival looks in your server.", "`/botprofile reset all` puts everything back."] },
    ],
  },
  {
    slug: "pro-tools",
    group: "Premium",
    title: "Pro tools",
    blurb: "Exports and packs for server admins. Free for everyone; Premium lifts the caps.",
    body: [
      { t: "p", v: "Free: emojis, 100-message transcripts and the first 500 members. Premium adds the sticker pack, transcripts up to 2,000 messages and the whole member list." },
      { t: "table", head: ["Command", "Gives you"], rows: [["`/pro emojis`", "Every emoji as a zip (stickers with Premium)"], ["`/pro transcript`", "A channel transcript file"], ["`/pro members`", "A member export"], ["`/pro roles`", "Every role and its permissions"], ["`/pro channels`", "The channel layout"], ["`/pro invites`", "Invite links and their uses"], ["`/pro bans`", "The ban list with reasons"], ["`/pro avatar`", "Full-size avatars in every format"]] },
    ],
  },

  /* ------------------------------------------------------------ Developers */
  {
    slug: "dashboard-api",
    group: "Developers",
    title: "Dashboard & API",
    blurb: "How rival.cx talks to the bot, and what it can and can't do.",
    body: [
      { t: "p", v: "The website and the bot are separate programs. The website handles your Discord login; the bot owns your server's settings." },
      { t: "ol", v: ["You log in with Discord. The website keeps a signed session cookie — never your Discord password.", "When the dashboard needs data, the website forwards the request to the bot and signs it (HMAC-SHA256 over your user id and a timestamp) with a secret only they share.", "The bot rejects anything unsigned or older than five minutes, then checks you have Manage Server in that server.", "Your change is saved and applies instantly — no restart, no re-invite."] },
      { t: "code", v: "x-bounty-user: 1234567890\nx-bounty-ts:   1763164800000\nx-bounty-sig:  hex(HMAC_SHA256(secret, \"1234567890.1763164800000\"))" },
      { t: "tip", v: "Removing someone's Manage Server role removes their dashboard access at once: permissions are re-checked on every request." },
    ],
  },
  {
    slug: "status-api",
    group: "Developers",
    title: "Status & public API",
    blurb: "Open endpoints you can read from your own site or bot.",
    body: [
      { t: "table", head: ["Endpoint", "Returns"], rows: [["`GET /api/public/health`", "Gateway, database, cache, commands and music response times, shards, uptime and recent samples"], ["`GET /api/public/stats`", "Server and member counts, shards and the biggest servers rival is in"]] },
      { t: "p", v: "No key or sign-in is needed, and both can be read from another site: 30 requests a minute per address. An agent or script can get a free, anonymous agent key with `POST /agent/auth` and send it as `Authorization: Bearer <key>` for 300 a minute. The OpenAPI description is at `/openapi.json`, the API catalog at `/.well-known/api-catalog`, and `/auth.md` says what agents can and can't do. Any page can be fetched as markdown by sending `Accept: text/markdown`." },
      { t: "code", v: "curl https://rival.cx/api/public/health\n\n{\n  \"ok\": true,\n  \"ws\": 41,\n  \"services\": { \"gateway\": { \"ok\": true, \"ms\": 41 }, \"database\": { \"ok\": true, \"ms\": 12 } },\n  \"servers\": 1204,\n  \"history\": [[1763164800000, 41, 12, 3], …]\n}" },
      { t: "p", v: "Responses are cached for about 20 seconds. Please don't poll faster than once a minute." },
    ],
  },

  /* ------------------------------------------------------------ Resources */
  {
    slug: "support",
    group: "Resources",
    title: "Getting help",
    blurb: "Where to ask, and what to include so we can fix it fast.",
    body: [
      { t: "ol", v: ["Check the Status page — if something's down, we already know.", "Search these docs (⌘K) and the FAQ.", "Ask in the support server. Include the command you ran, what you expected and what happened instead."] },
      { t: "tip", v: "Screenshots help a lot. Never share your account token or password with anyone — rival staff will never ask for it." },
    ],
  },
  {
    slug: "terms",
    group: "Resources",
    title: "Terms of Service",
    blurb: "The rules for using rival and rival.cx.",
    body: [
      { t: "p", v: "The full Terms of Service are on their own page: rival.cx/terms. In short: follow Discord's rules and ours, don't use rival to hurt or deceive people or to break things, server staff are responsible for how rival is set up in their server, Premium can be cancelled at any time, and rival is provided as it is." },
    ],
  },
  {
    slug: "privacy",
    group: "Resources",
    title: "Privacy Policy",
    blurb: "What rival stores, why, and how to have it deleted.",
    body: [
      { t: "p", v: "The full Privacy Policy is on its own page: rival.cx/privacy. In short: rival keeps what its features need, reads messages to run commands and the features a server turns on, keeps message text only where a feature needs it, never sells data, and deletes what it holds about you when you ask in the support server." },
    ],
  },
  {
    slug: "refunds",
    group: "Resources",
    title: "Refunds",
    blurb: "When you can get your money back for Premium.",
    body: [
      { t: "ul", v: ["Cancel any time from the billing portal; Premium stays on until the end of the paid period and won't renew.", "If Premium didn't work for you and we can't fix it, ask for a refund in the support server within 7 days of paying.", "Refunds aren't given for time already used, or to accounts or servers removed for breaking the terms.", "Chargebacks remove Premium straight away."] },
    ],
  },
];

/** Extra sections appended to existing pages. */
export const BOUNTY_MORE: Record<string, Block[]> = {
  voicemaster: [
    { t: "h", v: "Customise the panel" },
    { t: "p", v: "`,voicemaster config` (also `,voicemod config`) opens one panel for everything about the interface:" },
    { t: "ul", v: ["How members use it: buttons, a select menu, or reactions on a message.", "Which controls show, and in what order.", "The heading, description, colour and whether the icon legend is shown.", "Post panel here to (re)post it in the current channel."] },
    { t: "h", v: "Live voice leaderboard" },
    { t: "p", v: "From the same config panel, post a leaderboard of who spends the most time in voice. It redraws itself every couple of minutes. Pick the period (today, the last 7 or 30 days, or all time), the title, size and colour, or move it to another channel." },
  ],
  introduction: [
    { t: "h", v: "New here?" },
    { t: "p", v: "Start with How rival works for the big picture, then Getting started to set your server up in a minute." },
  ],
  security: [
    { t: "h", v: "Backups" },
    { t: "code", v: ",backup create before-event\n,backup list\n,backup load <code>" },
    { t: "p", v: "A backup saves your roles, channels and permissions so you can rebuild after a nuke." },
  ],
};
