ALTER POLICY "Ver o próprio perfil" ON public.profiles
USING ((SELECT auth.uid()) = id);

COMMENT ON POLICY "Ver o próprio perfil" ON public.profiles
IS 'Somente o titular lê seus dados pessoais; administradores têm política própria.';

DO $test$
DECLARE
  admin_id uuid;
  manager_id uuid;
  test_hub_id uuid;
  target_hub_id uuid;
  visible integer;
BEGIN
  SELECT p.id INTO admin_id
  FROM public.profiles p
  JOIN public.user_roles ur ON ur.user_id = p.id AND ur.role = 'admin'
  LIMIT 1;

  SELECT p.id INTO manager_id
  FROM public.profiles p
  WHERE NOT EXISTS (
    SELECT 1 FROM public.user_roles ur
    WHERE ur.user_id = p.id AND ur.role = 'admin'
  )
  LIMIT 1;

  IF admin_id IS NULL OR manager_id IS NULL THEN
    RAISE EXCEPTION 'An administrator and a participant profile are required for the privacy regression';
  END IF;

  BEGIN
    INSERT INTO public.hubs(code, name, city, state)
    VALUES('__profile_privacy_test__', 'Teste temporário', 'Fortaleza', 'CE')
    RETURNING id INTO test_hub_id;

    INSERT INTO public.user_roles(user_id, role, hub_id)
    VALUES(manager_id, 'gestor_hub', test_hub_id)
    ON CONFLICT (user_id, role) DO UPDATE SET hub_id = EXCLUDED.hub_id;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);
    PERFORM set_config('role', 'authenticated', true);

    UPDATE public.profiles SET hub_id = test_hub_id WHERE id = admin_id;
    SELECT hub_id INTO target_hub_id FROM public.profiles WHERE id = admin_id;
    IF target_hub_id IS DISTINCT FROM test_hub_id THEN
      RAISE EXCEPTION 'The temporary hub fixture could not be prepared';
    END IF;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', manager_id, 'role', 'authenticated')::text, true);

    IF NOT public.manages_hub(manager_id, test_hub_id) THEN
      RAISE EXCEPTION 'Managers must retain their hub management role';
    END IF;

    SELECT count(*) INTO visible FROM public.profiles WHERE id = admin_id;
    IF visible <> 0 THEN
      RAISE EXCEPTION 'Hub managers must not read other members personal profiles';
    END IF;

    SELECT count(*) INTO visible FROM public.profiles WHERE id = manager_id;
    IF visible <> 1 THEN
      RAISE EXCEPTION 'Users must still read their own profile';
    END IF;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', admin_id, 'role', 'authenticated')::text, true);

    SELECT count(*) INTO visible FROM public.profiles WHERE id = manager_id;
    IF visible <> 1 THEN
      RAISE EXCEPTION 'Administrators must retain profile management access';
    END IF;

    RAISE SQLSTATE 'P0002' USING MESSAGE = 'rollback successful test fixtures';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
END
$test$;