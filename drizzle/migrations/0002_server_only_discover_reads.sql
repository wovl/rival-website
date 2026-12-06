DROP POLICY IF EXISTS "Anyone can view listed servers" ON public.discover_servers;
DROP POLICY IF EXISTS "Public embed listings" ON public.discover_embeds;
REVOKE ALL ON public.discover_servers FROM anon, authenticated;
REVOKE ALL ON public.discover_embeds FROM anon, authenticated;
GRANT ALL ON public.discover_servers TO service_role;
GRANT ALL ON public.discover_embeds TO service_role;