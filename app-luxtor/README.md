# App de Luxtor (iOS y Android)

Una sola app con dos versiones. Al iniciar sesión, cada persona ve la suya según su rol.

- **Cliente:** Mis carros, avance de cada orden, checklist, fotos, videos, documentos, resultado final, fototeca, productos y ubicaciones.
- **Personal:** recibir carros, crear órdenes, cambiar la etapa, llenar el checklist, subir archivos y publicar en la fototeca.
- **Administrador:** lo mismo que el personal, más dar o quitar acceso al equipo.

Hecha con Expo (React Native) y Supabase (cuentas, base de datos y archivos).

## Probarla

```sh
npm install
npx expo start
```

Escanea el código QR con la app Expo Go. Sin configurar nada abre en **modo demostración**: datos de ejemplo guardados solo en ese teléfono, que no se comparten entre personas.

## Conectar el servidor real

1. Crea un proyecto en supabase.com.
2. En **SQL Editor**, ejecuta en orden los archivos de `supabase/migrations/`.
3. Copia `.env.example` como `.env` y pega la URL y la llave **pública** (anon). Nunca uses la `service_role`.
4. Reinicia con `npx expo start --clear` y crea tu cuenta en la app.
5. Hazte administrador una sola vez, desde el SQL Editor:
   ```sql
   update public.perfiles set rol = 'admin' where email = 'tu-correo';
   ```
   El resto del equipo se agrega desde la app: **Cuenta > Administrar equipo**.

El plan gratuito de Supabase acepta archivos de hasta 50 MB. Si subes ese límite, cambia también `MAX_MB` en `src/ui/Archivos.tsx`.

## Publicar en las tiendas

Hacen falta una cuenta de Apple Developer, una de Google Play Console y una de Expo.

```sh
npx eas-cli@latest build --platform all
npx eas-cli@latest submit --platform all
```

El archivo `.env` no se sube a la nube: guarda las dos variables `EXPO_PUBLIC_...` en Expo (`eas env:create`) antes de compilar, o la app publicada saldrá en modo demostración.

El identificador es `gt.luxtor.app` (`app.json`). Después de publicar ya no se puede cambiar.

## Cómo accede el cliente a su carro

Cada vehículo recibe un código de un solo uso. El cliente escribe la placa y el código, y el carro queda en su cuenta. La placa sola no basta, porque cualquiera puede leerla en la calle. Los permisos se aplican en la base de datos, no solo en la pantalla.

## Dónde cambiar cosas

| Qué | Dónde |
| --- | --- |
| Colores y letra | `src/ui/tema.ts` |
| Servicios, checklist, WhatsApp | `src/lib/catalogo.ts` |
| Trabajos de la página en la fototeca | `src/lib/trabajosWeb.ts` |
| Sucursales | tabla `sucursales` en Supabase (demo: `catalogo.ts`) |
| Secciones de la tienda | `src/app/cliente/productos.tsx` |

## Pruebas

```sh
npm run typecheck
npm run test:permisos   # necesita PostgreSQL local
```

## Pendiente

- Recuperar contraseña y notificaciones push (hoy el aviso al cliente sale por WhatsApp).
- **Fase 2:** insumos por orden, descuento de inventario con la tienda Luxtor y facturación.
