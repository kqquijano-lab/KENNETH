-- Funciones que solo usan los disparadores: no hace falta que se puedan llamar desde la app.
revoke execute on function public.al_crear_usuario(), public.registrar_evento() from authenticated;

create index on public.ordenes (tecnico_id);
create index on public.ordenes (sucursal_id);
create index on public.orden_archivos (autor_id);
