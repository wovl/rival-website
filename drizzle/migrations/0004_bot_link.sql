-- Where bounty's own API is (src/lib/bot-base.server.ts): the bot tells the site itself, through
-- /api/public/bot-link, and the address is kept here once the site has reached it. One row. Private:
-- RLS on, no policies, service role only. Written so it can run more than once.
CREATE TABLE IF NOT EXISTS public.bot_link (
 id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
 url text NOT NULL CHECK (char_length(url) <= 300),
 verified_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.bot_link ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.bot_link FROM anon, authenticated;
--> statement-breakpoint
GRANT ALL ON public.bot_link TO service_role;
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';
