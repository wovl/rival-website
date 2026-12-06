// The "about hesis" card behind the scale card on the homepage (hesis, 16:56 on 2026-11-23: "you swipe
// up, and it's replaced by a video about me... one line of text, my pfp on the left of the text, a
// discord online icon on the bottom right of it, sort of to look like a discord message, with a play
// button"). The lines are his own words from the same message, tidied only for reading.
//
// `audio` is his own voice recording. Until he sends one it is null and the card plays the lines as
// text alone; nobody else's voice (and no made-up one) speaks as him. When the recording arrives: put
// it at public/audio/hesis.mp3, set `audio` to "/audio/hesis.mp3", and set each line's `at` to the
// second in the recording where he starts saying it.
export type AboutLine = { text: string; at?: number };

export const ABOUT: { name: string; role: string; picture: string; bio: string; audio: string | null; lines: AboutLine[]; links: { label: string; href: string }[] } = {
  name: "hesis",
  role: "Owner",
  picture: "/images/pfp-hesis.jpg",
  bio: "Makes rival. Also works on heist and seize.",
  audio: null,
  lines: [
    { text: "Hey, I'm hesis, and rival is my bot." },
    { text: "rival's a passion project." },
    { text: "I've not spent any money on it." },
    { text: "That's why most of it is free." },
    { text: "I'd say it's the best bot in the world." },
    { text: "I just hope you'll use it." },
    { text: "Lowkey, just use it." },
  ],
  links: [
    { label: "hesis.app", href: "https://hesis.app" },
    { label: "heist.lol", href: "https://heist.lol" },
    { label: "seize.bot", href: "https://seize.bot" },
  ],
};
