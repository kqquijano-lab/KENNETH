-- Lo que se anota al vender y faltaba: vendedor, entrega, medio, banco o POS y número de cuotas.
-- Los servicios se venden como producto, pero no llevan existencias.
alter table public.productos add column es_servicio boolean not null default false;
alter table public.ventas add column entrega text not null default '', add column medio text not null default '';
alter table public.venta_pagos
  add column banco text not null default '',
  add column cuotas int check (cuotas between 2 and 48),
  add constraint cuotas_solo_en_cuotas check (cuotas is null or metodo = 'cuotas');

-- Igual que en 0005, más: vendedor, entrega, medio; en cada pago, banco y cuotas. Todos opcionales.
create or replace function public.registrar_venta(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := (p ->> 'id')::uuid;
  v_vendedor uuid := coalesce((p ->> 'vendedor')::uuid, auth.uid());
  v_descuento numeric := round(coalesce((p ->> 'descuento')::numeric, 0), 2);
  v_total numeric;
  v_pagado numeric;
  x jsonb;
  v_item bigint;
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  if exists (select 1 from public.ventas where id = v) then return v; end if;
  if not exists (select 1 from public.perfiles where id = v_vendedor and rol <> 'cliente') then
    raise exception 'El vendedor no es del equipo';
  end if;
  select sum((i ->> 'cantidad')::int * round((i ->> 'precio')::numeric, 2)) - v_descuento into v_total
    from jsonb_array_elements(p -> 'items') i;
  if v_total is null then raise exception 'La venta no tiene productos'; end if;
  if v_total < 0 then raise exception 'El descuento es mayor que la venta'; end if;
  select coalesce(sum(round((i ->> 'monto')::numeric, 2)), 0) into v_pagado from jsonb_array_elements(p -> 'pagos') i;
  if v_pagado > v_total then raise exception 'Los pagos suman más que la venta'; end if;
  if p ->> 'condicion' = 'contado' and v_pagado <> v_total then raise exception 'En una venta al contado los pagos deben cubrir el total'; end if;

  insert into public.ventas (id, sucursal_id, orden_id, vendedor_id, cliente_nombre, cliente_nit, cliente_telefono, condicion, descuento, total, nota, entrega, medio)
  values (v, p ->> 'sucursal', (p ->> 'orden')::uuid, v_vendedor, coalesce(p ->> 'cliente', ''), coalesce(nullif(p ->> 'nit', ''), 'CF'),
          coalesce(p ->> 'telefono', ''), p ->> 'condicion', v_descuento, v_total, coalesce(p ->> 'nota', ''),
          coalesce(p ->> 'entrega', ''), coalesce(p ->> 'medio', ''));
  -- Siempre en el mismo orden, para que dos ventas simultáneas no se bloqueen entre sí.
  for x in select i from jsonb_array_elements(p -> 'items') i order by i ->> 'producto' loop
    insert into public.venta_items (venta_id, producto_id, nombre, cantidad, precio)
    values (v, (x ->> 'producto')::uuid, x ->> 'nombre', (x ->> 'cantidad')::int, round((x ->> 'precio')::numeric, 2)) returning id into v_item;
    if x ->> 'producto' is not null then
      insert into public.venta_item_costos select v_item, costo from public.producto_costos where producto_id = (x ->> 'producto')::uuid;
      if not (select es_servicio from public.productos where id = (x ->> 'producto')::uuid) then
        perform public.mover((x ->> 'producto')::uuid, p ->> 'sucursal', -(x ->> 'cantidad')::int, 'venta', v, '');
      end if;
    end if;
  end loop;
  insert into public.venta_pagos (venta_id, metodo, monto, referencia, banco, cuotas, autor_id)
  select v, i ->> 'metodo', round((i ->> 'monto')::numeric, 2), coalesce(i ->> 'referencia', ''), coalesce(i ->> 'banco', ''), (i ->> 'cuotas')::int, auth.uid()
    from jsonb_array_elements(p -> 'pagos') i;
  return v;
end $$;

drop function public.abonar_venta(uuid, text, numeric, text);
create function public.abonar_venta(p_venta uuid, p_metodo text, p_monto numeric, p_referencia text, p_banco text default '', p_cuotas int default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.ventas; v_saldo numeric;
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  select * into v from public.ventas where id = p_venta for update;
  if v.id is null or v.anulada is not null then raise exception 'La venta no existe o está anulada'; end if;
  select v.total - coalesce(sum(monto), 0) into v_saldo from public.venta_pagos where venta_id = p_venta;
  if round(p_monto, 2) > v_saldo then raise exception 'El abono es mayor que el saldo'; end if;
  insert into public.venta_pagos (venta_id, metodo, monto, referencia, banco, cuotas, autor_id)
  values (p_venta, p_metodo, round(p_monto, 2), p_referencia, p_banco, p_cuotas, auth.uid());
end $$;

-- Devuelve lo que la venta realmente descontó, aunque después el producto pase a ser servicio o al revés.
create or replace function public.anular_venta(p_venta uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede anular ventas'; end if;
  update public.ventas set anulada = now() where id = p_venta and anulada is null returning sucursal_id into s;
  if s is null then raise exception 'La venta no existe o ya está anulada'; end if;
  perform public.mover(m.producto_id, s, m.n, 'anulacion', p_venta, '')
    from (select producto_id, -sum(cantidad)::int as n from public.inventario_movimientos
          where venta_id = p_venta and motivo = 'venta' group by producto_id order by producto_id) m;
end $$;

revoke execute on function public.abonar_venta(uuid, text, numeric, text, text, int) from public, anon, authenticated;
grant execute on function public.abonar_venta(uuid, text, numeric, text, text, int) to authenticated;
