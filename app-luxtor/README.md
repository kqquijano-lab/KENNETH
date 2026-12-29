# App de Luxtor (iOS y Android)

Una sola app con dos versiones. Al iniciar sesión, cada persona ve la suya según su rol.

- **Cliente:** Mis carros, avance de cada orden, checklist, fotos, videos, documentos, resultado final, fototeca, productos y ubicaciones.
- **Técnico:** solo las órdenes donde está asignado (checklist, fotos, firmas, insumos) y lo que gana por quincena.
- **Vendedor:** recibir carros, asignar técnicos, vender, crear órdenes, cambiar la etapa, llenar el checklist, subir archivos y publicar en la fototeca.
- **Administrador:** lo mismo que el vendedor, más costos, ganancias, técnicos y dar o quitar acceso al equipo.

Hecha con Expo (React Native) y Supabase (cuentas, base de datos y archivos).

## Probarla

```sh
npm install
npx expo start
```

Escanea el código QR con la app Expo Go. La app ya está conectada al servidor de Luxtor.

Para verla con datos de ejemplo, deja vacíos los dos valores de `.env` y arranca con `npx expo start --clear`.

## Servidor (Supabase)

El proyecto se llama `luxtor`. Su dirección y su llave **pública** están en `.env`, que sí se guarda en el repositorio porque esos dos valores van dentro de la app publicada. Nunca pongas ahí la llave secreta.

Los archivos de `supabase/migrations/` ya están aplicados. Para el primer administrador, desde el SQL Editor:

```sql
update public.perfiles set rol = 'admin' where email = 'tu-correo';
```

El resto del equipo se agrega desde la app: **Cuenta > Administrar equipo**.

Los enlaces de los correos (confirmar cuenta, contraseña nueva) abren la **Site URL** de **Authentication > URL Configuration**: debe ser la dirección de la app publicada, `https://kqquijano-lab.github.io/kenneth/app/`.

Antes de que se registren técnicos o clientes, configura un correo propio (SMTP) en **Authentication > Emails**: el de prueba de Supabase solo escribe a los miembros del proyecto.

El plan gratuito de Supabase acepta archivos de hasta 50 MB. Si subes ese límite, cambia también `MAX_MB` en `src/ui/Archivos.tsx`.

## Publicar en las tiendas

Hacen falta una cuenta de Apple Developer, una de Google Play Console y una de Expo.

```sh
npx eas-cli@latest build --platform all
npx eas-cli@latest submit --platform all
```

El identificador es `gt.luxtor.app` (`app.json`). Después de publicar ya no se puede cambiar.

## Cómo accede el cliente a su carro

Cada vehículo recibe un código de un solo uso. El cliente escribe la placa y el código, y el carro queda en su cuenta. La placa sola no basta, porque cualquiera puede leerla en la calle. Los permisos se aplican en la base de datos, no solo en la pantalla.

## Dónde cambiar cosas

| Qué | Dónde |
| --- | --- |
| Colores y letra | `src/ui/tema.ts` |
| Servicios, checklist, WhatsApp | `src/lib/catalogo.ts` |
| Textos de garantía, checklist y orden | `src/lib/formularios.ts` |
| Trabajos de la página en la fototeca | `src/lib/trabajosWeb.ts` |
| Sucursales | tabla `sucursales` en Supabase (demo: `catalogo.ts`) |
| POS, bancos, cuotas y formas de entrega | `src/lib/dinero.ts` |
| Secciones de la tienda | `src/app/cliente/productos.tsx` |

## Pruebas

```sh
npm run typecheck
npm run test:permisos   # necesita PostgreSQL local
```

## Formularios

La orden de trabajo, el checklist de 33 puntos y la garantía se llenan y se firman con el dedo dentro de cada orden, y salen en PDF tamaño carta con el logo. Cuando el cliente firma el checklist o la garantía, ese documento ya no se puede cambiar; solo un administrador puede quitar la firma para corregir. El cliente ve los tres en su cuenta.

## Técnicos

Al técnico le toca un porcentaje de la instalación (40% de inicio; un administrador lo cambia en **Técnicos**). Cuenta lo que en la venta va como servicio, no los productos ni el descuento. Aparece cuando la orden está lista y cobrada, y si son dos técnicos se reparte igual. El porcentaje queda fijo al terminar cada trabajo. Los insumos se le cobran al cliente: los que se anotan en la orden aparecen solos al cobrarla y no cambian lo que gana el técnico. La app calcula, pero no registra que ya se le pagó.

El cliente califica desde su cuenta o con un enlace por WhatsApp (`/calificar`), que necesita la versión web publicada. Ningún técnico puede calificarse a sí mismo desde su cuenta.

## Ventas e inventario

Solo para el personal: vender (contado o crédito; efectivo, tarjeta, cuotas, transferencia, cheque o combinados), abonos, corte por periodo, productos y existencias por sucursal. Cada venta guarda quién vendió, la entrega y por dónde pidió el cliente; cada pago, el POS o banco y las cuotas, para cuadrar la caja. Los servicios se venden sin llevar existencias. Los precios son por unidad; un par son 2 unidades. Los clientes quedan guardados al vender y solo los ve el personal. Los costos, la ganancia y anular ventas son solo de administradores. Las ventas son en quetzales; El Salvador no está incluido. "Copiar de luxtor.gt" trae el catálogo de la tienda sin costos ni existencias.

## Pendiente

- Mandar avances solos desde el WhatsApp de la empresa: requiere la API de WhatsApp Business de Meta. Hoy las fotos se comparten con el WhatsApp abierto en ese teléfono.
- El formulario de la orden dice "con un % de anticipo" sin el número: falta que Luxtor lo defina (`src/lib/formularios.ts`).
- Recuperar contraseña y notificaciones push (hoy el aviso al cliente sale por WhatsApp).
- Falta copiar de SES4 Escuintla y Chimaltenango (cada una tiene su propio acceso) y casi todos los costos. La factura FEL se sigue haciendo allá; en la venta se anota su número.
- La venta no se sincroniza con el inventario de la tienda en línea.

## Versión web

Es la misma app, con menú lateral y el **Panel** de jefatura en computadora. El flujo de GitHub Pages la publica en `/<repositorio>/app/` cada vez que cambia `main`.
