// The recap's data for the page (src/components/recap.tsx): rival's story and the background song for everyone, and
// a logged-in person's own numbers for that person only. The work is in recap.server.ts.
import { createServerFn } from "@tanstack/react-start";
import { getRequest, setResponseHeader } from "@tanstack/react-start/server";
import { queryOptions } from "@tanstack/react-query";
import type { MyStory, Opened, RecapSong, Story } from "./recap.server";

export type { MyStory, Opened, RecapSong, Story };

export const getRecap = createServerFn({ method: "GET" }).handler(async (): Promise<{ story: Story | null; songs: RecapSong[] }> => {
  const { readStory, readSongs } = await import("./recap.server");
  const [story, songs] = await Promise.all([readStory(), readSongs()]);
  return { story, songs };
});

/**
 * Counts the viewer as having opened the recap, and says how many people have. Called when Play is pressed, not when
 * the first screen merely shows. Logged in, they are counted under their own Discord ID. Without a login, under the
 * random id this browser keeps in its `rater` cookie (the one a rating uses; made here if the browser has none), so
 * coming back is not counted twice. Null when the bot can't be asked.
 */
export const openRecap = createServerFn({ method: "POST" }).handler(async (): Promise<Opened | null> => {
  setResponseHeader("Cache-Control", "no-store");
  const request = getRequest();
  const { readCookie, verify, cookie, sharedDomain } = await import("./session.server");
  const { slowDown, visitor } = await import("./security.server");
  const { noteOpen } = await import("./recap.server");
  const session = await verify<import("./session.server").Session>(readCookie(request, "session"));
  if (session) {
    slowDown(`recap-open:${session.user.id}`, 10, 60_000);
    return noteOpen({ user: { id: session.user.id, name: (session.user.global_name || session.user.username).slice(0, 64) } });
  }
  slowDown(`recap-open:${visitor(request)}`, 10, 60_000);
  const { RATER, newRater, placeOf } = await import("./ratings.server");
  let viewer = readCookie(request, "rater");
  if (!viewer || !RATER.test(viewer)) {
    viewer = newRater();
    setResponseHeader("Set-Cookie", cookie("rater", viewer, 365 * 86_400, sharedDomain(request)));
  }
  return noteOpen({ viewer, place: await placeOf(visitor(request)) });
});

/** The viewer's own numbers. Null when nobody is logged in or the bot can't be asked: only the signed login decides whose they are. */
export const getMyRecap = createServerFn({ method: "GET" }).handler(async (): Promise<MyStory | null> => {
  setResponseHeader("Cache-Control", "no-store");
  const { readCookie, verify } = await import("./session.server");
  const session = await verify<import("./session.server").Session>(readCookie(getRequest(), "session"));
  if (!session) return null;
  const { slowDown } = await import("./security.server");
  slowDown(`recap:${session.user.id}`, 20, 60_000);
  const { readMine } = await import("./recap.server");
  return readMine({ id: session.user.id, name: (session.user.global_name || session.user.username).slice(0, 64) });
});

export const recapQuery = queryOptions({ queryKey: ["recap"], queryFn: () => getRecap(), staleTime: 5 * 60_000 });
export const myRecapQuery = queryOptions({ queryKey: ["recap", "mine"], queryFn: () => getMyRecap(), staleTime: 3 * 60_000 });
