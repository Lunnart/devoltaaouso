DROP POLICY "Preços são públicos" ON public.material_prices;
DROP POLICY "Admin gerencia preços" ON public.material_prices;
DROP POLICY "Gestor define preços do hub" ON public.material_prices;
DROP POLICY "Gestor atualiza preços do hub" ON public.material_prices;

CREATE POLICY "Visitantes consultam preços vigentes" ON public.material_prices FOR SELECT TO anon
USING (valid_to IS NULL AND valid_from <= now()
AND material_id IN (SELECT id FROM public.materials WHERE active = true)
AND hub_id IN (SELECT id FROM public.hubs WHERE status = 'ativo'));

CREATE POLICY "Usuários consultam preços autorizados" ON public.material_prices FOR SELECT TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role))
OR public.manages_hub((SELECT auth.uid()), hub_id)
OR (valid_to IS NULL AND valid_from <= now()
AND material_id IN (SELECT id FROM public.materials WHERE active = true)
AND hub_id IN (SELECT id FROM public.hubs WHERE status = 'ativo')));

CREATE POLICY "Equipe cadastra preços autorizados" ON public.material_prices FOR INSERT TO authenticated
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) OR public.manages_hub((SELECT auth.uid()), hub_id));
CREATE POLICY "Equipe edita preços autorizados" ON public.material_prices FOR UPDATE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) OR public.manages_hub((SELECT auth.uid()), hub_id))
WITH CHECK ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)) OR public.manages_hub((SELECT auth.uid()), hub_id));
CREATE POLICY "Admin exclui preços" ON public.material_prices FOR DELETE TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));

-- Regression checks run under real database roles. The inner subtransaction
-- rolls back every fixture and temporary state change on success or failure.
DO $test$
DECLARE
  base public.material_prices%ROWTYPE;
  expired_id uuid;
  future_id uuid;
  admin_id uuid;
  found_count integer;
BEGIN
  SELECT p.* INTO STRICT base FROM public.material_prices p
  JOIN public.materials m ON m.id=p.material_id AND m.active
  JOIN public.hubs h ON h.id=p.hub_id AND h.status='ativo'
  WHERE p.valid_to IS NULL AND p.valid_from <= now() LIMIT 1;
  SELECT user_id INTO STRICT admin_id FROM public.user_roles WHERE role='admin' LIMIT 1;
  BEGIN
    INSERT INTO public.material_prices(material_id,hub_id,buy_price_per_kg,valid_from,valid_to)
    VALUES(base.material_id,base.hub_id,base.buy_price_per_kg,now()-interval '2 days',now()-interval '1 day') RETURNING id INTO expired_id;
    INSERT INTO public.material_prices(material_id,hub_id,buy_price_per_kg,valid_from)
    VALUES(base.material_id,base.hub_id,base.buy_price_per_kg,now()+interval '1 day') RETURNING id INTO future_id;
    PERFORM set_config('role','anon',true);
    SELECT count(*) INTO found_count FROM public.material_prices WHERE id=base.id;
    IF found_count<>1 THEN RAISE EXCEPTION 'Visitors must see a current active price'; END IF;
    SELECT count(*) INTO found_count FROM public.material_prices WHERE id IN(expired_id,future_id);
    IF found_count<>0 THEN RAISE EXCEPTION 'Visitors must not see expired or future prices'; END IF;
    PERFORM set_config('role','postgres',true);
    UPDATE public.materials SET active=false WHERE id=base.material_id;
    PERFORM set_config('role','anon',true);
    SELECT count(*) INTO found_count FROM public.material_prices WHERE id=base.id;
    IF found_count<>0 THEN RAISE EXCEPTION 'Visitors must not see retired material prices'; END IF;
    PERFORM set_config('role','postgres',true);
    UPDATE public.materials SET active=true WHERE id=base.material_id;
    UPDATE public.hubs SET status='inativo' WHERE id=base.hub_id;
    PERFORM set_config('role','anon',true);
    SELECT count(*) INTO found_count FROM public.material_prices WHERE id=base.id;
    IF found_count<>0 THEN RAISE EXCEPTION 'Visitors must not see inactive hub prices'; END IF;
    PERFORM set_config('role','postgres',true);
    UPDATE public.materials SET active=false WHERE id=base.material_id;
    PERFORM set_config('request.jwt.claims',json_build_object('sub',admin_id,'role','authenticated')::text,true);
    PERFORM set_config('role','authenticated',true);
    SELECT count(*) INTO found_count FROM public.material_prices WHERE id IN(base.id,expired_id,future_id);
    IF found_count<>3 THEN RAISE EXCEPTION 'Administrators must retain full history access'; END IF;
    RAISE SQLSTATE 'P0002' USING MESSAGE='rollback successful test fixtures';
  EXCEPTION WHEN no_data_found THEN
    NULL;
  END;
END
$test$;