-- Productos, existencias por sucursal y ventas con sus pagos. No emite facturas FEL.
-- Solo el personal ve estas tablas. Los costos y las ganancias, solo un administrador.

create table public.productos (
  id uuid primary key default gen_random_uuid(),
  codigo text unique check (codigo <> ''),
  nombre text not null check (nombre <> ''),
  categoria text not null default '',
  precio numeric(12, 2) not null default 0 check (precio >= 0),
  foto text,
  -- Variante de luxtor.gt de la que se copió, para actualizarla sin duplicarla.
  tienda_id bigint unique,
  activo boolean not null default true,
  creado timestamptz not null default now()
);
create table public.producto_costos (
  producto_id uuid primary key references public.productos (id) on delete cascade,
  costo numeric(12, 2) not null check (costo >= 0)
);
create table public.existencias (
  producto_id uuid references public.productos (id) on delete cascade,
  sucursal_id text references public.sucursales (id),
  cantidad int not null default 0,
  primary key (producto_id, sucursal_id)
);
create index on public.existencias (sucursal_id);

create table public.ventas (
  id uuid primary key,
  numero bigint generated always as identity unique,
  sucursal_id text not null references public.sucursales (id),
  orden_id uuid references public.ordenes (id) on delete set null,
  vendedor_id uuid references public.perfiles (id) on delete set null,
  cliente_nombre text not null default '',
  cliente_nit text not null default 'CF',
  cliente_telefono text not null default '',
  condicion text not null check (condicion in ('contado', 'credito')),
  descuento numeric(12, 2) not null default 0 check (descuento >= 0),
  total numeric(12, 2) not null check (total >= 0),
  -- Número de la factura hecha en el sistema de facturación.
  factura text not null default '',
  nota text not null default '',
  anulada timestamptz,
  creado timestamptz not null default now()
);
create index on public.ventas (creado);
create index on public.ventas (orden_id);
create index on public.ventas (sucursal_id);
create index on public.ventas (vendedor_id);

create table public.venta_items (
  id bigint generated always as identity primary key,
  venta_id uuid not null references public.ventas (id) on delete cascade,
  producto_id uuid references public.productos (id) on delete set null,
  nombre text not null check (nombre <> ''),
  cantidad int not null check (cantidad > 0),
  precio numeric(12, 2) not null check (precio >= 0)
);
create index on public.venta_items (venta_id);
create index on public.venta_items (producto_id);
create table public.venta_item_costos (
  item_id bigint primary key references public.venta_items (id) on delete cascade,
  costo numeric(12, 2) not null
);

create table public.venta_pagos (
  id bigint generated always as identity primary key,
  venta_id uuid not null references public.ventas (id) on delete cascade,
  metodo text not null check (metodo in ('efectivo', 'tarjeta', 'cuotas', 'transferencia', 'cheque')),
  monto numeric(12, 2) not null check (monto > 0),
  referencia text not null default '',
  autor_id uuid references public.perfiles (id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.venta_pagos (venta_id);
create index on public.venta_pagos (creado);
create index on public.venta_pagos (autor_id);

create table public.inventario_movimientos (
  id bigint generated always as identity primary key,
  producto_id uuid not null references public.productos (id) on delete cascade,
  sucursal_id text not null references public.sucursales (id),
  cantidad int not null check (cantidad <> 0),
  motivo text not null check (motivo in ('entrada', 'salida', 'venta', 'anulacion')),
  venta_id uuid references public.ventas (id) on delete set null,
  nota text not null default '',
  autor_id uuid references public.perfiles (id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.inventario_movimientos (producto_id, creado);
create index on public.inventario_movimientos (sucursal_id);
create index on public.inventario_movimientos (venta_id);
create index on public.inventario_movimientos (autor_id);

create function public.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = (select auth.uid()) and rol = 'admin');
$$;

-- Única forma de cambiar existencias: siempre deja historial.
create function public.mover(p_producto uuid, p_sucursal text, p_cantidad int, p_motivo text, p_venta uuid, p_nota text)
returns void language sql security definer set search_path = '' as $$
  insert into public.existencias as e (producto_id, sucursal_id, cantidad) values (p_producto, p_sucursal, p_cantidad)
    on conflict (producto_id, sucursal_id) do update set cantidad = e.cantidad + excluded.cantidad;
  insert into public.inventario_movimientos (producto_id, sucursal_id, cantidad, motivo, venta_id, nota, autor_id)
    values (p_producto, p_sucursal, p_cantidad, p_motivo, p_venta, p_nota, auth.uid());
$$;

create function public.ajustar_existencia(p_producto uuid, p_sucursal text, p_cantidad int, p_nota text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  perform public.mover(p_producto, p_sucursal, p_cantidad, case when p_cantidad > 0 then 'entrada' else 'salida' end, null, p_nota);
end $$;

-- p: {id, sucursal, orden, cliente, nit, telefono, condicion, descuento, nota,
--     items: [{producto, nombre, cantidad, precio}], pagos: [{metodo, monto, referencia}]}
-- El id lo pone la app: si se corta el internet y reintenta, la venta no se duplica.
create function public.registrar_venta(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v uuid := (p ->> 'id')::uuid;
  v_descuento numeric := round(coalesce((p ->> 'descuento')::numeric, 0), 2);
  v_total numeric;
  v_pagado numeric;
  x jsonb;
  v_item bigint;
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  if exists (select 1 from public.ventas where id = v) then return v; end if;
  select sum((i ->> 'cantidad')::int * round((i ->> 'precio')::numeric, 2)) - v_descuento into v_total
    from jsonb_array_elements(p -> 'items') i;
  if v_total is null then raise exception 'La venta no tiene productos'; end if;
  if v_total < 0 then raise exception 'El descuento es mayor que la venta'; end if;
  select coalesce(sum(round((i ->> 'monto')::numeric, 2)), 0) into v_pagado from jsonb_array_elements(p -> 'pagos') i;
  if v_pagado > v_total then raise exception 'Los pagos suman más que la venta'; end if;
  if p ->> 'condicion' = 'contado' and v_pagado <> v_total then raise exception 'En una venta al contado los pagos deben cubrir el total'; end if;

  insert into public.ventas (id, sucursal_id, orden_id, vendedor_id, cliente_nombre, cliente_nit, cliente_telefono, condicion, descuento, total, nota)
  values (v, p ->> 'sucursal', (p ->> 'orden')::uuid, auth.uid(), coalesce(p ->> 'cliente', ''), coalesce(nullif(p ->> 'nit', ''), 'CF'),
          coalesce(p ->> 'telefono', ''), p ->> 'condicion', v_descuento, v_total, coalesce(p ->> 'nota', ''));
  -- Siempre en el mismo orden, para que dos ventas simultáneas no se bloqueen entre sí.
  for x in select i from jsonb_array_elements(p -> 'items') i order by i ->> 'producto' loop
    insert into public.venta_items (venta_id, producto_id, nombre, cantidad, precio)
    values (v, (x ->> 'producto')::uuid, x ->> 'nombre', (x ->> 'cantidad')::int, round((x ->> 'precio')::numeric, 2)) returning id into v_item;
    if x ->> 'producto' is not null then
      insert into public.venta_item_costos select v_item, costo from public.producto_costos where producto_id = (x ->> 'producto')::uuid;
      perform public.mover((x ->> 'producto')::uuid, p ->> 'sucursal', -(x ->> 'cantidad')::int, 'venta', v, '');
    end if;
  end loop;
  insert into public.venta_pagos (venta_id, metodo, monto, referencia, autor_id)
  select v, i ->> 'metodo', round((i ->> 'monto')::numeric, 2), coalesce(i ->> 'referencia', ''), auth.uid()
    from jsonb_array_elements(p -> 'pagos') i;
  return v;
end $$;

create function public.abonar_venta(p_venta uuid, p_metodo text, p_monto numeric, p_referencia text) returns void
language plpgsql security definer set search_path = '' as $$
declare v public.ventas; v_saldo numeric;
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  select * into v from public.ventas where id = p_venta for update;
  if v.id is null or v.anulada is not null then raise exception 'La venta no existe o está anulada'; end if;
  select v.total - coalesce(sum(monto), 0) into v_saldo from public.venta_pagos where venta_id = p_venta;
  if round(p_monto, 2) > v_saldo then raise exception 'El abono es mayor que el saldo'; end if;
  insert into public.venta_pagos (venta_id, metodo, monto, referencia, autor_id)
  values (p_venta, p_metodo, round(p_monto, 2), p_referencia, auth.uid());
end $$;

create function public.anular_venta(p_venta uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare s text;
begin
  if not public.es_admin() then raise exception 'Solo un administrador puede anular ventas'; end if;
  update public.ventas set anulada = now() where id = p_venta and anulada is null returning sucursal_id into s;
  if s is null then raise exception 'La venta no existe o ya está anulada'; end if;
  perform public.mover(producto_id, s, sum(cantidad)::int, 'anulacion', p_venta, '')
    from public.venta_items where venta_id = p_venta and producto_id is not null group by producto_id order by producto_id;
end $$;

-- ───────────── Permisos ─────────────
do $$
declare t text;
begin
  foreach t in array array['productos','producto_costos','existencias','ventas','venta_items','venta_item_costos','venta_pagos','inventario_movimientos'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
  end loop;
  foreach t in array array['existencias','ventas','venta_items','venta_pagos','inventario_movimientos'] loop
    execute format('create policy personal_lee on public.%I for select to authenticated using ((select public.es_personal()))', t);
  end loop;
end $$;
grant insert, update on public.productos to authenticated;
create policy personal on public.productos for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
grant insert, update, delete on public.producto_costos to authenticated;
create policy admin on public.producto_costos for all to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy admin_lee on public.venta_item_costos for select to authenticated using ((select public.es_admin()));
-- De una venta ya hecha solo se puede anotar el número de factura.
grant update (factura) on public.ventas to authenticated;
create policy personal_factura on public.ventas for update to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));

revoke execute on function public.es_admin(), public.mover(uuid, text, int, text, uuid, text),
  public.ajustar_existencia(uuid, text, int, text), public.registrar_venta(jsonb),
  public.abonar_venta(uuid, text, numeric, text), public.anular_venta(uuid) from public, anon, authenticated;
grant execute on function public.es_admin(), public.ajustar_existencia(uuid, text, int, text), public.registrar_venta(jsonb),
  public.abonar_venta(uuid, text, numeric, text), public.anular_venta(uuid) to authenticated;
