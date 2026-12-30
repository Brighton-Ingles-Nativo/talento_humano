# Talento Humano — Palma del Río

Proyecto de desarrollo inicializado directamente en esta carpeta con Nuxt 4, TypeScript, Tailwind CSS 4, shadcn-vue, Prisma con PostgreSQL y Socket.IO.

## Requisitos

- Node.js `^22.22.3`, `^24.15.0` o `>=26`.
- pnpm 12; el proyecto declara la versión utilizada en `packageManager`.
- PostgreSQL local con `initdb`, `pg_ctl` y `psql` disponibles en `PATH`, o una base PostgreSQL externa.

## Iniciar el desarrollo

```bash
pnpm install
cp .env.example .env # Solo si todavía no existe .env.
pnpm db:start
pnpm db:seed
pnpm dev
```

La aplicación estará disponible en <http://127.0.0.1:3000>.

`pnpm db:start` inicializa y arranca un clúster PostgreSQL exclusivo del proyecto en `.local/postgres`, crea la base configurada y escucha únicamente en `127.0.0.1:5433`. No modifica el clúster de Homebrew ni configura un servicio global. Las credenciales de ejemplo son exclusivamente para desarrollo. `.env` y `.local/` están excluidos de Git.

```bash
pnpm db:status
pnpm db:stop
```

Para una base externa, configura `DATABASE_URL` en `.env` y utiliza directamente `pnpm dev`; los comandos `db:start`, `db:stop` y `db:status` administran únicamente el clúster local. En producción, proporciona `DATABASE_URL` mediante el entorno del servidor.

## Estructura

```text
app/
  assets/css/tailwind.css  # Tailwind y variables de shadcn
  components/ui/          # Componentes generados con shadcn-vue
  composables/useSocket.ts
  lib/utils.ts
  pages/index.vue
  plugins/                # Socket.IO de cliente y configuración SSR
prisma/schema.prisma      # Esquema PostgreSQL
prisma.config.ts          # Configuración de Prisma CLI
server/
  api/health.get.ts
  api/health/database.get.ts
  generated/prisma/       # Cliente generado; excluido de Git
  plugins/               # Prisma y Socket.IO del servidor
  utils/prisma.ts
shared/types/socket.ts    # Contratos tipados de eventos
scripts/postgres.mjs      # Administración del PostgreSQL local
tests/smoke.test.mjs      # Comprobaciones de integración
```

## Prisma y PostgreSQL

### Respaldo local en un solo archivo

- Copia juntos `prisma/seed.sql` y `prisma/seed.ts`. El SQL contiene el esquema, los datos y los adjuntos de uploads. Está excluido de Git porque contiene información privada.
- Configura `DATABASE_URL` para una base local de PostgreSQL 18 con esquema `public`. Ejecuta `pnpm db:seed` desde el proyecto. Si solo tienes los dos archivos, usa Node 24 y `node seed.ts` desde la carpeta de destino. Se requiere `psql` en PATH o el directorio indicado por `PG_BIN`.
- En una base vacía, el seed restaura el esquema y los datos del SQL. En una existente, inserta registros faltantes por clave primaria. Los roles se identifican por nombre. Si hay historial de Prisma, aplica las migraciones pendientes del proyecto. Si hay tablas sin historial, completa las tablas faltantes desde el SQL y conserva las existentes. No registra migraciones ficticias. Los adjuntos se recuperan en `uploads` o `NUXT_UPLOADS_DIR`.
- `pnpm db:seed:update` también actualiza las filas coincidentes, incluidas credenciales y permisos. Conserva las filas adicionales. Usa este modo solo cuando deban prevalecer los valores del respaldo. Si un archivo existente tiene otro contenido, la carga se detiene.
- El seed omite las sesiones. El SQL completo conserva todas las tablas. Usa el seed para recuperar también los archivos adjuntos.

El esquema de autenticación contiene los modelos `User`, `Role` y `UserSession`, asociados a las tablas `users`, `roles` y `user_sessions`. La migración inicial se encuentra en `prisma/migrations`. El resto de los modelos de Recursos Humanos se definirá al implementar sus procesos.

La administración multiempresa incorpora `Company` y `Branch` en las tablas `companies` y `branches`. Una empresa puede crearse sin sedes; el RUC es único y el código de sede es único dentro de su empresa. La migración incluye restricciones para mantener una sola sede principal por empresa y exigir que esté activa. La desactivación conserva los datos.

El cliente se genera en `server/generated/prisma` y solo se utiliza desde el servidor mediante `usePrisma()`, con el adaptador `@prisma/adapter-pg`. Se reutiliza la instancia entre recargas y se desconecta al cerrar Nitro.

Después de modificar los modelos:

```bash
pnpm db:format
pnpm db:validate
pnpm db:migrate --name nombre_del_cambio
pnpm db:studio
```

`pnpm db:generate` regenera el cliente. `pnpm db:deploy` aplica las migraciones existentes en producción. La generación del cliente también se ejecuta después de instalar las dependencias y antes de compilar.

## Autenticación

La persistencia de autenticación utiliza Prisma con PostgreSQL. Las contraseñas utilizan `bcryptjs` y los JWT se firman mediante `jsonwebtoken`.

Configura `NUXT_JWT_SECRET` en `.env` con un secreto privado de al menos 32 bytes. Para generar uno:

```bash
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

En este entorno local ya se generó un secreto en `.env`. Nunca debe compartirse ni publicarse. Las duraciones se configuran con `NUXT_JWT_EXPIRES_IN` y `NUXT_JWT_REMEMBER_EXPIRES_IN`; los valores iniciales son `24h` y `30d`.

| Método | Ruta | Función |
|---|---|---|
| POST | `/api/auth/register` | Registro con rol básico `user`. |
| POST | `/api/auth/login` | Acceso mediante usuario o correo y creación de sesión. |
| GET | `/api/auth/me` | Consulta del usuario autenticado. |
| PUT | `/api/auth/update-profile` | Actualización de los campos permitidos del perfil. |
| POST | `/api/auth/avatar` | Subida de una foto con `multipart/form-data`, campo `file`. |
| DELETE | `/api/auth/avatar` | Eliminación de la foto del usuario autenticado. |
| GET | `/api/avatars/:filename` | Lectura de la foto propia con sesión válida. |
| PUT | `/api/auth/change-password` | Cambio de contraseña validando la contraseña actual. |
| POST | `/api/auth/logout` | Revocación de la sesión actual. |

Las rutas protegidas reciben `Authorization: Bearer <token>`. Se conserva el contrato `success`, `message`, `user` y `token`, y las respuestas de validación actuales. Los datos públicos mantienen los nombres `pic_user`, `email_verified`, `role_id`, `created_at` y `updated_at`; las fechas se serializan como cadenas ISO. Nunca se devuelve la contraseña ni su hash.

Usuarios y correos se normalizan a minúsculas. Las restricciones únicas de PostgreSQL también protegen los registros concurrentes. El registro público no acepta asignaciones de roles privilegiados.

Las sesiones guardan únicamente el hash SHA-256 del JWT y su vencimiento. Para autenticar una solicitud se comprueban la firma, el token asociado a la sesión, su vigencia y el estado activo del usuario. El cierre de sesión elimina solo la sesión indicada.

El frontend utiliza `app/composables/useAuth.ts` para compartir el usuario y las operaciones de autenticación. La credencial se conserva en la cookie `talento_auth_token`, con `SameSite=Lax`, `Secure` sobre HTTPS y vencimiento alineado al JWT. Las peticiones a la API envían el token mediante el encabezado Bearer.

Desde Mi Perfil se puede seleccionar una foto, revisar la vista previa, guardarla, cancelar la selección o quitar la foto actual. El cambio actualiza también el avatar del sidebar. Se aceptan JPG, PNG y WebP de hasta 2 MB y 16 megapíxeles. El servidor valida el contenido, corrige la orientación y genera un WebP de hasta 512 × 512 sin conservar metadatos. Al reemplazar o quitar una foto se elimina el archivo anterior. Prisma guarda su ruta en el campo existente `pic_user`.

Los archivos se organizan en `uploads/`, excluida de Git.

- `company/<empresaId>/logo/<archivo>.webp` para el logotipo.
- `company/<empresaId>/postulaciones/<postulacionId>/cv.pdf` para el CV de cada postulación.
- `usuarios/<usuarioId>/perfil/<archivo>.webp` para la foto de la cuenta, compartida entre empresas.

Configura `NUXT_UPLOADS_DIR` para cambiar la carpeta raíz e inclúyela en los respaldos. Para actualizar una instalación existente, ejecuta `pnpm db:deploy` antes de iniciar el servidor. El proceso verifica cada archivo antes de retirar el original. La lectura de fotos requiere la sesión del propietario mediante Bearer o la cookie de autenticación. Las escrituras de fotos requieren Bearer.

El plugin universal `app/plugins/auth.ts` inicializa la sesión tanto en SSR como en el navegador. Los middleware esperan esa inicialización antes de decidir una redirección. El estado y las solicitudes pendientes se mantienen separados por instancia de Nuxt, y el usuario público se transfiere mediante `useState` durante la hidratación.

Con el servidor y PostgreSQL en ejecución:

```bash
pnpm test:auth
pnpm test:auth-pages
pnpm test:profile-photo
```

Estas pruebas cubren registro, duplicados concurrentes, roles, acceso, perfil, cambio de contraseña, vencimiento y revocación de sesiones. Crean usuarios temporales y eliminan únicamente sus propios registros al finalizar. `TEST_BASE_URL` permite apuntar a un servidor local en otro puerto.

Las pruebas `test:auth-pages` comprueban la portada, las redirecciones, la restauración de sesión al recargar páginas protegidas, los permisos de administración y el aislamiento de usuarios entre solicitudes SSR.

## Empresas y sedes

Desde **Administración → Empresas** se puede buscar, filtrar por estado, crear empresas y abrir su ficha. La ficha separa **Datos generales** y **Sedes**, con creación y edición de sedes, selección de sede principal y estados independientes. Solo el RUC y la razón social son obligatorios al crear la empresa; la ubicación y el contacto pueden completarse después.

Al ingresar los 11 dígitos del RUC, el formulario consulta automáticamente `/api/companies/lookup-ruc?ruc=…`, con sesión válida. El servicio SUNAT incorporado devuelve razón social y ubigeo; este último se resuelve con el catálogo local del INEI para completar departamento, provincia y distrito. Ese servicio no entrega dirección fiscal ni nombre comercial; esos campos pueden completarse manualmente. La consulta tiene un límite de 8 segundos y permite reintentar sin impedir la carga manual. Las respuestas de RUC anteriores se descartan y se conservan las ediciones realizadas durante la consulta. `pnpm test:ruc` verifica el servicio y el comportamiento del autocompletado sin depender de la disponibilidad de SUNAT.

El selector del sidebar muestra las empresas activas y conserva la selección en la cookie `rh_company`. Las pantallas de administración muestran el catálogo completo, incluidas las empresas inactivas. Los futuros procesos laborales deberán incorporar y validar el contexto de empresa en sus propias operaciones.

Las API `/api/companies`, `/api/companies/:id`, `/api/companies/:id/branches` y `/api/companies/:id/branches/:branchId` requieren una sesión válida. Por decisión de alcance, la asignación de empresas y permisos específicos por encargado queda para una siguiente etapa; actualmente esta administración está disponible para cualquier usuario autenticado.

El logo opcional se agrega desde la ficha mediante `/api/companies/:id/logo`. Admite JPG, PNG o WebP de hasta 2 MB y 16 megapíxeles. Se convierte a WebP de hasta 512 × 512 sin recortar ni conservar metadatos. PostgreSQL guarda su ruta relativa en `companies.logo_path`. Las escrituras requieren Bearer y la lectura también admite la cookie de sesión.

Con la base y el servidor en ejecución, `pnpm test:companies` comprueba autenticación, validación, duplicados, asociación de sedes, cambios concurrentes de sede principal, desactivación, logos y SSR. Crea y limpia únicamente sus propios datos de prueba.

## Tailwind CSS y shadcn-vue

Tailwind CSS 4 está conectado mediante `@tailwindcss/vite`. Su configuración y los colores de shadcn están en `app/assets/css/tailwind.css`; esta versión no necesita `tailwind.config.js`.

Los componentes se encuentran en `app/components/ui` y Nuxt los importa con el prefijo `Ui`: `UiButton`, `UiInput`, `UiLabel`, `UiCard`, etc.

Para agregar componentes:

```bash
pnpm ui:add dialog table
```

### Componentes disponibles

| Uso | Componentes instalados |
|---|---|
| Navegación | Sidebar, Sheet, Tooltip, Breadcrumb, Collapsible y Tabs. |
| Identidad de usuario | Avatar. |
| Diálogos | Dialog. |
| Estados | Badge. |
| Formularios | Input, Label, Textarea, Select, Native Select, Combobox, Checkbox, Radio Group, Switch, Number Field y Calendar. |
| Estructura y validación de formularios | Field y Form, con `vee-validate`. |
| Grupos de entrada | Input Group. |
| Tablas | Table y Pagination. |
| Controles para filtros | Input, Select, Combobox, Command, Popover y Dropdown Menu. |
| Carga | Skeleton. |
| Notificaciones | Sonner, configurado globalmente. |
| Cuestionarios | Questionnaire y sus componentes auxiliares. |

Los componentes se importan automáticamente con el prefijo `Ui`, por ejemplo `UiSidebar`, `UiDialog`, `UiInputGroup` y `UiQuestionnaire`. Sidebar se utiliza dentro de `UiSidebarProvider`.

Las páginas actuales utilizan estos componentes y las variables de color del tema. El layout `auth` contiene la portada, el acceso y el registro; el layout `default` comparte la navegación lateral entre dashboard, perfil y administración. `app/app.vue` selecciona el layout con `NuxtLayout`.

El layout adapta el bloque oficial [sidebar-07](https://ui.shadcn.com/view/new-york-v4/sidebar-07) a Nuxt y shadcn-vue: colapso a iconos, navegación con submenús, breadcrumbs y menú de usuario. `AppSidebar` lo compone mediante `sidebar/TeamSwitcher`, `sidebar/NavMain` y `sidebar/NavUser`; solo muestra las rutas disponibles y respeta los permisos administrativos. El área actual es Talento Humano. El menú de usuario permite abrir el perfil, ir al formulario de seguridad y cerrar sesión.

`AppUserAvatar` reutiliza Avatar en el sidebar y el perfil, con `pic_user` e iniciales como respaldo. El menú lateral utiliza la forma cuadrada con esquinas redondeadas del bloque. `AppPasswordInput` reutiliza Input Group para los campos de contraseña, incluido su control de visibilidad. Los formularios usan Field, Input, Checkbox y Button; las confirmaciones del perfil utilizan Sonner. Las acciones administrativas todavía pendientes conservan su estado «Próximamente».

El [filtrado de tablas](https://www.shadcn-vue.com/docs/components/data-table#filtering) se configura mediante `@tanstack/vue-table`, ya instalado, y los controles de filtro indicados. No existe un componente oficial independiente llamado `filters`; las columnas y sus criterios se definirán al implementar cada tabla.

Para mostrar notificaciones desde el navegador:

```ts
import { toast } from 'vue-sonner'

toast.success('Cambios guardados')
toast.error('No se pudieron guardar los cambios')
```

El contenedor `UiToaster` ya está montado en `app/app.vue` y su CSS está registrado en `nuxt.config.ts`. [Sonner reemplaza al componente Toast anterior](https://www.shadcn-vue.com/docs/components/toast).

## Socket.IO

El servidor está integrado en Nitro y utiliza la ruta `/socket.io/`, compartiendo el puerto de Nuxt. El cliente se conecta después de montar la aplicación y limpia la conexión durante la recarga de módulos. `useSocket()` devuelve el cliente en el navegador y `null` durante SSR.

Los eventos de prueba `system:ready` y `system:ping` verifican la conexión; los contratos se definen en `shared/types/socket.ts`. Todavía no existen autenticación de conexiones ni eventos de negocio.

`NUXT_PUBLIC_SOCKET_URL` se deja vacío para usar el mismo origen. La configuración está preparada para un servidor Node persistente. Si se utiliza un proxy inverso, debe permitir la actualización a WebSocket en `/socket.io/`.

## Verificación

```bash
pnpm check
pnpm build
```

Con PostgreSQL y Nuxt en ejecución:

```bash
pnpm test:smoke
```

Las pruebas comprueban SSR, un componente shadcn renderizado, la API, una consulta real mediante Prisma y las conexiones Socket.IO por polling, WebSocket y actualización de transporte. Para probar otro puerto, define `TEST_BASE_URL`.

## Compilar y ejecutar

```bash
pnpm build
pnpm start
```

`pnpm start` carga `.env` si existe. En un despliegue, instala todas las dependencias durante la fase de compilación y publica la salida de `.output/`.

## Documentación de referencia

- [Instalación de Nuxt](https://nuxt.com/docs/4.x/getting-started/installation).
- [Configuración de shadcn-vue con Nuxt y Tailwind CSS](https://www.shadcn-vue.com/docs/installation/nuxt).
- [Generación del cliente Prisma](https://www.prisma.io/docs/orm/v7/prisma-schema/overview/generators).
- [Integración oficial de Socket.IO con Nuxt](https://socket.io/how-to/use-with-nuxt).
