-- Cada técnico ve solo sus órdenes y lo que gana en ellas. Además: insumos y calificaciones.

-- ───────────── Vendedor y técnico dejan de ser lo mismo ─────────────
-- vendedor: recibe carros, vende y ve todo el taller. tecnico: solo las órdenes donde está asignado.
alter table public.perfiles drop constraint perfiles_rol_check;
-- Quien ya era del equipo conserva lo que podía hacer; un administrador decide quién es técnico.
update public.perfiles set rol = 'vendedor' where rol = 'tecnico';
alter table public.perfiles add constraint perfiles_rol_check check (rol in ('cliente', 'tecnico', 'vendedor', 'admin'));

create or replace function public.es_personal() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles
                 where id = (select auth.uid()) and rol in ('vendedor', 'admin'));
$$;

create table public.ajustes (
  id boolean primary key default true check (id),
  -- Porcentaje de la instalación que le toca al técnico. El resto es de Luxtor.
  comision_tecnico numeric(5, 2) not null default 40 check (comision_tecnico between 0 and 100)
);
insert into public.ajustes default values;

alter table public.ordenes
  add column instalador_id uuid references public.perfiles (id) on delete set null,
  add column instalador2_id uuid references public.perfiles (id) on delete set null,
  add column calificacion_nota text not null default '',
  add column calificacion_origen text check (calificacion_origen in ('cliente', 'taller')),
  -- Para que el cliente califique desde un enlace, sin cuenta.
  add column codigo_publico uuid not null unique default gen_random_uuid(),
  add constraint instaladores_distintos check (instalador_id <> instalador2_id);
create index on public.ordenes (instalador_id);
create index on public.ordenes (instalador2_id);

-- Aparte de la orden, porque el cliente lee la suya completa. Nadie la lee directo: solo las funciones.
create table public.orden_comisiones (
  orden_id uuid primary key references public.ordenes (id) on delete cascade,
  terminada timestamptz not null default now(),
  -- Se copia al terminar: si después cambia el porcentaje, lo ya ganado no cambia.
  comision numeric(5, 2) not null
);
alter table public.orden_comisiones enable row level security;
revoke all on public.orden_comisiones from anon, authenticated;

create function public.es_mi_trabajo(o uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ordenes x join public.perfiles p on p.id = (select auth.uid()) and p.rol = 'tecnico'
                 where x.id = o and p.id in (x.instalador_id, x.instalador2_id));
$$;
create function public.es_carro_que_trabajo(v uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ordenes x where x.vehiculo_id = v and public.es_mi_trabajo(x.id));
$$;
create policy tecnico_lee on public.vehiculos for select to authenticated using (public.es_carro_que_trabajo(id));
create policy tecnico_lee on public.ordenes for select to authenticated using (public.es_mi_trabajo(id));
create policy tecnico_avanza on public.ordenes for update to authenticated
  using (public.es_mi_trabajo(id)) with check (public.es_mi_trabajo(id));
do $$
declare t text;
begin
  foreach t in array array['orden_trabajos', 'orden_checklist', 'orden_golpes', 'orden_archivos', 'garantias'] loop
    execute format('create policy tecnico on public.%I for all to authenticated using (public.es_mi_trabajo(orden_id)) with check (public.es_mi_trabajo(orden_id))', t);
  end loop;
end $$;
create policy tecnico_lee on public.orden_eventos for select to authenticated using (public.es_mi_trabajo(orden_id));
create policy tecnico_lee on public.orden_firmas for select to authenticated using (public.es_mi_trabajo(orden_id));
create policy tecnico_firma on public.orden_firmas for insert to authenticated with check (public.es_mi_trabajo(orden_id));

create function public.es_archivo_de_mi_trabajo(ruta text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.ordenes x where public.es_mi_trabajo(x.id)
    and (split_part(ruta, '/', 1) = x.id::text
         or (split_part(ruta, '/', 1) = 'vehiculos' and split_part(ruta, '/', 2) = x.vehiculo_id::text)));
$$;
create policy luxtor_tecnico on storage.objects for all to authenticated
  using (bucket_id = 'ordenes' and public.es_archivo_de_mi_trabajo(name))
  with check (bucket_id = 'ordenes' and public.es_archivo_de_mi_trabajo(name));

-- ───────────── Insumos ─────────────

create table public.orden_insumos (
  id uuid primary key default gen_random_uuid(),
  orden_id uuid not null references public.ordenes (id) on delete cascade,
  tecnico_id uuid references public.perfiles (id) on delete set null,
  nombre text not null check (trim(nombre) <> ''),
  cantidad int not null default 1 check (cantidad > 0),
  -- Lo que vale cada unidad.
  costo numeric(12, 2) not null check (costo >= 0),
  autor_id uuid default auth.uid() references public.perfiles (id) on delete set null,
  creado timestamptz not null default now()
);
create index on public.orden_insumos (orden_id);
create index on public.orden_insumos (tecnico_id, creado);
create index on public.orden_insumos (autor_id);

alter table public.ajustes enable row level security;
alter table public.orden_insumos enable row level security;
revoke all on public.ajustes, public.orden_insumos from anon, authenticated;
grant select, update (comision_tecnico) on public.ajustes to authenticated;
grant select, delete, insert (orden_id, tecnico_id, nombre, cantidad, costo) on public.orden_insumos to authenticated;
create policy personal_lee on public.ajustes for select to authenticated using ((select public.es_personal()));
create policy admin_cambia on public.ajustes for update to authenticated
  using ((select public.es_admin())) with check ((select public.es_admin()));
create policy personal_lee on public.orden_insumos for select to authenticated using ((select public.es_personal()));
create policy personal_anota on public.orden_insumos for insert to authenticated with check ((select public.es_personal()));
create policy quien_anoto_quita on public.orden_insumos for delete to authenticated
  using ((select public.es_admin()) or (autor_id = (select auth.uid()) and ((select public.es_personal()) or public.es_mi_trabajo(orden_id))));
create policy tecnico_lee on public.orden_insumos for select to authenticated using (public.es_mi_trabajo(orden_id));
create policy tecnico_anota on public.orden_insumos for insert to authenticated with check (public.es_mi_trabajo(orden_id));

-- El personal ya no escribe directo la comisión, la fecha de terminado (orden_comisiones) ni la calificación.
revoke insert, update on public.ordenes from authenticated;
grant insert (vehiculo_id, sucursal_id, tecnico_id, titulo, descripcion, entrega_estimada, kilometraje) on public.ordenes to authenticated;
grant update (vehiculo_id, sucursal_id, titulo, descripcion, estado, entrega_estimada, kilometraje, proxima_fecha, proxima_km, proxima_nota,
  tecnico, tecnico2, vendedor, cono, combustible, observaciones, pertenencias, instalador_id, instalador2_id) on public.ordenes to authenticated;

create function public.cuidar_comision() returns trigger
language plpgsql security definer set search_path = '' as $$
declare terminada boolean := exists (select 1 from public.orden_comisiones where orden_id = new.id);
begin
  if not public.es_admin() and (terminada or not public.es_personal()) and (
       -- Si se borra la cuenta de un técnico, su lugar queda vacío y eso sí se permite.
       (new.instalador_id is distinct from old.instalador_id and (new.instalador_id is not null or exists (select 1 from public.perfiles where id = old.instalador_id)))
    or (new.instalador2_id is distinct from old.instalador2_id and (new.instalador2_id is not null or exists (select 1 from public.perfiles where id = old.instalador2_id)))
  ) then
    raise exception 'Solo un vendedor puede cambiar a los técnicos, y al terminar el trabajo solo un administrador';
  end if;
  if not terminada and new.estado in ('listo', 'entregado') then
    insert into public.orden_comisiones (orden_id, comision) select new.id, comision_tecnico from public.ajustes;
  end if;
  return new;
end $$;
create trigger cuidar_comision before update on public.ordenes for each row execute function public.cuidar_comision();

-- Un renglón por técnico y cobro. Cuenta la instalación (servicios), no los productos, y se reparte igual si son dos técnicos.
-- Cada técnico ve solo lo suyo; un administrador ve a todos.
create function public.ganancias_tecnicos(p_desde timestamptz, p_hasta timestamptz)
returns table (tecnico_id uuid, tecnico text, orden_id uuid, numero bigint, titulo text, carro text, fecha timestamptz, cobrada boolean,
               instalacion numeric, comision numeric, tecnicos int, ganado numeric, calificacion text, calificacion_nota text, calificacion_origen text)
language sql stable security definer set search_path = '' as $$
  with trabajos as (
    select o.*, c.comision, num_nonnulls(o.instalador_id, o.instalador2_id) as n, h.marca || ' ' || h.linea || ' · ' || h.placa as carro,
           v.id as venta, greatest(c.terminada, v.creado) as cuando,
           coalesce((select sum(i.cantidad * i.precio) from public.venta_items i left join public.productos p on p.id = i.producto_id
                     where i.venta_id = v.id and (i.producto_id is null or p.es_servicio)), 0) as monto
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

-- ───────────── Calificaciones ─────────────

drop function public.calificar_orden(uuid, text);
create function public.calificar_orden(p_orden uuid, p_calificacion text, p_nota text default '') returns void
language plpgsql security definer set search_path = '' as $$
declare o public.ordenes; del_taller boolean := public.es_personal();
begin
  if not (del_taller or public.es_mi_orden(p_orden)) then raise exception 'No tienes acceso a esta orden'; end if;
  select * into o from public.ordenes where id = p_orden for update;
  if o.id is null or o.estado not in ('listo', 'entregado') then raise exception 'Se califica cuando el carro está listo'; end if;
  if del_taller and auth.uid() in (o.instalador_id, o.instalador2_id) then
    raise exception 'Quien hizo el trabajo no puede anotar su propia calificación';
  end if;
  if del_taller and o.calificacion_origen = 'cliente' then raise exception 'El cliente ya calificó este trabajo'; end if;
  update public.ordenes set calificacion = p_calificacion, calificacion_nota = left(trim(p_nota), 500),
    calificacion_origen = case when del_taller then 'taller' else 'cliente' end where id = p_orden;
end $$;

-- Lo mínimo para que el cliente reconozca su trabajo desde el enlace.
create function public.ver_calificacion(p_codigo uuid) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('titulo', o.titulo, 'carro', v.marca || ' ' || v.linea, 'tecnico', o.tecnico,
    'lista', o.estado in ('listo', 'entregado'), 'calificada', o.calificacion_origen is not distinct from 'cliente')
  from public.ordenes o join public.vehiculos v on v.id = o.vehiculo_id where o.codigo_publico = p_codigo;
$$;
create function public.calificar_con_codigo(p_codigo uuid, p_calificacion text, p_nota text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_calificacion is null then raise exception 'Falta la calificación'; end if;
  update public.ordenes set calificacion = p_calificacion, calificacion_nota = left(trim(coalesce(p_nota, '')), 500), calificacion_origen = 'cliente'
   where codigo_publico = p_codigo and estado in ('listo', 'entregado') and calificacion_origen is distinct from 'cliente';
  if not found then raise exception 'Este trabajo ya se calificó o todavía no está listo'; end if;
end $$;

revoke execute on function public.cuidar_comision(), public.es_mi_trabajo(uuid), public.es_carro_que_trabajo(uuid), public.es_archivo_de_mi_trabajo(text), public.ganancias_tecnicos(timestamptz, timestamptz), public.calificar_orden(uuid, text, text),
  public.ver_calificacion(uuid), public.calificar_con_codigo(uuid, text, text) from public, anon, authenticated;
grant execute on function public.es_mi_trabajo(uuid), public.es_carro_que_trabajo(uuid), public.es_archivo_de_mi_trabajo(text), public.ganancias_tecnicos(timestamptz, timestamptz), public.calificar_orden(uuid, text, text) to authenticated;
grant execute on function public.ver_calificacion(uuid), public.calificar_con_codigo(uuid, text, text) to anon, authenticated;
