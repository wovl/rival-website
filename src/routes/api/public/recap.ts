import { createFileRoute } from "@tanstack/react-router";
import { apiGate } from "@/lib/agent-keys.server";

/**
 * The recap's public half as JSON: rival's story numbers (see recap.server.ts readStory) and which songs play
 * behind it. Totals only; nothing about any one person. The page itself reads these through its server functions; this is
 * here so the numbers can be checked, or used, from outside. GET only, CORS open.
 */
export const Route = createFileRoute("/api/public/recap")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const gate = await apiGate(request);
        if (gate) return gate;
        const { readStory, readSongs } = await import("@/lib/recap.server");
        const [story, songs] = await Promise.all([readStory(), readSongs()]);
        return Response.json(
          { ok: Boolean(story), story, songs: songs.map((song) => ({ title: song.title, artist: song.artist, from: song.from, link: song.link })) },
          { status: story ? 200 : 503, headers: { "cache-control": "public, max-age=60", "access-control-allow-origin": "*" } },
        );
      },
    },
  },
});
