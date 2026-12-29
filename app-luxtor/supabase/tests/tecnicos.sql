-- Ganancias, insumos y calificaciones. Admin = ...a, vendedor = ...b, técnicos = ...d1 y ...d2, cliente = ...c2.
reset role;
insert into auth.users values ('00000000-0000-0000-0000-0000000000d1', 'tec2@x.gt', '{"nombre":"Tec2"}'), ('00000000-0000-0000-0000-0000000000d2', 'tec1@x.gt', '{"nombre":"Tec1"}');
update public.perfiles set rol = 'tecnico' where email in ('tec1@x.gt', 'tec2@x.gt');
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into public.sucursales (id, nombre, direccion) values ('t9', 'T9', '') on conflict do nothing;
insert into public.vehiculos (id, placa, marca, linea, modelo) values ('10000000-0000-0000-0000-0000000000f9', 'F009AAA', 'Kia', 'Rio', 2021);
insert into public.productos (id, nombre, precio) values ('90000000-0000-0000-0000-000000000001', 'Proyector', 1000);
select set_config('t.g', public.crear_orden('10000000-0000-0000-0000-0000000000f9', 't9', 'Proyector', '', null, array['x'], '[]')::text, false);
update public.ordenes set instalador_id = '00000000-0000-0000-0000-0000000000d2' where id = current_setting('t.g')::uuid;
select public.registrar_venta(jsonb_build_object('id', '90000000-0000-0000-0000-0000000000a1', 'sucursal', 't9', 'orden', current_setting('t.g'), 'condicion', 'contado', 'descuento', 100,
  'items', '[{"producto":"90000000-0000-0000-0000-000000000001","nombre":"Proyector","cantidad":1,"precio":1000},{"producto":null,"nombre":"Instalación","cantidad":1,"precio":680},{"producto":null,"nombre":"Cinta","cantidad":2,"precio":10,"insumo":true}]'::jsonb,
  'pagos', '[{"metodo":"efectivo","monto":1600}]'::jsonb));
select pg_temp.es($$select count(*)::text from public.ganancias_tecnicos('-infinity', 'infinity')$$, '0', 'no se gana antes de terminar');
select pg_temp.debe_fallar($$select public.calificar_con_codigo((select codigo_publico from public.ordenes where id = current_setting('t.g')::uuid), 'buena', '')$$, 'calificar por enlace antes de terminar');

set request.uid = '00000000-0000-0000-0000-0000000000d2';
select pg_temp.es($$select count(*)::text || (select count(*) from public.vehiculos) from public.ordenes$$, '11', 'un técnico ve solo su orden y su carro');
select pg_temp.es($$select (select count(*) from public.ventas) || '' || (select count(*) from public.productos) || (select count(*) from public.clientes)$$, '000', 'un técnico no ve ventas, productos ni clientes');
insert into public.orden_golpes (orden_id, tipo, x, y) values (current_setting('t.g')::uuid, 'rayon', 0, 0);
insert into storage.objects (bucket_id, name) values ('ordenes', current_setting('t.g') || '/foto.jpg');
select pg_temp.debe_fallar($$insert into storage.objects (bucket_id, name) values ('ordenes', gen_random_uuid() || '/foto.jpg')$$, 'subir fotos a una orden ajena');
select pg_temp.debe_fallar($$update public.ordenes set instalador_id = null where id = current_setting('t.g')::uuid$$, 'que un técnico cambie quién hizo el trabajo');
select pg_temp.debe_fallar($$insert into public.vehiculos (placa, marca, linea, modelo) values ('F1X', 'a', 'b', 2020)$$, 'que un técnico reciba carros');
update public.ordenes set estado = 'listo' where id = current_setting('t.g')::uuid;
select pg_temp.es($$select instalacion || ' ' || ganado from public.ganancias_tecnicos('-infinity', 'infinity')$$, '680.00 272.00', 'el 40% de Q680 es Q272, sin contar producto, insumos ni descuento');
select pg_temp.debe_fallar($$update public.ordenes set instalador2_id = '00000000-0000-0000-0000-0000000000d1' where id = current_setting('t.g')::uuid$$, 'que un técnico cambie técnicos ya terminado');
select pg_temp.debe_fallar($$update public.ordenes set comision = 100$$, 'que un técnico se suba la comisión');
select pg_temp.debe_fallar($$update public.ordenes set calificacion = 'muy_buena'$$, 'escribir una calificación directo');
select pg_temp.debe_fallar($$select public.calificar_orden(current_setting('t.g')::uuid, 'muy_buena')$$, 'que un técnico se califique solo');
select pg_temp.es($$with x as (update public.ajustes set comision_tecnico = 90 returning 1) select count(*)::text from x$$, '0', 'un técnico no cambia el porcentaje');
insert into public.orden_insumos (orden_id, tecnico_id, nombre, cantidad, costo) values (current_setting('t.g')::uuid, '00000000-0000-0000-0000-0000000000d2', 'Cinta', 2, 7.50);

set request.uid = '00000000-0000-0000-0000-0000000000d1';
select pg_temp.es($$select count(*)::text from public.ordenes$$, '0', 'un técnico no ve la orden de otro');
select pg_temp.debe_fallar($$select * from public.orden_comisiones$$, 'leer comisiones directo');
select pg_temp.es($$select count(*)::text from public.ganancias_tecnicos('-infinity', 'infinity')$$, '0', 'un técnico no ve lo que gana otro');
select pg_temp.es($$with x as (delete from public.orden_insumos returning 1) select count(*)::text from x$$, '0', 'no se quitan insumos ajenos');

set request.uid = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.es($$select count(*)::text from public.ganancias_tecnicos('-infinity', 'infinity')$$, '0', 'un cliente no ve ganancias');
select pg_temp.es($$select count(*)::text from public.orden_insumos$$, '0', 'un cliente no ve insumos');
select pg_temp.es($$select count(*)::text from public.ajustes$$, '0', 'un cliente no ve el porcentaje');

set request.uid = '00000000-0000-0000-0000-00000000000a';
update public.ajustes set comision_tecnico = 50;
update public.ordenes set instalador2_id = '00000000-0000-0000-0000-0000000000d1' where id = current_setting('t.g')::uuid;
select pg_temp.es($$select string_agg(ganado::text, ',') from public.ganancias_tecnicos('-infinity', 'infinity')$$, '136.00,136.00', 'dos técnicos se reparten y el porcentaje viejo no cambia');
select set_config('t.pub', codigo_publico::text, false) from public.ordenes where id = current_setting('t.g')::uuid;

set role anon;
select pg_temp.es($$select public.ver_calificacion(current_setting('t.pub')::uuid) ->> 'carro'$$, 'Kia Rio', 'el enlace muestra el trabajo');
select pg_temp.es($$select public.ver_calificacion(gen_random_uuid())::text$$, null, 'un enlace inventado no muestra nada');
select pg_temp.debe_fallar($$select public.calificar_con_codigo(current_setting('t.pub')::uuid, 'pésima', '')$$, 'una calificación inventada por enlace');
select public.calificar_con_codigo(current_setting('t.pub')::uuid, 'buena', 'Muy atentos');
select pg_temp.debe_fallar($$select public.calificar_con_codigo(current_setting('t.pub')::uuid, 'mala', '')$$, 'calificar dos veces con el enlace');
select pg_temp.debe_fallar($$select * from public.ordenes$$, 'leer órdenes sin cuenta');
select pg_temp.debe_fallar($$select * from public.ganancias_tecnicos('-infinity', 'infinity')$$, 'ver ganancias sin cuenta');

set role authenticated;
select pg_temp.debe_fallar($$select public.calificar_orden(current_setting('t.g')::uuid, 'mala')$$, 'que el taller cambie lo que calificó el cliente');
select public.anular_venta('90000000-0000-0000-0000-0000000000a1');
select pg_temp.es($$select sum(ganado)::text || ' ' || bool_or(cobrada) from public.ganancias_tecnicos('-infinity', 'infinity')$$, '0.00 false', 'una venta anulada no paga comisión');
set request.uid = '00000000-0000-0000-0000-0000000000d1';
select public.eliminar_mi_cuenta();
reset role;
select pg_temp.es($$select (instalador2_id is null)::text from public.ordenes where id = current_setting('t.g')::uuid$$, 'true', 'un técnico puede borrar su cuenta');
