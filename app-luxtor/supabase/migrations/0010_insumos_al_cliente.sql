-- Los insumos se le cobran al cliente y no cuentan como mano de obra: el técnico gana solo sobre la instalación.
alter table public.venta_items add column es_insumo boolean not null default false;

-- Igual que en 0006, más: `insumo` en cada renglón.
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
    insert into public.venta_items (venta_id, producto_id, nombre, cantidad, precio, es_insumo)
    values (v, (x ->> 'producto')::uuid, x ->> 'nombre', (x ->> 'cantidad')::int, round((x ->> 'precio')::numeric, 2), coalesce((x ->> 'insumo')::boolean, false)) returning id into v_item;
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

-- Igual que en 0009, sin contar los insumos cobrados.
create or replace function public.ganancias_tecnicos(p_desde timestamptz, p_hasta timestamptz)
returns table (tecnico_id uuid, tecnico text, orden_id uuid, numero bigint, titulo text, carro text, fecha timestamptz, cobrada boolean,
               instalacion numeric, comision numeric, tecnicos int, ganado numeric, calificacion text, calificacion_nota text, calificacion_origen text)
language sql stable security definer set search_path = '' as $$
  with trabajos as (
    select o.*, c.comision, num_nonnulls(o.instalador_id, o.instalador2_id) as n, h.marca || ' ' || h.linea || ' · ' || h.placa as carro,
           v.id as venta, greatest(c.terminada, v.creado) as cuando,
           coalesce((select sum(i.cantidad * i.precio) from public.venta_items i left join public.productos p on p.id = i.producto_id
                     where i.venta_id = v.id and not i.es_insumo and (i.producto_id is null or p.es_servicio)), 0) as monto
    from public.ordenes o
    join public.orden_comisiones c on c.orden_id = o.id
    join public.vehiculos h on h.id = o.vehiculo_id
    left join public.ventas v on v.orden_id = o.id and v.anulada is null
    where o.estado in ('listo', 'entregado')
  )
  select f.id, f.nombre, t.id, t.numero, t.titulo, t.carro, t.cuando, t.venta is not null, t.monto, t.comision, t.n,
         round(t.monto * t.comision / 100 / t.n, 2), t.calificacion, t.calificacion_nota, t.calificacion_origen
  from trabajos t join public.perfiles f on f.id in (t.instalador_id, t.instalador2_id)
  where t.cuando >= p_desde and t.cuando < p_hasta
    and (public.es_admin() or (f.rol <> 'cliente' and f.id = auth.uid()))
  order by t.cuando desc;
$$;
