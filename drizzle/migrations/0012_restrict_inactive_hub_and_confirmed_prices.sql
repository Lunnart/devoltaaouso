CREATE OR REPLACE FUNCTION public.manages_hub(_user_id uuid, _hub_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT (
    _user_id = (SELECT auth.uid())
    OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role)
  ) AND EXISTS (
    SELECT 1
    FROM public.user_roles ur
    JOIN public.hubs h ON h.id = ur.hub_id
    WHERE ur.user_id = _user_id
      AND ur.role = 'gestor_hub'::public.app_role
      AND ur.hub_id = _hub_id
      AND h.status = 'ativo'
  );
$$;

COMMENT ON FUNCTION public.manages_hub(uuid, uuid) IS 'Verifica vínculo de gestão ativa somente para o próprio usuário autenticado ou administrador; hubs desativados encerram o acesso do gestor.';

ALTER TABLE public.material_prices
  ADD CONSTRAINT material_prices_confirmed_requires_verified
  CHECK (price_type <> 'cotacao_confirmada' OR verification_status = 'verificado');

DROP POLICY IF EXISTS "Equipe cadastra preços autorizados" ON public.material_prices;
DROP POLICY IF EXISTS "Equipe edita preços autorizados" ON public.material_prices;

CREATE POLICY "Equipe cadastra preços autorizados" ON public.material_prices FOR INSERT TO authenticated
WITH CHECK (
  (SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
  OR (
    public.manages_hub((SELECT auth.uid()), hub_id)
    AND verification_status IN ('nao_verificado', 'expirado')
    AND price_type <> 'cotacao_confirmada'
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
    AND price_type <> 'cotacao_confirmada'
  )
);

DO $test$
DECLARE
  base public.material_prices%ROWTYPE;
  manager_id uuid;
  manager_price_id uuid;
  admin_price_id uuid;
  affected integer;
  visible_count integer;
BEGIN
  SELECT p.* INTO STRICT base
  FROM public.material_prices p
  JOIN public.materials m ON m.id = p.material_id AND m.active
  JOIN public.hubs h ON h.id = p.hub_id AND h.status = 'ativo'
  LIMIT 1;
  SELECT user_id INTO STRICT manager_id FROM public.user_roles WHERE role = 'admin' LIMIT 1;

  BEGIN
    DELETE FROM public.user_roles WHERE user_id = manager_id AND role = 'admin';
    INSERT INTO public.user_roles(user_id, role, hub_id)
    VALUES(manager_id, 'gestor_hub', base.hub_id);

    PERFORM set_config('request.jwt.claims', json_build_object('sub', manager_id, 'role', 'authenticated')::text, true);
    PERFORM set_config('role', 'authenticated', true);

    IF NOT public.manages_hub(manager_id, base.hub_id) THEN
      RAISE EXCEPTION 'Managers must retain access to active hubs';
    END IF;

    SELECT count(*) INTO visible_count FROM public.material_prices WHERE id = base.id;
    IF visible_count <> 1 THEN
      RAISE EXCEPTION 'Managers must still read active hub prices';
    END IF;

    INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status, price_type)
    VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'nao_verificado', 'media_referencia')
    RETURNING id INTO manager_price_id;

    BEGIN
      INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status, price_type)
      VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'expirado', 'cotacao_confirmada');
      RAISE EXCEPTION 'Managers must not insert confirmed prices';
    EXCEPTION WHEN insufficient_privilege OR check_violation THEN
      NULL;
    END;

    BEGIN
      UPDATE public.material_prices
      SET price_type = 'cotacao_confirmada', verification_status = 'expirado'
      WHERE id = manager_price_id;
      RAISE EXCEPTION 'Managers must not update prices to confirmed';
    EXCEPTION WHEN insufficient_privilege OR check_violation THEN
      NULL;
    END;

    PERFORM set_config('role', 'postgres', true);
    UPDATE public.hubs SET status = 'inativo' WHERE id = base.hub_id;
    PERFORM set_config('role', 'authenticated', true);

    IF public.manages_hub(manager_id, base.hub_id) THEN
      RAISE EXCEPTION 'Deactivating a hub must end manager access';
    END IF;

    SELECT count(*) INTO visible_count FROM public.material_prices WHERE id IN (base.id, manager_price_id);
    IF visible_count <> 0 THEN
      RAISE EXCEPTION 'Managers must not read prices from inactive hubs';
    END IF;

    UPDATE public.material_prices SET buy_price_per_kg = base.buy_price_per_kg WHERE id = manager_price_id;
    GET DIAGNOSTICS affected = ROW_COUNT;
    IF affected <> 0 THEN
      RAISE EXCEPTION 'Managers must not update prices from inactive hubs';
    END IF;

    BEGIN
      INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status, price_type)
      VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'nao_verificado', 'media_referencia');
      RAISE EXCEPTION 'Managers must not insert prices into inactive hubs';
    EXCEPTION WHEN insufficient_privilege THEN
      NULL;
    END;

    PERFORM set_config('role', 'postgres', true);
    DELETE FROM public.user_roles WHERE user_id = manager_id AND role = 'gestor_hub';
    INSERT INTO public.user_roles(user_id, role) VALUES(manager_id, 'admin');
    PERFORM set_config('role', 'authenticated', true);

    SELECT count(*) INTO visible_count FROM public.material_prices WHERE id = base.id;
    IF visible_count <> 1 THEN
      RAISE EXCEPTION 'Administrators must retain inactive hub history access';
    END IF;

    INSERT INTO public.material_prices(material_id, hub_id, buy_price_per_kg, valid_from, verification_status, price_type)
    VALUES(base.material_id, base.hub_id, base.buy_price_per_kg, now(), 'verificado', 'cotacao_confirmada')
    RETURNING id INTO admin_price_id;

    IF admin_price_id IS NULL THEN
      RAISE EXCEPTION 'Administrators must be able to register verified confirmed prices';
    END IF;

    RAISE SQLSTATE 'P0002' USING MESSAGE = 'rollback successful test fixtures';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
END
$test$;