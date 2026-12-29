-- Golpes marcados sobre el dibujo del carro, kilometraje y próxima revisión.

alter table public.ordenes
  add column kilometraje int check (kilometraje between 0 and 9999999),
  add column proxima_fecha date,
  add column proxima_km int check (proxima_km between 0 and 9999999),
  add column proxima_nota text not null default '';

create table public.orden_golpes (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  tipo text not null check (tipo in ('rayon', 'golpe', 'quebrado', 'falta')),
  -- Posición sobre el dibujo, de 0 a 1.
  x real not null check (x between 0 and 1),
  y real not null check (y between 0 and 1),
  nota text not null default '',
  creado timestamptz not null default now()
);
create index on public.orden_golpes (orden_id);

alter table public.orden_golpes enable row level security;
revoke all on public.orden_golpes from anon, authenticated;
grant select, insert, update, delete on public.orden_golpes to authenticated;
create policy leer on public.orden_golpes for select to authenticated using (public.es_mi_orden(orden_id));
create policy personal on public.orden_golpes for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));

-- El kilometraje es opcional: la versión 1.0.0 de la app sigue funcionando sin enviarlo.
drop function public.crear_orden(uuid, text, text, text, date, text[], jsonb);
create function public.crear_orden(
  p_vehiculo uuid, p_sucursal text, p_titulo text, p_descripcion text,
  p_entrega date, p_trabajos text[], p_checklist jsonb, p_kilometraje int default null
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare o uuid;
begin
  insert into public.ordenes (vehiculo_id, sucursal_id, tecnico_id, titulo, descripcion, entrega_estimada, kilometraje)
  values (p_vehiculo, p_sucursal, auth.uid(), p_titulo, p_descripcion, p_entrega, p_kilometraje) returning id into o;
  insert into public.orden_trabajos (orden_id, nombre, posicion)
  select o, t, i from unnest(p_trabajos) with ordinality as x (t, i);
  insert into public.orden_checklist (orden_id, categoria, nombre, posicion)
  select o, e ->> 'categoria', e ->> 'nombre', i
    from jsonb_array_elements(p_checklist) with ordinality as x (e, i);
  return o;
end $$;
revoke execute on function public.crear_orden(uuid, text, text, text, date, text[], jsonb, int) from public, anon;
grant execute on function public.crear_orden(uuid, text, text, text, date, text[], jsonb, int) to authenticated;
