CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  slug text NOT NULL UNIQUE,
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('owner','administrator','test_lead','tester','developer','viewer')),
  invited_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','archived')),
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.project_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('project_admin','test_lead','tester','developer','viewer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.project_environments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
  name text NOT NULL,
  key text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','locked','archived')),
  configuration jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (project_id, key)
);

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  actor_id uuid,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text NOT NULL,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.is_organization_member(org_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM organization_members
    WHERE organization_id = org_id AND user_id = auth.uid()
  ) OR EXISTS (
    SELECT 1 FROM organizations
    WHERE id = org_id AND owner_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.organization_role(org_id uuid)
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT CASE WHEN EXISTS (SELECT 1 FROM organizations WHERE id = org_id AND owner_id = auth.uid())
    THEN 'owner'
    ELSE (SELECT role FROM organization_members WHERE organization_id = org_id AND user_id = auth.uid())
  END;
$$;

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_environments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organization members can read" ON public.organizations
FOR SELECT TO authenticated USING (is_organization_member(id));

CREATE POLICY "users can create organizations" ON public.organizations
FOR INSERT TO authenticated WITH CHECK (owner_id = auth.uid());

CREATE POLICY "owners and administrators can update organizations" ON public.organizations
FOR UPDATE TO authenticated USING (
  organization_role(id) IN ('owner','administrator')
) WITH CHECK (
  organization_role(id) IN ('owner','administrator')
);

CREATE POLICY "members can read membership" ON public.organization_members
FOR SELECT TO authenticated USING (is_organization_member(organization_id));

CREATE POLICY "administrators manage membership" ON public.organization_members
FOR ALL TO authenticated USING (
  organization_role(organization_id) IN ('owner','administrator')
) WITH CHECK (
  organization_role(organization_id) IN ('owner','administrator')
);

CREATE POLICY "project members can read projects" ON public.projects
FOR SELECT TO authenticated USING (is_organization_member(organization_id));

CREATE POLICY "authorized roles manage projects" ON public.projects
FOR ALL TO authenticated USING (
  organization_role(organization_id) IN ('owner','administrator','test_lead')
) WITH CHECK (
  organization_role(organization_id) IN ('owner','administrator','test_lead')
);

CREATE POLICY "project members can read project membership" ON public.project_members
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id AND is_organization_member(p.organization_id)
  )
);

CREATE POLICY "project admins manage project membership" ON public.project_members
FOR ALL TO authenticated USING (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id
      AND organization_role(p.organization_id) IN ('owner','administrator','test_lead')
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id
      AND organization_role(p.organization_id) IN ('owner','administrator','test_lead')
  )
);

CREATE POLICY "project members can read environments" ON public.project_environments
FOR SELECT TO authenticated USING (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id AND is_organization_member(p.organization_id)
  )
);

CREATE POLICY "authorized roles manage environments" ON public.project_environments
FOR ALL TO authenticated USING (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id
      AND organization_role(p.organization_id) IN ('owner','administrator','test_lead')
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM projects p
    WHERE p.id = project_id
      AND organization_role(p.organization_id) IN ('owner','administrator','test_lead')
  )
);

CREATE POLICY "organization members can read audit" ON public.audit_logs
FOR SELECT TO authenticated USING (is_organization_member(organization_id));

CREATE POLICY "authorized roles insert audit" ON public.audit_logs
FOR INSERT TO authenticated WITH CHECK (
  is_organization_member(organization_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.organizations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.organization_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_members TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_environments TO authenticated;
GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
CREATE TABLE IF NOT EXISTS public.data_policies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  blocked_fields jsonb NOT NULL DEFAULT '[]'::jsonb,
  allowed_countries jsonb NOT NULL DEFAULT '[]'::jsonb,
  require_synthetic_data boolean NOT NULL DEFAULT true,
  block_real_pii boolean NOT NULL DEFAULT true,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.export_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  project_id uuid,
  environment text NOT NULL,
  actor_id uuid,
  export_format text NOT NULL,
  record_count text NOT NULL,
  seed text,
  configuration_hash text NOT NULL,
  policy_result text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.data_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.export_audit ENABLE ROW LEVEL SECURITY;

CREATE POLICY "organization members read data policies" ON public.data_policies
FOR SELECT TO authenticated USING (is_organization_member(organization_id));

CREATE POLICY "authorized roles manage data policies" ON public.data_policies
FOR ALL TO authenticated USING (
  organization_role(organization_id) IN ('owner','administrator')
) WITH CHECK (
  organization_role(organization_id) IN ('owner','administrator')
);

CREATE POLICY "organization members read export audit" ON public.export_audit
FOR SELECT TO authenticated USING (
  organization_id IS NULL OR is_organization_member(organization_id)
);

CREATE POLICY "organization members create export audit" ON public.export_audit
FOR INSERT TO authenticated WITH CHECK (
  organization_id IS NULL OR is_organization_member(organization_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.data_policies TO authenticated;
GRANT SELECT, INSERT ON public.export_audit TO authenticated;
