-- Los formularios de papel (orden de trabajo, checklist y garantía), con firmas.

alter table public.vehiculos
  add column cliente_nit text not null default '',
  add column cliente_direccion text not null default '';

alter table public.ordenes
  -- Nombres y no cuentas: el cliente los lee, y no todo técnico tiene cuenta.
  add column tecnico text not null default '',
  add column tecnico2 text not null default '',
  add column vendedor text not null default '',
  add column cono text not null default '',
  -- Cuartos de tanque: 0 vacío, 4 lleno.
  add column combustible smallint check (combustible between 0 and 4),
  add column observaciones text not null default '',
  add column pertenencias text not null default '',
  add column calificacion text check (calificacion in ('muy_buena', 'buena', 'regular', 'mala'));

create table public.garantias (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  orden_id uuid not null unique references public.ordenes (id) on delete cascade,
  fecha date not null default (now() at time zone 'America/Guatemala')::date,
  factura text not null default '',
  sticker text not null default '',
  marchamo text not null default '',
  sellos text not null default '',
  -- [{"cantidad": 1, "nombre": "Neblineras", "meses": 12}]
  productos jsonb not null check (jsonb_typeof(productos) = 'array' and jsonb_array_length(productos) > 0),
  creado timestamptz not null default now()
);

create table public.orden_firmas (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  documento text not null check (documento in ('checklist', 'orden', 'garantia')),
  papel text not null check (papel in ('supervisor', 'tecnico', 'encargado', 'cliente')),
  nombre text not null check (trim(nombre) <> ''),
  -- Trazo SVG en un cuadro de 300 x 150. Solo letras M y L con números: se inserta en los documentos.
  trazo text not null check (trazo ~ '^M[ML0-9. ]+$' and length(trazo) <= 40000),
  autor_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado timestamptz not null default now(),
  unique (orden_id, documento, papel)
);
create index on public.orden_firmas (autor_id);

alter table public.garantias enable row level security;
alter table public.orden_firmas enable row level security;
revoke all on public.garantias, public.orden_firmas from anon, authenticated;
grant select, insert, update on public.garantias to authenticated;
grant select, delete on public.orden_firmas to authenticated;
-- La hora y quién la tomó los pone el servidor.
grant insert (orden_id, documento, papel, nombre, trazo) on public.orden_firmas to authenticated;

create policy leer on public.garantias for select to authenticated using (public.es_mi_orden(orden_id));
create policy personal on public.garantias for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
create policy leer on public.orden_firmas for select to authenticated
  using (public.es_mi_orden(orden_id) or (select public.es_personal()));
create policy personal_firma on public.orden_firmas for insert to authenticated with check ((select public.es_personal()));
-- Una firma no se edita. Solo un administrador la quita, para corregir y volver a firmar.
create policy admin_quita on public.orden_firmas for delete to authenticated using ((select public.es_admin()));

-- ───────────── Lo que el cliente ya firmó no se cambia ─────────────

create function public.firmado_por_cliente(p_orden uuid, p_documento text) returns boolean
language sql stable security definer set search_path = '' as $$
  -- Si la orden se está borrando ya no aparece aquí, y el borrado sigue.
  select exists (select 1 from public.orden_firmas f join public.ordenes o on o.id = f.orden_id
                 where f.orden_id = p_orden and f.documento = p_documento and f.papel = 'cliente');
$$;

-- Primer argumento: el documento. En ordenes, la fila misma es la orden.
create function public.proteger_firmado() returns trigger
language plpgsql security definer set search_path = '' as $$
declare fila jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
begin
  if public.firmado_por_cliente((fila ->> case when tg_table_name = 'ordenes' then 'id' else 'orden_id' end)::uuid, tg_argv[0]) then
    raise exception 'El cliente ya firmó este documento. Para corregirlo, un administrador debe quitar la firma';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
revoke execute on function public.firmado_por_cliente(uuid, text), public.proteger_firmado() from public, anon, authenticated;

create trigger proteger_firmado before insert or update or delete on public.orden_checklist
  for each row execute function public.proteger_firmado('checklist');
create trigger proteger_firmado before insert or update or delete on public.orden_golpes
  for each row execute function public.proteger_firmado('checklist');
create trigger proteger_firmado before update on public.ordenes for each row
  when ((old.cono, old.combustible, old.observaciones, old.pertenencias, old.kilometraje)
        is distinct from (new.cono, new.combustible, new.observaciones, new.pertenencias, new.kilometraje))
  execute function public.proteger_firmado('checklist');
create trigger proteger_firmado before update or delete on public.garantias
  for each row execute function public.proteger_firmado('garantia');

-- ───────────── El cliente califica el trabajo ─────────────

create function public.calificar_orden(p_orden uuid, p_calificacion text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (public.es_personal() or public.es_mi_orden(p_orden)) then raise exception 'No tienes acceso a esta orden'; end if;
  update public.ordenes set calificacion = p_calificacion where id = p_orden and estado in ('listo', 'entregado');
  if not found then raise exception 'Se califica cuando el carro está listo'; end if;
end $$;
revoke execute on function public.calificar_orden(uuid, text) from public, anon;
grant execute on function public.calificar_orden(uuid, text) to authenticated;
