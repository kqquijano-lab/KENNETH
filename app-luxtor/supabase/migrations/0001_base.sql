-- LUXTOR · Fase 1: vehículos, órdenes de trabajo, checklist, archivos y fototeca.
-- Regla general: el personal ve y edita todo; el cliente solo LEE lo de sus carros.

create table public.sucursales (
  id text primary key,
  nombre text not null,
  direccion text not null,
  horario text not null default '',
  telefono text not null default '',
  mapa text not null default '',
  orden int not null default 0,
  activa boolean not null default true
);

create table public.perfiles (
  id uuid primary key references auth.users (id) on delete cascade,
  nombre text not null default '',
  email text not null default '',
  telefono text not null default '',
  rol text not null default 'cliente' check (rol in ('cliente', 'tecnico', 'admin')),
  creado timestamptz not null default now()
);

create table public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references public.perfiles (id) on delete set null,
  cliente_nombre text not null default '',
  cliente_telefono text not null default '',
  placa text not null unique check (placa ~ '^[A-Z0-9]{3,10}$'),
  marca text not null,
  linea text not null,
  modelo int not null check (modelo between 1900 and 2100),
  color text not null default '',
  foto text,
  -- Código de un solo uso con el que el cliente vincula el carro a su cuenta.
  codigo text unique,
  creado timestamptz not null default now()
);
create index on public.vehiculos (cliente_id);

create table public.ordenes (
  id uuid primary key default gen_random_uuid(),
  numero bigint generated always as identity unique,
  vehiculo_id uuid not null references public.vehiculos (id) on delete restrict,
  sucursal_id text references public.sucursales (id),
  tecnico_id uuid references public.perfiles (id) on delete set null,
  titulo text not null,
  descripcion text not null default '',
  estado text not null default 'recibido'
    check (estado in ('recibido', 'diagnostico', 'en_proceso', 'control', 'listo', 'entregado')),
  entrega_estimada date,
  creado timestamptz not null default now()
);
create index on public.ordenes (vehiculo_id);

create table public.orden_trabajos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  nombre text not null,
  hecho boolean not null default false,
  posicion int not null default 0
);
create index on public.orden_trabajos (orden_id);

create table public.orden_checklist (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  categoria text not null,
  nombre text not null,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'ok', 'detalle', 'na')),
  nota text not null default '',
  posicion int not null default 0
);
create index on public.orden_checklist (orden_id);

create table public.orden_archivos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  modulo text not null check (modulo in ('recepcion', 'avance', 'documento', 'resultado')),
  tipo text not null check (tipo in ('foto', 'video', 'documento')),
  ruta text not null,
  nombre text not null default '',
  nota text not null default '',
  autor_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.orden_archivos (orden_id);

create table public.orden_eventos (
  id bigint generated always as identity primary key,
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  estado text not null,
  creado timestamptz not null default now()
);
create index on public.orden_eventos (orden_id);

create table public.fototeca (
  id uuid primary key default gen_random_uuid(),
  titulo text not null,
  vehiculo text not null default '',
  categoria text not null,
  ruta text not null,
  creado timestamptz not null default now()
);

-- ───────────── Funciones de apoyo ─────────────

create function public.es_personal() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles
                 where id = (select auth.uid()) and rol in ('tecnico', 'admin'));
$$;

create function public.es_mi_vehiculo(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.vehiculos
                 where id = v and cliente_id = (select auth.uid()));
$$;

create function public.es_mi_orden(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ordenes x join public.vehiculos v on v.id = x.vehiculo_id
                 where x.id = o and v.cliente_id = (select auth.uid()));
$$;

-- Rutas en el bucket privado: <orden_id>/archivo  o  vehiculos/<vehiculo_id>/archivo
create function public.es_mi_archivo(ruta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.vehiculos v left join public.ordenes x on x.vehiculo_id = v.id
    where v.cliente_id = (select auth.uid())
      and (split_part(ruta, '/', 1) = x.id::text
           or (split_part(ruta, '/', 1) = 'vehiculos' and split_part(ruta, '/', 2) = v.id::text)));
$$;

-- Toda cuenta nueva nace como cliente, diga lo que diga el formulario.
create function public.al_crear_usuario() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.perfiles (id, email, nombre, telefono)
  values (new.id, coalesce(new.email, ''),
          coalesce(new.raw_user_meta_data ->> 'nombre', ''),
          coalesce(new.raw_user_meta_data ->> 'telefono', ''));
  return new;
end $$;
create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.al_crear_usuario();

create function public.registrar_evento() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    insert into public.orden_eventos (orden_id, estado) values (new.id, new.estado);
  end if;
  return new;
end $$;
create trigger registrar_evento after insert or update of estado on public.ordenes
  for each row execute function public.registrar_evento();

-- Código legible (sin 0/O ni 1/I/L), de una fuente aleatoria criptográfica.
create function public.generar_codigo() returns text
language plpgsql volatile set search_path = '' as $$
declare
  letras constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  resultado text := '';
  b int;
begin
  while length(resultado) < 8 loop
    -- El byte 0 de un UUID v4 es completamente aleatorio.
    b := get_byte(uuid_send(gen_random_uuid()), 0);
    if b < 248 then
      resultado := resultado || substr(letras, b % 31 + 1, 1);
    end if;
  end loop;
  return resultado;
end $$;
alter table public.vehiculos alter column codigo set default public.generar_codigo();

-- ───────────── Acciones ─────────────

create function public.reclamar_vehiculo(p_placa text, p_codigo text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v uuid;
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  update public.vehiculos
     set cliente_id = auth.uid(), codigo = null
   where placa = regexp_replace(upper(p_placa), '[^A-Z0-9]', '', 'g')
     and codigo = regexp_replace(upper(p_codigo), '[^A-Z0-9]', '', 'g')
  returning id into v;
  if v is null then
    raise exception 'La placa y el código no coinciden, o el código ya se usó';
  end if;
  return v;
end $$;

-- Genera un código nuevo. El dueño actual conserva el acceso hasta que alguien lo use.
create function public.renovar_codigo(p_vehiculo uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare c text;
begin
  if not public.es_personal() then raise exception 'Solo el personal puede hacer esto'; end if;
  update public.vehiculos set codigo = public.generar_codigo() where id = p_vehiculo returning codigo into c;
  if c is null then raise exception 'Vehículo no encontrado'; end if;
  return c;
end $$;

create function public.crear_orden(
  p_vehiculo uuid, p_sucursal text, p_titulo text, p_descripcion text,
  p_entrega date, p_trabajos text[], p_checklist jsonb
) returns uuid
language plpgsql security invoker set search_path = '' as $$
declare o uuid;
begin
  insert into public.ordenes (vehiculo_id, sucursal_id, tecnico_id, titulo, descripcion, entrega_estimada)
  values (p_vehiculo, p_sucursal, auth.uid(), p_titulo, p_descripcion, p_entrega) returning id into o;
  insert into public.orden_trabajos (orden_id, nombre, posicion)
  select o, t, i from unnest(p_trabajos) with ordinality as x (t, i);
  insert into public.orden_checklist (orden_id, categoria, nombre, posicion)
  select o, e ->> 'categoria', e ->> 'nombre', i
    from jsonb_array_elements(p_checklist) with ordinality as x (e, i);
  return o;
end $$;

create function public.cambiar_rol(p_email text, p_rol text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin') then
    raise exception 'Solo un administrador puede cambiar roles';
  end if;
  if lower(trim(p_email)) = (select lower(email) from public.perfiles where id = auth.uid()) then
    raise exception 'No puedes cambiar tu propio rol';
  end if;
  update public.perfiles set rol = p_rol where lower(email) = lower(trim(p_email));
  if not found then raise exception 'No hay ninguna cuenta con ese correo. Primero debe registrarse en la app'; end if;
end $$;

-- Apple y Google exigen poder borrar la cuenta desde la app.
create function public.eliminar_mi_cuenta() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Inicia sesión primero'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ───────────── Permisos ─────────────

alter table public.sucursales enable row level security;
alter table public.perfiles enable row level security;
alter table public.vehiculos enable row level security;
alter table public.ordenes enable row level security;
alter table public.orden_trabajos enable row level security;
alter table public.orden_checklist enable row level security;
alter table public.orden_archivos enable row level security;
alter table public.orden_eventos enable row level security;
alter table public.fototeca enable row level security;

revoke all on all tables in schema public from anon, authenticated;
grant select on all tables in schema public to authenticated;
grant insert, update, delete on public.sucursales, public.vehiculos, public.ordenes, public.orden_trabajos,
  public.orden_checklist, public.orden_archivos, public.fototeca to authenticated;
-- El rol y el correo no se pueden editar directamente: solo nombre y teléfono.
grant update (nombre, telefono) on public.perfiles to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on all functions in schema public to authenticated;

create policy leer on public.sucursales for select to authenticated using (true);
create policy personal on public.sucursales for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
create policy leer on public.fototeca for select to authenticated using (true);
create policy personal on public.fototeca for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));

create policy leer on public.perfiles for select to authenticated
  using (id = (select auth.uid()) or (select public.es_personal()));
create policy editar on public.perfiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy leer on public.vehiculos for select to authenticated using (cliente_id = (select auth.uid()));
create policy personal on public.vehiculos for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));

create policy leer on public.ordenes for select to authenticated using (public.es_mi_vehiculo(vehiculo_id));
create policy personal on public.ordenes for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));

create policy leer on public.orden_trabajos for select to authenticated using (public.es_mi_orden(orden_id));
create policy personal on public.orden_trabajos for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
create policy leer on public.orden_checklist for select to authenticated using (public.es_mi_orden(orden_id));
create policy personal on public.orden_checklist for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
create policy leer on public.orden_archivos for select to authenticated using (public.es_mi_orden(orden_id));
create policy personal on public.orden_archivos for all to authenticated
  using ((select public.es_personal())) with check ((select public.es_personal()));
create policy leer on public.orden_eventos for select to authenticated
  using (public.es_mi_orden(orden_id) or (select public.es_personal()));

-- ───────────── Archivos (Supabase Storage) ─────────────

insert into storage.buckets (id, name, public) values
  ('ordenes', 'ordenes', false), ('fototeca', 'fototeca', true);

create policy luxtor_cliente_lee on storage.objects for select to authenticated
  using (bucket_id = 'ordenes' and public.es_mi_archivo(name));
create policy luxtor_personal on storage.objects for all to authenticated
  using (bucket_id in ('ordenes', 'fototeca') and (select public.es_personal()))
  with check (bucket_id in ('ordenes', 'fototeca') and (select public.es_personal()));
