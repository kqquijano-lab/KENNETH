-- Clientes de las ventas. Solo el personal los ve. Son aparte de las cuentas de la app (perfiles).
create table public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null check (nombre <> ''),
  nit text not null default 'CF' check (nit <> ''),
  telefono text not null default '',
  direccion text not null default '',
  creado timestamptz not null default now()
);
create unique index on public.clientes (nit, lower(nombre));
alter table public.clientes enable row level security;
revoke all on public.clientes from anon, authenticated;
grant select on public.clientes to authenticated;
create policy personal_lee on public.clientes for select to authenticated using ((select public.es_personal()));

-- Cada venta con nombre guarda al cliente, para no volver a escribirlo.
create function public.guardar_cliente_de_venta() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.clientes as c (nombre, nit, telefono) values (trim(new.cliente_nombre), new.cliente_nit, new.cliente_telefono)
    on conflict (nit, lower(nombre)) do update set telefono = excluded.telefono where excluded.telefono <> '';
  return null;
end $$;
revoke execute on function public.guardar_cliente_de_venta() from public, anon, authenticated;
create trigger guardar_cliente after insert on public.ventas for each row
  when (trim(new.cliente_nombre) <> '' and lower(trim(new.cliente_nombre)) <> 'consumidor final')
  execute function public.guardar_cliente_de_venta();
