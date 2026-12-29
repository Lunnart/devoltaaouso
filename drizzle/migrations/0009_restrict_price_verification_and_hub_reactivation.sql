DROP POLICY IF EXISTS "Equipe cadastra preços autorizados" ON public.material_prices;
DROP POLICY IF EXISTS "Equipe edita preços autorizados" ON public.material_prices;
DROP POLICY IF EXISTS "Gestor edita seu hub" ON public.hubs;

CREATE POLICY "Equipe cadastra preços autorizados" ON public.material_prices FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    public.manages_hub((SELECT auth.uid()), hub_id)
    AND verification_status IN ('nao_verificado', 'expirado')
  )
);

CREATE POLICY "Equipe edita preços autorizados" ON public.material_prices FOR UPDATE TO authenticated
USING (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR public.manages_hub((SELECT auth.uid()), hub_id)
)
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    public.manages_hub((SELECT auth.uid()), hub_id)
    AND verification_status IN ('nao_verificado', 'expirado')
  )
);

CREATE POLICY "Gestor edita seu hub" ON public.hubs FOR UPDATE TO authenticated
USING (
  public.manages_hub((SELECT auth.uid()), id)
  AND status = 'ativo'
)
WITH CHECK (
  public.manages_hub((SELECT auth.uid()), id)
  AND status = 'ativo'
);

DO $test$
DECLARE
  base public.material_prices%ROWTYPE;
  manager_id uuid;
  price_id uuid;
  hub_id uuid;
  affected integer;
BEGIN
  SELECT p.* INTO STRICT base
  FROM public.material_prices p
  JOIN public.materials m ON m.id = p.material_id AND m.active
  JOIN public.hubs h ON h.id = p.hub_id
  WHERE p.valid_from <= now()
  LIMIT 1;
  SELECT user_id INTO STRICT manager_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;
  hub_id := base.hub_id;

  BEGIN
    INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status)
    VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'nao_verificado')
    RETURNING id INTO price_id;

    DELETE FROM public.user_roles WHERE user_id = manager_id AND role = 'admin';
    INSERT INTO public.user_roles(user_id, role, hub_id)
    VALUES(manager_id, 'gestor_hub', hub_id)
    ON CONFLICT (user_id, role) DO UPDATE SET hub_id = EXCLUDED.hub_id;

    PERFORM set_config('request.jwt.claims', json_build_object('sub', manager_id, 'role', 'authenticated')::text, true);
    PERFORM set_config('role', 'authenticated', true);

    UPDATE public.material_prices SET buy_price_per_kg = base.buy_price_per_kg WHERE id = price_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN RAISE EXCEPTION 'Managers must still edit unverified prices'; END IF;

    BEGIN
      UPDATE public.material_prices SET verification_status = 'verificado' WHERE id = price_id;
      RAISE EXCEPTION 'Managers must not verify prices';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    BEGIN
      INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status)
      VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'verificado');
      RAISE EXCEPTION 'Managers must not insert verified prices';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    UPDATE public.hubs SET name = name WHERE id = hub_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 1 THEN RAISE EXCEPTION 'Managers must still edit active hubs'; END IF;

    PERFORM set_config('role', 'postgres', true);
    UPDATE public.hubs SET status = 'inativo' WHERE id = hub_id;
    PERFORM set_config('role', 'authenticated', true);

    UPDATE public.hubs SET status = 'ativo' WHERE id = hub_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN RAISE EXCEPTION 'Managers must not reactivate inactive hubs'; END IF;

    RAISE SQLSTATE 'P0002' USING MESSAGE = 'rollback successful test fixtures';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
END
$test$;