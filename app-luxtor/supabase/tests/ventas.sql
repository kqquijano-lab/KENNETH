-- Continúa después de permisos.sql: usa sus funciones y cuentas.
reset role; set request.uid = '';
set role authenticated;
set request.uid = '00000000-0000-0000-0000-00000000000a';
insert into public.productos (id, nombre, precio) values ('20000000-0000-0000-0000-000000000001', 'Neblinera', 1500.50), ('20000000-0000-0000-0000-000000000002', 'Barra', 900);
insert into public.producto_costos values ('20000000-0000-0000-0000-000000000001', 800);
set request.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.es($$select count(*)::text from public.producto_costos$$, '0', 'el técnico no ve costos');
select pg_temp.debe_fallar($$insert into public.producto_costos values ('20000000-0000-0000-0000-000000000002', 1)$$, 'que un técnico ponga costos');
select public.ajustar_existencia('20000000-0000-0000-0000-000000000001', 'amatitlan', 10, 'compra');
select pg_temp.debe_fallar($$update public.existencias set cantidad = 99$$, 'cambiar existencias sin historial');
select pg_temp.debe_fallar($$select public.mover('20000000-0000-0000-0000-000000000001','amatitlan',5,'entrada',null,'')$$, 'llamar la función interna');
create function pg_temp.venta(n int, cond text, desc_ numeric, pagos jsonb) returns uuid language sql as $$
  select public.registrar_venta(jsonb_build_object('id', format('30000000-0000-0000-0000-%s', lpad(n::text, 12, '0')), 'sucursal', 'amatitlan', 'condicion', cond, 'descuento', desc_, 'pagos', pagos,
   'items', '[{"producto":"20000000-0000-0000-0000-000000000001","nombre":"Neblinera","cantidad":2,"precio":1500.50},{"producto":null,"nombre":"Instalación","cantidad":1,"precio":200}]'::jsonb)) $$;
select pg_temp.debe_fallar($$select pg_temp.venta(1,'contado',0,'[{"metodo":"efectivo","monto":100}]')$$, 'contado sin pagar completo');
select pg_temp.debe_fallar($$select pg_temp.venta(1,'credito',0,'[{"metodo":"efectivo","monto":9999}]')$$, 'cobrar de más');
select pg_temp.debe_fallar($$select pg_temp.venta(1,'contado',0,'[{"metodo":"trueque","monto":3201}]')$$, 'método de pago inexistente');
select pg_temp.debe_fallar($$select pg_temp.venta(1,'credito',99999,'[]')$$, 'descuento mayor que la venta');
select pg_temp.es($$select count(*)::text from public.ventas$$, '0', 'una venta fallida no deja rastro');
select pg_temp.es($$select cantidad::text from public.existencias$$, '10', 'una venta fallida no toca el inventario');
select pg_temp.venta(1,'contado',1,'[{"metodo":"efectivo","monto":1200},{"metodo":"tarjeta","monto":2000}]');
select pg_temp.venta(1,'contado',1,'[{"metodo":"efectivo","monto":1200},{"metodo":"tarjeta","monto":2000}]');
select pg_temp.es($$select count(*) || '/' || sum(total) from public.ventas$$, '1/3200.00', 'reintentar no duplica la venta');
select pg_temp.es($$select cantidad::text from public.existencias$$, '8', 'la venta descuenta inventario una vez');
select pg_temp.venta(2,'credito',0,'[{"metodo":"efectivo","monto":1000}]');
select pg_temp.debe_fallar($$select public.abonar_venta('30000000-0000-0000-0000-000000000002','efectivo',2201.01,'')$$, 'abonar más que el saldo');
select public.abonar_venta('30000000-0000-0000-0000-000000000002','transferencia',2201,'123');
select pg_temp.es($$select count(*)::text from public.venta_item_costos$$, '0', 'el técnico no ve el costo de lo vendido');
select pg_temp.debe_fallar($$select public.anular_venta('30000000-0000-0000-0000-000000000001')$$, 'que un técnico anule ventas');
select pg_temp.debe_fallar($$update public.ventas set total = 1$$, 'cambiar el total de una venta');
select pg_temp.debe_fallar($$delete from public.ventas$$, 'borrar ventas');
update public.ventas set factura = 'A-1' where numero is not null;
set request.uid = '00000000-0000-0000-0000-00000000000a';
select pg_temp.es($$select sum(costo)::text from public.venta_item_costos$$, '1600.00', 'el administrador ve el costo de lo vendido');
select public.anular_venta('30000000-0000-0000-0000-000000000001');
select pg_temp.es($$select cantidad::text from public.existencias$$, '8', 'anular devuelve las piezas');
select pg_temp.debe_fallar($$select public.anular_venta('30000000-0000-0000-0000-000000000001')$$, 'anular dos veces');
select pg_temp.es($$select sum(cantidad)::text from public.inventario_movimientos$$, '8', 'el historial cuadra con la existencia');
-- 0006: vendedor, entrega, medio, banco, cuotas y servicios.
insert into public.productos (id, nombre, precio, es_servicio) values ('20000000-0000-0000-0000-000000000003', 'Servicio de instalación', 50, true);
set request.uid = '00000000-0000-0000-0000-00000000000b';
create function pg_temp.venta6(n int, extra jsonb, pago jsonb) returns uuid language sql as $$
  select public.registrar_venta(jsonb_build_object('id', format('30000000-0000-0000-0000-%s', lpad(n::text, 12, '0')), 'sucursal', 'amatitlan', 'condicion', 'contado', 'pagos', jsonb_build_array(pago),
   'items', '[{"producto":"20000000-0000-0000-0000-000000000003","nombre":"Instalación","cantidad":2,"precio":50},{"producto":"20000000-0000-0000-0000-000000000001","nombre":"Neblinera","cantidad":1,"precio":100}]'::jsonb) || extra) $$;
select pg_temp.debe_fallar($$select pg_temp.venta6(6,'{"vendedor":"00000000-0000-0000-0000-0000000000c2"}','{"metodo":"efectivo","monto":200}')$$, 'que un cliente quede como vendedor');
select pg_temp.debe_fallar($$select pg_temp.venta6(6,'{}','{"metodo":"efectivo","cuotas":3,"monto":200}')$$, 'cuotas en efectivo');
select pg_temp.venta6(6,'{"vendedor":"00000000-0000-0000-0000-00000000000a","entrega":"Guatex","medio":"WhatsApp"}','{"metodo":"cuotas","banco":"NeoNet","cuotas":12,"monto":200}');
select pg_temp.es($$select right(vendedor_id::text, 1) || entrega || medio from public.ventas where id = '30000000-0000-0000-0000-000000000006'$$, 'aGuatexWhatsApp', 'guarda vendedor, entrega y medio');
select pg_temp.es($$select banco || cuotas from public.venta_pagos where venta_id = '30000000-0000-0000-0000-000000000006'$$, 'NeoNet12', 'guarda banco y cuotas');
select pg_temp.es($$select count(*)::text from public.existencias where producto_id = '20000000-0000-0000-0000-000000000003'$$, '0', 'un servicio no lleva existencias');
set request.uid = '00000000-0000-0000-0000-00000000000a';
update public.productos set es_servicio = false where id = '20000000-0000-0000-0000-000000000003';
select public.anular_venta('30000000-0000-0000-0000-000000000006');
select pg_temp.es($$select count(*) || '/' || sum(cantidad) from public.existencias$$, '1/8', 'anular devuelve solo lo que se descontó');
-- 0007: clientes.
set request.uid = '00000000-0000-0000-0000-00000000000b';
select pg_temp.venta6(7,'{"cliente":"Ana Prueba","nit":"123","telefono":"5555"}','{"metodo":"efectivo","monto":200}');
select pg_temp.venta6(8,'{"cliente":"ANA PRUEBA","nit":"123"}','{"metodo":"efectivo","monto":200}');
select pg_temp.es($$select string_agg(nombre || nit || telefono, ',') from public.clientes$$, 'Ana Prueba1235555', 'la venta guarda al cliente una sola vez y conserva su teléfono');
select pg_temp.debe_fallar($$delete from public.clientes$$, 'borrar clientes');
set request.uid = '00000000-0000-0000-0000-0000000000c2';
select pg_temp.es($$select (select count(*) from public.ventas) + (select count(*) from public.productos) + (select count(*) from public.venta_pagos) || ''$$, '0', 'el cliente no ve ventas ni productos internos');
select pg_temp.es($$select count(*)::text from public.clientes$$, '0', 'el cliente no ve a otros clientes');
select pg_temp.debe_fallar($$select pg_temp.venta(3,'credito',0,'[]')$$, 'que un cliente registre ventas');
select pg_temp.debe_fallar($$select public.ajustar_existencia('20000000-0000-0000-0000-000000000001','amatitlan',1,'')$$, 'que un cliente mueva inventario');
set role anon; set request.uid = '';
select pg_temp.debe_fallar($$select * from public.ventas$$, 'leer ventas sin sesión');
reset role;
\echo VENTAS OK
