-- Sucursales publicadas en luxtor.gt. Después se editan desde la tabla en Supabase.
insert into public.sucursales (id, nombre, direccion, horario, telefono, mapa, orden) values
  ('amatitlan', 'Amatitlán · Fénix', 'C.C. Zona Sur, Km 27.5 carretera al Pacífico, a la par de Dollar City', 'Lunes a sábado, 8:00 a 18:00', '50230916587', 'Luxtor C.C. Zona Sur Km 27.5 carretera al Pacífico Amatitlán', 0),
  ('escuintla', 'Escuintla', 'Avenida Centro América 11-61, Local A, a dos cuadras del IGSS', E'Lunes a viernes, 8:00 a 17:00\nSábado, 8:00 a 14:00', '50230916587', 'Luxtor Avenida Centro América 11-61 Escuintla Guatemala', 1),
  ('chimaltenango', 'Chimaltenango', 'Plaza Vento, aldea San Miguel, El Tejar, Km 49.8 carretera Interamericana', E'Lunes a viernes, 8:00 a 18:00\nSábado, 8:00 a 14:00', '50230916587', 'Luxtor Plaza Vento El Tejar Chimaltenango', 2),
  ('el-salvador', 'El Salvador · Santa Tecla', '10 Avenida Sur, Santa Tecla, La Libertad', 'Lunes a sábado, 8:00 a 17:00', '50366780415', 'Luxtor 10 Avenida Sur Santa Tecla El Salvador', 3);
