-- Falla (y detiene el script) si algún permiso no se comporta como se espera.
create function pg_temp.debe_fallar(q text, que text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok  bloqueado: %', que; return; end;
  raise exception 'FALLO: se permitió %', que;
end $$;
create function pg_temp.es(q text, esperado text, que text) returns void language plpgsql as $$
declare r text;
begin
  execute q into r;
  if r is distinct from esperado then raise exception 'FALLO %: esperaba %, dio %', que, esperado, r; end if;
  raise notice 'ok  %', que;
end $$;

insert into auth.users values
  ('00000000-0000-0000-0000-00000000000a', 'admin@x.gt', '{"nombre":"Admin"}'),
  ('00000000-0000-0000-0000-00000000000b', 'tec@x.gt', '{"nombre":"Tec","rol":"admin"}'),
  ('00000000-0000-0000-0000-0000000000c1', 'ana@x.gt', '{}'),
  ('00000000-0000-0000-0000-0000000000c2', 'beto@x.gt', '{}');
select pg_temp.es($$select string_agg(distinct rol, ',') from public.perfiles$$, 'cliente', 'toda cuenta nace como cliente');
update public.perfiles set rol = 'admin' where email = 'admin@x.gt';

set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
select public.cambiar_rol('TEC@x.gt', 'vendedor');
select pg_temp.debe_fallar($$select public.cambiar_rol('nadie@x.gt','tecnico')$$, 'rol a correo inexistente');
select pg_temp.debe_fallar($$select public.cambiar_rol('admin@x.gt','cliente')$$, 'que el admin se quite su rol');

set request.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.debe_fallar($$select public.cambiar_rol('ana@x.gt','admin')$$, 'que un técnico cambie roles');
insert into public.vehiculos (id, placa, marca, linea, modelo) values
  ('10000000-0000-0000-0000-000000000001', 'P123ABC', 'Toyota', 'Hilux', 2022),
  ('10000000-0000-0000-0000-000000000002', 'P999ZZZ', 'Mazda', '3', 2020);
select set_config('t.o1', public.crear_orden('10000000-0000-0000-0000-000000000001', null, 'LED', '', null,
  array['Barra LED','Polarizado'], '[{"categoria":"Exterior","nombre":"Luces"}]')::text, false);
select set_config('t.o2', public.crear_orden('10000000-0000-0000-0000-000000000002', null, 'Audio', '', null, array['Bocinas'], '[]')::text, false);
insert into public.orden_archivos (orden_id, modulo, tipo, ruta) select id, 'avance', 'foto', id || '/a.jpg' from public.ordenes;
insert into storage.objects (bucket_id, name) select 'ordenes', id || '/a.jpg' from public.ordenes;
insert into storage.objects (bucket_id, name) values ('ordenes', 'vehiculos/10000000-0000-0000-0000-000000000001/f.jpg'), ('ordenes', 'raro');
update public.ordenes set estado = 'en_proceso' where id = current_setting('t.o1')::uuid;
insert into public.orden_golpes (orden_id, tipo, x, y) select id, 'rayon', 0.5, 0.5 from public.ordenes;
select pg_temp.debe_fallar($$insert into public.orden_golpes (orden_id, tipo, x, y) values (current_setting('t.o1')::uuid, 'rayon', 2, 0)$$, 'una marca fuera del dibujo');
select public.crear_orden('10000000-0000-0000-0000-000000000002', null, 'Km', '', null, array['x'], '[]', 85000);
select pg_temp.es($$select kilometraje::text from public.ordenes where titulo = 'Km'$$, '85000', 'se guarda el kilometraje');
delete from public.ordenes where titulo = 'Km';
select pg_temp.es($$select count(*)::text from public.orden_eventos$$, '3', 'el historial se escribe solo');
select set_config('t.cod', codigo, false) from public.vehiculos where placa = 'P123ABC';

set request.uid = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.es($$select count(*)::text from public.vehiculos$$, '0', 'cliente sin vincular no ve carros');
select pg_temp.debe_fallar($$select public.reclamar_vehiculo('P123ABC','AAAAAAAA')$$, 'código incorrecto');
select pg_temp.debe_fallar($$select public.reclamar_vehiculo('P999ZZZ', current_setting('t.cod'))$$, 'código de otro carro');
select public.reclamar_vehiculo('p-123 abc', lower(current_setting('t.cod')));
select pg_temp.es($$select string_agg(placa, ',') from public.vehiculos$$, 'P123ABC', 'cliente ve solo su carro');
select pg_temp.es($$select count(*)::text from public.ordenes$$, '1', 'cliente ve solo sus órdenes');
select pg_temp.es($$select count(*)::text from public.orden_trabajos$$, '2', 'cliente ve sus trabajos');
select pg_temp.es($$select count(*)::text from public.orden_checklist$$, '1', 'cliente ve su checklist');
select pg_temp.es($$select count(*)::text from public.orden_archivos$$, '1', 'cliente ve solo sus archivos');
select pg_temp.es($$select count(*)::text from public.orden_golpes$$, '1', 'cliente ve solo sus golpes');
select pg_temp.es($$with x as (delete from public.orden_golpes returning 1) select count(*)::text from x$$, '0', 'cliente no borra golpes');
select pg_temp.debe_fallar($$insert into public.orden_golpes (orden_id, tipo, x, y) values (current_setting('t.o1')::uuid, 'rayon', 0, 0)$$, 'que un cliente marque golpes');
select pg_temp.es($$select count(*)::text from public.orden_eventos$$, '2', 'cliente ve solo su historial');
select pg_temp.es($$select count(*)::text from storage.objects$$, '2', 'cliente descarga solo sus archivos');
select pg_temp.es($$select count(*)::text from public.perfiles$$, '1', 'cliente no ve otros perfiles');
select pg_temp.es($$with x as (update public.ordenes set estado='entregado' returning 1) select count(*)::text from x$$, '0', 'cliente no cambia el estado');
select pg_temp.es($$with x as (delete from public.orden_archivos returning 1) select count(*)::text from x$$, '0', 'cliente no borra archivos');
select pg_temp.debe_fallar($$insert into public.vehiculos (placa,marca,linea,modelo) values ('P1X','a','b',2020)$$, 'que un cliente cree vehículos');
select pg_temp.debe_fallar($$insert into storage.objects (bucket_id,name) values ('ordenes', current_setting('t.o1')||'/x')$$, 'que un cliente suba archivos');
select pg_temp.debe_fallar($$update public.perfiles set rol='admin'$$, 'que un cliente se haga admin');
select pg_temp.debe_fallar($$select public.renovar_codigo('10000000-0000-0000-0000-000000000002')$$, 'que un cliente genere códigos');
update public.perfiles set nombre = 'Ana';

set request.uid = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.debe_fallar($$select public.reclamar_vehiculo('P123ABC', current_setting('t.cod'))$$, 'reutilizar un código');
select pg_temp.es($$select count(*)::text from public.ordenes$$, '0', 'otro cliente no ve nada');

set request.uid = '00000000-0000-0000-0000-0000000000c1';
select public.eliminar_mi_cuenta();
reset role;
select pg_temp.es($$select count(*)::text from public.vehiculos where cliente_id is null$$, '2', 'borrar la cuenta conserva el carro en el taller');
select pg_temp.es($$select count(*)::text from public.perfiles$$, '3', 'el perfil se borró');

set role anon; set request.uid = '';
select pg_temp.debe_fallar($$select * from public.vehiculos$$, 'leer sin sesión');
select pg_temp.debe_fallar($$select * from public.orden_golpes$$, 'leer golpes sin sesión');
select pg_temp.debe_fallar($$select public.reclamar_vehiculo('P999ZZZ','x')$$, 'reclamar sin sesión');
reset role;
\echo TODOS LOS PERMISOS OK
