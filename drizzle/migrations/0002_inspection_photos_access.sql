CREATE OR REPLACE FUNCTION public.can_access_report(_report_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.inspection_reports r
    WHERE r.id::text = _report_id
      AND (r.created_by = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  )
$$;

REVOKE EXECUTE ON FUNCTION public.can_access_report(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_report(text) TO authenticated;

CREATE POLICY "Report members read inspection photos" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'inspection-photos' AND public.can_access_report((storage.foldername(name))[1]));

CREATE POLICY "Report members upload inspection photos" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'inspection-photos' AND public.can_access_report((storage.foldername(name))[1]));

CREATE POLICY "Report members delete inspection photos" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'inspection-photos' AND public.can_access_report((storage.foldername(name))[1]));