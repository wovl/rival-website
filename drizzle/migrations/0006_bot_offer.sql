-- The bot's own report of where it is, kept where the website can always read it (2026-11-23).
--
-- Why: the bot used to tell the website its address by POSTing to https://bounty.rest/api/public/bot-link,
-- but bounty.rest sits behind Cloudflare's bot challenge, which answers a script from a server with a
-- "Just a moment…" page, so that link never arrived. Now the bot also writes what it would have sent
-- (the addresses to try and a few plain facts about itself) here, through bot_offer_set, and the website
-- reads it with bot_offer_get when it can't reach the bot, tries each address and keeps the one that
-- answers (src/lib/bot-base.server.ts tryOffer). Both check the same proof as the other store functions
-- (site_proof_ok, 0005_site_store.sql): only the bot and the site's server hold the secret behind it.
--
-- Written so it can run more than once.
CREATE TABLE IF NOT EXISTS public.bot_offer (
 id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
 offer jsonb NOT NULL,
 at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.bot_offer ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.bot_offer FROM anon, authenticated;
--> statement-breakpoint
GRANT ALL ON public.bot_offer TO service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.bot_offer_set(p_proof text, p_offer jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
 IF NOT public.site_proof_ok(p_proof) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
 IF p_offer IS NULL OR jsonb_typeof(p_offer) <> 'object' OR char_length(p_offer::text) > 4000 THEN
  RAISE EXCEPTION 'bad offer' USING ERRCODE = '22023';
 END IF;
 INSERT INTO public.bot_offer (id, offer, at) VALUES (1, p_offer, now())
 ON CONFLICT (id) DO UPDATE SET offer = EXCLUDED.offer, at = now();
 RETURN true;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.bot_offer_get(p_proof text) RETURNS TABLE (offer jsonb, at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
 IF NOT public.site_proof_ok(p_proof) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
 RETURN QUERY SELECT o.offer, o.at FROM public.bot_offer o WHERE o.id = 1;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bot_offer_set(text, jsonb), public.bot_offer_get(text) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bot_offer_set(text, jsonb), public.bot_offer_get(text) TO anon, authenticated, service_role;
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';
