CREATE TYPE public.app_role AS ENUM ('admin', 'driver');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can read their own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role
  )
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user_roles()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  PERFORM pg_advisory_xact_lock(hashtext('public.handle_new_user_roles'));
  INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'driver')
    ON CONFLICT DO NOTHING;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE role = 'admin') THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin')
      ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.handle_new_user_roles() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER on_auth_user_created_roles
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_roles();

-- Vehicles: signed-in team members read, fleet managers write
DROP POLICY "Anyone can read vehicles" ON public.vehicles;
DROP POLICY "Anyone can add vehicles" ON public.vehicles;
DROP POLICY "Anyone can edit vehicles" ON public.vehicles;
DROP POLICY "Anyone can delete vehicles" ON public.vehicles;
REVOKE ALL ON public.vehicles FROM anon;

CREATE POLICY "Team members can read vehicles" ON public.vehicles
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'driver') OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Managers can add vehicles" ON public.vehicles
  FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Managers can edit vehicles" ON public.vehicles
  FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Managers can delete vehicles" ON public.vehicles
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

-- Inspection reports: owned by the driver who started them
ALTER TABLE public.inspection_reports ADD COLUMN created_by uuid DEFAULT auth.uid();
CREATE INDEX inspection_reports_created_by_idx ON public.inspection_reports (created_by);

DROP POLICY "Anyone can read reports" ON public.inspection_reports;
DROP POLICY "Anyone can add reports" ON public.inspection_reports;
DROP POLICY "Anyone can edit reports" ON public.inspection_reports;
DROP POLICY "Anyone can delete reports" ON public.inspection_reports;
REVOKE ALL ON public.inspection_reports FROM anon;

CREATE POLICY "Drivers read own reports, managers read all" ON public.inspection_reports
  FOR SELECT TO authenticated
  USING (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Team members create their own reports" ON public.inspection_reports
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (public.has_role(auth.uid(), 'driver') OR public.has_role(auth.uid(), 'admin'))
  );
CREATE POLICY "Drivers edit own reports, managers edit all" ON public.inspection_reports
  FOR UPDATE TO authenticated
  USING (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "Managers delete reports" ON public.inspection_reports
  FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));