import { createFileRoute } from "@tanstack/react-router";
import { botBase } from "@/lib/bot-base.server";

/**
 * Stripe sends premium events to https://rival.cx/api/stripe/webhook. The bot (on HidenCloud) is the
 * one that checks the signature and grants premium, so the raw body and Stripe's signature header are
 * passed through untouched: changing a single byte would make the signature check fail.
 */
export const Route = createFileRoute("/api/stripe/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const base = await botBase();
        if (!base) return Response.json({ error: "BOT_API_URL is not set." }, { status: 503 });
        const body = await request.arrayBuffer();
        try {
          const res = await fetch(`${base.replace(/\/+$/, "")}/api/stripe/webhook`, {
            method: "POST",
            headers: {
              "content-type": request.headers.get("content-type") ?? "application/json",
              "stripe-signature": request.headers.get("stripe-signature") ?? "",
            },
            body,
          });
          return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json" } });
        } catch {
          // Stripe retries failed deliveries for up to three days.
          return Response.json({ error: "rival is offline right now." }, { status: 502 });
        }
      },
    },
  },
});
