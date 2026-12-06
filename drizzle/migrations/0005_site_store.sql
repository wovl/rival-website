-- A way for the published site to keep two small things without the service role key (2026-11-23).
--
-- Why: the published site's server does not reach this database with the service role (no read of
-- bot_link or site_secrets arrived from it while people were using the dashboard), so the address the
-- bot links itself at was never kept and the dashboard went "offline" whenever the bot's address
-- changed. The site does always have the public address and the publishable key (they are in .env and
-- built in), so these functions are callable with that key, and each one first checks a proof only the
-- site's server can make: hex sha256 of "site-store:" + BOT_API_SECRET (the same value the bot signs
-- with). Without the proof they do nothing. src/lib/site-store.server.ts is the caller.
--
--   bot_link_get(proof)            the address the bot linked itself at, and when
--   bot_link_set(proof, url)       keeps it (after the site reached the bot there)
--   site_diag_add(proof, kind, j)  a short private note of what went wrong, for whoever is fixing it
--
-- Written so it can run more than once.
CREATE TABLE IF NOT EXISTS public.site_diag (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 at timestamptz NOT NULL DEFAULT now(),
 kind text NOT NULL CHECK (char_length(kind) <= 40),
 detail jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE public.site_diag ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.site_diag FROM anon, authenticated;
--> statement-breakpoint
GRANT ALL ON public.site_diag TO service_role;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.site_proof_ok(p_proof text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
 SELECT p_proof ~ '^[0-9a-f]{64}$' AND EXISTS (
  SELECT 1 FROM public.site_secrets
  WHERE name = 'BOT_API_SECRET' AND char_length(value) >= 16
   AND encode(sha256(convert_to('site-store:' || value, 'UTF8')), 'hex') = p_proof
 );
$$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.site_proof_ok(text) FROM PUBLIC, anon, authenticated;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.bot_link_get(p_proof text) RETURNS TABLE (url text, verified_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
 IF NOT public.site_proof_ok(p_proof) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
 RETURN QUERY SELECT b.url, b.verified_at FROM public.bot_link b WHERE b.id = 1;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.bot_link_set(p_proof text, p_url text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
 IF NOT public.site_proof_ok(p_proof) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
 IF p_url IS NULL OR p_url !~ '^https?://[A-Za-z0-9.-]+(:[0-9]{1,5})?(/[A-Za-z0-9._/-]*)?$' OR char_length(p_url) > 300 THEN
  RAISE EXCEPTION 'bad address' USING ERRCODE = '22023';
 END IF;
 INSERT INTO public.bot_link (id, url, verified_at) VALUES (1, p_url, now())
 ON CONFLICT (id) DO UPDATE SET url = EXCLUDED.url, verified_at = now();
 RETURN true;
END $$;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION public.site_diag_add(p_proof text, p_kind text, p_detail jsonb) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_catalog AS $$
BEGIN
 IF NOT public.site_proof_ok(p_proof) THEN RAISE EXCEPTION 'forbidden' USING ERRCODE = '42501'; END IF;
 IF char_length(p_detail::text) > 6000 THEN RETURN false; END IF;
 INSERT INTO public.site_diag (kind, detail) VALUES (left(p_kind, 40), p_detail);
 -- Keeps the newest 300 notes.
 DELETE FROM public.site_diag WHERE id <= (SELECT max(id) FROM public.site_diag) - 300;
 RETURN true;
END $$;
--> statement-breakpoint
REVOKE ALL ON FUNCTION public.bot_link_get(text), public.bot_link_set(text, text), public.site_diag_add(text, text, jsonb) FROM PUBLIC;
--> statement-breakpoint
GRANT EXECUTE ON FUNCTION public.bot_link_get(text), public.bot_link_set(text, text), public.site_diag_add(text, text, jsonb) TO anon, authenticated, service_role;
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';
