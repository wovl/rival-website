import { createFileRoute } from "@tanstack/react-router";

/** The older place for security.txt: sends people to /.well-known/security.txt, where the file is (RFC 9116). */
export const Route = createFileRoute("/security.txt")({
  server: {
    handlers: {
      GET: async () => new Response(null, { status: 301, headers: { location: "/.well-known/security.txt" } }),
    },
  },
});
