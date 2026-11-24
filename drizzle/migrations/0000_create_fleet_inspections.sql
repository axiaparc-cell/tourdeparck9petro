CREATE TABLE public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  plate_number text NOT NULL,
  vehicle_type text NOT NULL DEFAULT 'Utilitaire',
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.vehicles TO anon, authenticated;
GRANT ALL ON public.vehicles TO service_role;
ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read vehicles" ON public.vehicles FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can add vehicles" ON public.vehicles FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone can edit vehicles" ON public.vehicles FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete vehicles" ON public.vehicles FOR DELETE TO anon, authenticated USING (true);

CREATE TABLE public.inspection_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  vehicle_name text NOT NULL,
  vehicle_plate text NOT NULL DEFAULT '',
  driver_name text NOT NULL,
  status text NOT NULL DEFAULT 'in_progress',
  overall_status text NOT NULL DEFAULT 'pending',
  started_date timestamptz NOT NULL DEFAULT now(),
  completed_date timestamptz,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT inspection_status_check CHECK (status IN ('in_progress', 'completed')),
  CONSTRAINT inspection_overall_check CHECK (overall_status IN ('pending', 'ok', 'issues'))
);

CREATE INDEX inspection_reports_started_idx ON public.inspection_reports (started_date DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.inspection_reports TO anon, authenticated;
GRANT ALL ON public.inspection_reports TO service_role;
ALTER TABLE public.inspection_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can read reports" ON public.inspection_reports FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "Anyone can add reports" ON public.inspection_reports FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "Anyone can edit reports" ON public.inspection_reports FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Anyone can delete reports" ON public.inspection_reports FOR DELETE TO anon, authenticated USING (true);

INSERT INTO public.vehicles (name, plate_number, vehicle_type) VALUES
  ('Renault Master', 'GH-482-KT', 'Fourgon'),
  ('Peugeot Partner', 'FR-219-LM', 'Utilitaire'),
  ('Iveco Daily', 'EZ-736-PB', 'Porteur 3,5 t');