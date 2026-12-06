-- Feedback on bounty (src/lib/ratings.server.ts). Written so it can run more than once: the table may already exist.
CREATE TABLE IF NOT EXISTS public.site_ratings (
 user_id text PRIMARY KEY CHECK (user_id ~ '^[0-9]{17,20}$'),
 username text NOT NULL DEFAULT '',
 name text NOT NULL DEFAULT '',
 avatar text,
 stars smallint NOT NULL CHECK (stars BETWEEN 1 AND 5),
 reason text CHECK (reason IS NULL OR char_length(reason) <= 400),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE public.site_ratings ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
REVOKE ALL ON public.site_ratings FROM anon, authenticated;
--> statement-breakpoint
GRANT ALL ON public.site_ratings TO service_role;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS site_ratings_updated_idx ON public.site_ratings (updated_at DESC);
--> statement-breakpoint
NOTIFY pgrst, 'reload schema';