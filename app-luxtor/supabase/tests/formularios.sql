-- Formularios firmados. Usa las cuentas y funciones de permisos.sql (admin = ...a, técnico = ...b, cliente = ...c2).
set request.uid = '00000000-0000-0000-0000-00000000000b';
set role authenticated;
insert into public.vehiculos (id, placa, marca, linea, modelo) values ('10000000-0000-0000-0000-0000000000f1', 'F001AAA', 'Kia', 'Rio', 2021);
select set_config('t.f', public.crear_orden('10000000-0000-0000-0000-0000000000f1', null, 'Formulario', '', null, array['x'],
  '[{"categoria":"Frente","nombre":"DRL"}]')::text, false);
select set_config('t.cod', codigo, false) from public.vehiculos where placa = 'F001AAA';
update public.ordenes set tecnico = 'Tec', cono = '7', combustible = 2 where id = current_setting('t.f')::uuid;
select pg_temp.debe_fallar($$update public.ordenes set combustible = 5 where id = current_setting('t.f')::uuid$$, 'un combustible imposible');
select pg_temp.debe_fallar($$insert into public.garantias (orden_id, productos) values (current_setting('t.f')::uuid, '[]')$$, 'una garantía sin productos');
insert into public.garantias (orden_id, productos) values (current_setting('t.f')::uuid, '[{"cantidad":1,"nombre":"LED","meses":12}]');
select pg_temp.debe_fallar($$insert into public.orden_firmas (orden_id, documento, papel, nombre, trazo) values (current_setting('t.f')::uuid, 'checklist', 'cliente', 'Beto', 'M1 1"/><script>')$$, 'una firma con código dentro');
select pg_temp.debe_fallar($$insert into public.orden_firmas (orden_id, documento, papel, nombre, trazo, creado) values (current_setting('t.f')::uuid, 'checklist', 'cliente', 'Beto', 'M1 1L2 2', '2020-01-01')$$, 'una firma con fecha inventada');
update public.orden_checklist set estado = 'ok' where orden_id = current_setting('t.f')::uuid;
insert into public.orden_firmas (orden_id, documento, papel, nombre, trazo) values
  (current_setting('t.f')::uuid, 'checklist', 'cliente', 'Beto', 'M1 1L2.5 2'), (current_setting('t.f')::uuid, 'garantia', 'cliente', 'Beto', 'M1 1L2 2');
select pg_temp.debe_fallar($$update public.orden_checklist set estado = 'detalle' where orden_id = current_setting('t.f')::uuid$$, 'cambiar un checklist firmado');
select pg_temp.debe_fallar($$insert into public.orden_golpes (orden_id, tipo, x, y) values (current_setting('t.f')::uuid, 'rayon', 0, 0)$$, 'marcar golpes después de la firma');
select pg_temp.debe_fallar($$update public.ordenes set pertenencias = 'nada' where id = current_setting('t.f')::uuid$$, 'cambiar la recepción firmada');
select pg_temp.debe_fallar($$update public.garantias set factura = '1' where orden_id = current_setting('t.f')::uuid$$, 'cambiar una garantía firmada');
select pg_temp.debe_fallar($$update public.orden_firmas set nombre = 'Otro'$$, 'editar una firma');
select pg_temp.es($$with x as (delete from public.orden_firmas returning 1) select count(*)::text from x$$, '0', 'un técnico no quita firmas');
select pg_temp.debe_fallar($$select public.calificar_orden(current_setting('t.f')::uuid, 'buena')$$, 'calificar antes de terminar');
update public.ordenes set estado = 'listo', vendedor = 'V' where id = current_setting('t.f')::uuid;

set request.uid = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.es($$select count(*)::text from public.garantias$$, '0', 'un extraño no ve la garantía');
select pg_temp.es($$select count(*)::text from public.orden_firmas$$, '0', 'un extraño no ve firmas');
select pg_temp.debe_fallar($$select public.calificar_orden(current_setting('t.f')::uuid, 'mala')$$, 'que un extraño califique');
select public.reclamar_vehiculo('F001AAA', current_setting('t.cod'));
select pg_temp.es($$select count(*)::text from public.garantias$$, '1', 'el cliente ve su garantía');
select pg_temp.es($$select count(*)::text from public.orden_firmas$$, '2', 'el cliente ve sus firmas');
select pg_temp.debe_fallar($$insert into public.orden_firmas (orden_id, documento, papel, nombre, trazo) values (current_setting('t.f')::uuid, 'orden', 'cliente', 'B', 'M1 1L2 2')$$, 'que un cliente firme fuera del taller');
select pg_temp.es($$with x as (update public.garantias set factura = 'x' returning 1) select count(*)::text from x$$, '0', 'el cliente no cambia su garantía');
select public.calificar_orden(current_setting('t.f')::uuid, 'muy_buena');
select pg_temp.debe_fallar($$select public.calificar_orden(current_setting('t.f')::uuid, 'pésima')$$, 'una calificación inventada');
select pg_temp.es($$select calificacion from public.ordenes where id = current_setting('t.f')::uuid$$, 'muy_buena', 'el cliente califica');

set request.uid = '00000000-0000-0000-0000-00000000000a';
delete from public.orden_firmas where orden_id = current_setting('t.f')::uuid and documento = 'checklist';
update public.orden_checklist set estado = 'detalle' where orden_id = current_setting('t.f')::uuid;
delete from public.ordenes where id = current_setting('t.f')::uuid;
select pg_temp.es($$select count(*)::text from public.garantias$$, '0', 'borrar la orden borra su garantía firmada');
reset role;
