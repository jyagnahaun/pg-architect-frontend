CREATE TABLE public.lifecycle_comparisons (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id text NOT NULL,
 source_credentials text NOT NULL,
 target_credentials text NOT NULL,
 comparison jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now() + interval '24 hours'
);
GRANT ALL ON public.lifecycle_comparisons TO service_role;
ALTER TABLE public.lifecycle_comparisons ENABLE ROW LEVEL SECURITY;
CREATE INDEX lifecycle_comparisons_user_idx ON public.lifecycle_comparisons(user_id, created_at DESC);
CREATE TABLE public.lifecycle_audit (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id text NOT NULL,
 comparison_id uuid NOT NULL REFERENCES public.lifecycle_comparisons(id),
 target_database text NOT NULL,
 direction text NOT NULL,
 sql text NOT NULL,
 result text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.lifecycle_audit TO service_role;
ALTER TABLE public.lifecycle_audit ENABLE ROW LEVEL SECURITY;
CREATE INDEX lifecycle_audit_user_idx ON public.lifecycle_audit(user_id, created_at DESC);
CREATE FUNCTION public.lifecycle_audit_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN RAISE EXCEPTION 'Lifecycle audit records are immutable'; END $$;
CREATE TRIGGER lifecycle_audit_immutable BEFORE UPDATE OR DELETE ON public.lifecycle_audit FOR EACH ROW EXECUTE FUNCTION public.lifecycle_audit_immutable();