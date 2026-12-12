CREATE OR REPLACE FUNCTION public.manages_hub(_user_id uuid, _hub_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT (
    _user_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  ) AND EXISTS (
    SELECT 1
    FROM public.user_roles
    WHERE user_id = _user_id
      AND role = 'gestor_hub'
      AND hub_id = _hub_id
  );
$$;

COMMENT ON FUNCTION public.manages_hub(uuid, uuid) IS 'Verifica vínculo de gestão somente para o próprio usuário autenticado ou administrador.';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_policies
    WHERE roles && ARRAY['public', 'anon']::name[]
      AND concat(qual, ' ', with_check) ~ '(^|[^A-Za-z0-9_.]|public\.)manages_hub\('
  ) THEN
    RAISE EXCEPTION 'a policy that calls manages_hub still applies to anon: restrict it to authenticated before revoking access';
  END IF;
END $$;

REVOKE EXECUTE ON FUNCTION public.manages_hub(uuid, uuid) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.manages_hub(uuid, uuid) TO authenticated, service_role;