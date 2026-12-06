CREATE TABLE public.discover_embeds (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL,
 description text NOT NULL DEFAULT '',
 category text NOT NULL,
 message jsonb NOT NULL,
 author_id text NOT NULL,
 author_name text NOT NULL,
 author_username text NOT NULL,
 author_avatar text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.discover_embeds TO anon, authenticated;
GRANT ALL ON public.discover_embeds TO service_role;
ALTER TABLE public.discover_embeds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public embed listings" ON public.discover_embeds FOR SELECT TO anon, authenticated USING (true);
CREATE INDEX discover_embeds_created_idx ON public.discover_embeds(created_at DESC);
ALTER TABLE public.discover_servers ADD COLUMN IF NOT EXISTS tags text[] NOT NULL DEFAULT '{}';