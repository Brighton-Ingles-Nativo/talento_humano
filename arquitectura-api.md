# Arquitectura de la API central

**Decisión de arquitectura.** Mantener la API dentro del proyecto Nuxt como un **monolito modular**. Cada dominio organiza sus procesos en módulos funcionales y utiliza los servicios comunes del núcleo. La separación del backend en otro proyecto queda pendiente de evaluación.

## 1. Alcance y punto de partida

La plataforma atiende las necesidades internas del grupo empresarial. Una misma área puede prestar servicios a varias empresas y dos áreas con el mismo nombre pueden tener procesos diferentes.

- **Implementado.** El servidor de RRHH funciona con Nitro, Prisma y PostgreSQL. Los endpoints delegan las operaciones en el núcleo y en los módulos de RRHH. El [apartado 9.2](#92-endpoints-por-dominio) muestra las rutas actuales.
- **Organización interna.** Los siete módulos de RRHH están directamente bajo el dominio. El [apartado 9.1](#91-directorios-y-responsabilidades) detalla la estructura de Planillas.
- **Pendiente.** Incorporar otros dominios, acordar los accesos entre aplicaciones y habilitar eventos empresariales en tiempo real. El primer piloto propuesto es Comercial de Palma.

El [análisis de Palma del Río](analisis-palma-del-rio.md) define el alcance funcional de RRHH. Este documento amplía la perspectiva al grupo empresarial. Para futuras integraciones, las aplicaciones independientes podrán consumir la API central y conservar su lógica especializada donde ya funciona.

| Sistema | Situación conocida | Decisión de arquitectura |
| --- | --- | --- |
| Recursos Humanos | En desarrollo para Palma y Brighton. Nuxt, API en `server/api/`, Prisma y PostgreSQL. | Reutilizar los servicios del núcleo y mantener las reglas laborales dentro de RRHH. |
| Logística de Palma | Kardex desarrollado. | Conservar su gestión de movimientos y existencias. Definir la integración cuando se concrete el intercambio. |
| Matrículas de Brighton | Proyecto existente con usuarios, sesiones, equipos, contratos educativos, estudiantes y recibos. | Evaluar la vinculación de cuentas y la reutilización de sus procesos antes de migrar datos o código. |
| Comercial de Palma | En análisis. | Usarlo como piloto para conectar personal, disponibilidad de lotes y web. |
| Web de Palma | En desarrollo. | Consumir información pública de RRHH y Comercial y enviar las postulaciones a RRHH. |
| Gerencia | Necesidad identificada. | Consultar indicadores autorizados por empresa y área. Acordar las métricas antes de consolidarlas. |

De la constructora y la editorial solo conocemos el rubro. Sus procesos, equipos y necesidades de integración quedan pendientes de levantamiento.

## 2. Organización empresarial acordada

Este mapa identifica las responsabilidades de la plataforma. RRHH ya está implementado en este servidor. Las demás áreas representan ámbitos de trabajo por integrar o evaluar.

```text
API CENTRAL
├── Núcleo empresarial
│   ├── Identidad, sesiones y permisos
│   ├── Empresas, sedes y áreas
│   ├── Almacenamiento
│   ├── Comunicación en tiempo real
│   ├── Notificaciones
│   └── Auditoría
└── Dominios
    ├── RRHH
    │   ├── Selección de personal
    │   ├── Personal y expediente laboral
    │   ├── Planillas
    │   ├── Capacitaciones
    │   ├── Evaluación de desempeño
    │   ├── Bienestar
    │   └── Comunicaciones
    ├── Comercial
    ├── Logística
    ├── Administración
    └── Legal
```

Administración y Legal siguen el mismo criterio. Su contenido se definirá con los responsables de cada área. TI y Marketing son equipos compartidos conocidos. Su inclusión como dominios dependerá de los procesos que requieran aplicaciones propias.

## 3. Empresas, personas y acceso

La empresa identifica el contexto de los datos. El dominio identifica quién gestiona el proceso. Por ejemplo, RRHH utiliza el mismo módulo de Planillas al cambiar de Palma a Brighton. Para autorizar una operación se distinguen cuatro conceptos.

| Concepto | Pregunta | Ejemplo |
| --- | --- | --- |
| Empresa contratante | ¿Con quién tiene contrato la persona? | Palma del Río |
| Área de trabajo | ¿Qué función desempeña? | TI |
| Ámbito operativo | ¿A qué empresas presta servicio? | Palma y Brighton |
| Permiso | ¿Qué puede hacer en cada empresa? | Gestionar cuentas en ambas sin consultar remuneraciones |

Una persona puede atender a dos empresas con una sola cuenta y un solo contrato. Su responsabilidad en otra empresa no exige crear un segundo legajo laboral. Si existe una segunda relación laboral real, se registra por separado.

| Área | Alcance operativo conocido |
| --- | --- |
| RRHH | Un equipo administra personal de Palma y Brighton. |
| TI y Marketing | Equipos compartidos entre ambas empresas. |
| Comercial | Equipos y operaciones diferentes para Palma y Brighton. |
| Administración | Atiende a Palma y parte de las operaciones de Brighton. Falta identificar cuáles. |
| Legal | Posible atención compartida, pendiente de confirmar. |

El selector de empresa determina el contexto de la interfaz. La API deberá comprobar en cada operación la identidad, la empresa, el recurso solicitado y el permiso correspondiente. Un acceso parcial a Brighton debe limitarse a las funciones autorizadas. El mismo criterio se aplicará a archivos, reportes y suscripciones en tiempo real.

**Situación actual.** La contratación crea o reutiliza una cuenta de `users` y la vincula al trabajador y su contrato. El proyecto ya gestiona sesiones. Quedan por definir los permisos entre aplicaciones, el alcance operativo por empresa y la vinculación de las cuentas existentes en Brighton. Se reutilizará la identidad actual, evitando cuentas paralelas por sistema. OAuth 2.0 y OpenID Connect son opciones por evaluar para autorización e inicio de sesión compartido.

## 4. Núcleo empresarial

El núcleo concentra las funciones que pueden reutilizar varios dominios. Cada módulo importa la operación que necesita. Por ejemplo, Selección puede utilizar el almacenamiento común y conservar en su propio módulo las reglas de admisión y consulta del CV.

| Servicio | Implementación actual | Alcance pendiente |
| --- | --- | --- |
| Identidad y sesiones | `core/auth/` gestiona el acceso, la vigencia de las sesiones y la activación de cuentas. | Acordar el acceso entre aplicaciones. |
| Usuarios y permisos | `core/users/` gestiona datos del usuario. Hay roles y comprobaciones de acceso en procesos concretos. | Definir permisos por empresa, sistema y operación. |
| Estructura empresarial | `core/companies/` gestiona empresas, sedes y áreas. | Vincular las referencias de otros sistemas. |
| Almacenamiento | `core/storage/` contiene utilidades de archivos, logos y fotos. | Reutilizar esas capacidades cuando se incorporen nuevos dominios. |
| Tiempo real | `plugins/socket.io.ts` conecta Socket.IO con Nitro. `core/realtime/system.ts` registra `system:ready` y `system:ping`. | Autorizar suscripciones y distribuir eventos de negocio. |
| Notificaciones | Comunicaciones de RRHH ya gestiona publicaciones, entregas y encuestas. | Definir un servicio común de avisos que otros dominios puedan consumir. |
| Auditoría | Algunos procesos conservan su propio historial, como el tareo. | Acordar un registro transversal de actor, empresa, operación, recurso, fecha y resultado. |

El contenido de un comunicado y la selección de destinatarios pertenecen a RRHH. El servicio común de notificaciones podrá entregar el aviso y el de tiempo real podrá informar a las sesiones conectadas.

## 5. Cómo organizar cada dominio

Responsabilidad, modelo de negocio y especialización son criterios para analizar cada proceso. En el código, la unidad de organización es el módulo funcional. Las reglas se ubican junto al proceso que las aplica.

| Apartado | Qué describe | Ejemplo en RRHH |
| --- | --- | --- |
| Responsabilidades | Qué debe resolver el área. | Contratar personal y gestionar remuneraciones. |
| Modelo de negocio | Datos, relaciones, reglas y flujo de trabajo. | La contratación vincula cuenta, trabajador y contrato. El periodo de pago parte del tareo cerrado. |
| Especializaciones | Qué regla particular requiere un proceso y en qué circunstancias se aplica. | Una posible regla de comisiones dentro de remuneraciones, pendiente de validación. |

### Recursos Humanos

RRHH administra selección, planillas, capacitaciones, evaluación de desempeño y bienestar. El expediente laboral, los documentos y las comunicaciones dan soporte a estos procesos. La información laboral se mantiene por empresa.

Por ejemplo, al contratar se registra el vínculo laboral y se asignan los cursos publicados para la sede y el área. La identidad se reutiliza. El dominio de Comercial podrá consultar los datos laborales necesarios para incorporar a un asesor a su equipo y gestionará sus propias responsabilidades comerciales.

### Comercial

Palma necesita gestionar la disponibilidad de predios. El alcance de proyectos, reservas y ventas se validará con Comercial. Brighton ya gestiona matrículas con programas, planes, modalidades, estudiantes, contratos y condiciones de pago. Se conservarán las diferencias entre ambas operaciones. Antes de compartir clientes, asesores o reglas de financiamiento se verificará si tienen el mismo significado y ciclo de vida.

### Logística

El Kardex es el punto de partida. Logística mantiene los movimientos y las existencias. Cualquier área que necesite consultar stock deberá obtenerlo de Logística. Compras, aprobaciones y relaciones con otras empresas quedan por confirmar.

### Cuándo compartir, configurar o especializar

| Diferencia observada | Decisión |
| --- | --- |
| Misma operación y mismas reglas | Reutilizar la función del dominio responsable. |
| Cambian valores como porcentaje, plazo o límite | Configurarlos en el proceso correspondiente. |
| Cambia la condición que habilita o calcula la operación | Mantener la regla especializada en el dominio responsable e identificar el proceso. |
| Cambian las entidades y el flujo de trabajo | Mantener procesos propios y compartir solo los datos acordados. |

**Ejemplo hipotético de comisiones.** Comercial confirma la operación, el asesor y el importe. Si RRHH es responsable de liquidar la comisión, la regla se identifica como «RRHH → Planillas → Remuneraciones → Comisiones». Un cambio de porcentaje puede resolverse mediante configuración. Exigir una cuota cobrada o un mínimo de matrículas podría requerir reglas distintas. El área responsable, las condiciones y el desembolso todavía deben confirmarse.

Si otra responsabilidad necesita una regla existente, la consulta en el módulo responsable. Por ejemplo, Selección y Personal deben reutilizar la política de cierre de Planillas para proteger los periodos cerrados.

Una regla especializada puede ejecutarse detrás de la misma operación de la API. Se justificará un endpoint distinto cuando cambie lo que el consumidor necesita solicitar o recibir. El frontend presenta las opciones permitidas y el servidor aplica la regla correspondiente.

## 6. Comunicación entre sistemas

Dentro del servidor, un módulo puede llamar directamente a una función de otro módulo. Una aplicación externa consume las operaciones HTTP de la API. Cada dato tiene un dominio responsable de validarlo y actualizarlo. Los consumidores consultan ese dato o reciben sus cambios. Cuando necesitan modificarlo solicitan la operación al responsable. Así se evita que dos sistemas mantengan versiones incompatibles del mismo hecho.

| Flujo propuesto | Responsable | Qué recibe el consumidor |
| --- | --- | --- |
| RRHH → Web de Palma | RRHH | Convocatorias publicadas y vigentes. |
| Web de Palma → RRHH | RRHH | La web envía la postulación y recibe la confirmación. RRHH conserva el CV y gestiona la selección. |
| RRHH → Comercial | RRHH y núcleo, según el dato | Identificador del trabajador, vínculo vigente y acceso autorizado. Comercial gestiona su equipo. |
| Comercial → Web de Palma | Comercial | Proyectos y estado público de los lotes. La web no necesita datos del comprador. |
| Dominios → Gerencia | Cada dominio aporta sus indicadores | Métricas por empresa, periodo y área, con su definición y fecha de actualización. |

Gerencia podrá ver ventas de predios y matrículas por separado. Para sumar importes habrá que acordar moneda, periodo, tratamiento de anulaciones y si se mide lo contratado o lo cobrado.

### Tiempo real

**Flujo propuesto.** La aplicación consultará el estado inicial por HTTP. Una vez confirmada la transacción, el módulo responsable solicitará a `core/realtime/` la emisión de un evento. El núcleo comprobará los permisos de los destinatarios por empresa, dominio, área o usuario.

Planillas podrá emitir `rrhh.asistencia.registrada` y Comercial podrá emitir `comercial.lote.vendido` mediante el mismo servicio. Los módulos definirán el hecho y los datos necesarios para comunicarlo. El núcleo mantendrá la conexión y distribuirá los avisos.

El siguiente ejemplo describe la futura actualización del panel de Selección cuando llegue una postulación desde la web de Palma.

1. RRHH valida y guarda la postulación y su documentación.
2. Tras confirmar el registro, emite `rrhh.postulacion.creada` con el identificador del evento, la empresa, la convocatoria, la postulación y la fecha.
3. El servicio envía el aviso a las sesiones autorizadas de selección. El evento omite el CV y los datos personales.
4. El panel actualiza la lista y los contadores mediante la API. Si el evento llega dos veces, la postulación se cuenta una sola vez.
5. Al recuperar la conexión, el panel vuelve a consultar el estado vigente para recuperar cambios perdidos.

Los avisos que deban conservarse se registrarán para su consulta posterior. Si falla el canal en tiempo real, una operación ya confirmada conserva su validez y la consulta HTTP permite recuperar el estado. Para reservar un lote, Comercial debe volver a verificar su disponibilidad al confirmar la reserva.

## 7. Despliegue y continuidad

Actualmente RRHH y su API se despliegan juntos. Las carpetas de cada módulo comparten el proceso de Nitro y la conexión a PostgreSQL. Otras aplicaciones podrán desplegar su interfaz por separado y consumir la API. Un sistema existente también puede conservar su backend y exponer las operaciones acordadas mediante una integración. No se requiere trasladar todas las bases de datos ni separar ahora el servidor de RRHH.

| Incidente | Alcance posible |
| --- | --- |
| Falla una interfaz independiente | Las demás pueden continuar si sus dependencias siguen disponibles. |
| Falla una regla de un dominio | La operación afectada debe devolver un error controlado. |
| Se agotan recursos del proceso compartido o cae su base de datos | Pueden quedar afectados todos los dominios que dependan de ellos. |
| Falla la identidad central | Pueden fallar los nuevos accesos y las operaciones que necesiten validar una sesión. |
| Se interrumpe WebSockets | Se pierde la actualización inmediata hasta reconectar o consultar por HTTP. |

Separar la lógica por dominios facilita el mantenimiento. El aislamiento de fallos depende también del despliegue, los recursos y las dependencias compartidas. Se evaluará separar un servicio cuando haya una necesidad concreta de disponibilidad, carga o despliegue independiente.

## 8. Primer piloto y decisiones pendientes

El piloto propuesto es **Comercial de Palma, RRHH y la página web**. El piloto permitirá evaluar la integración manteniendo la API en el proyecto actual. Estos son los criterios de aceptación pendientes.

- Un trabajador contratado puede acceder a Comercial con su cuenta existente y solo con los permisos otorgados.
- Un usuario con acceso a Palma no obtiene datos ni eventos de Brighton sin autorización.
- Una reserva confirmada en Comercial actualiza la disponibilidad pública y una segunda solicitud no puede reservar el mismo lote.
- Una postulación enviada desde la web aparece una sola vez en RRHH, incluso tras una reconexión.
- Gerencia puede identificar la empresa, el periodo y el origen de cada indicador del piloto.

Falta acordar con las áreas los permisos efectivos, las reglas comerciales de Palma, los datos públicos, los indicadores y la integración de identidades de Brighton. El resultado del piloto orientará qué servicios conviene extraer y cuáles mantener en sus proyectos actuales.

## 9. Organización de server en el proyecto actual

### 9.1. Directorios y responsabilidades

El servidor permanece dentro de Nuxt y Nitro. Este árbol muestra la distribución física acordada para los módulos del apartado 2. Planillas sirve de ejemplo para los demás procesos.

```text
server/
├── api/
├── core/
├── domains/
│   ├── rrhh/
│   │   ├── seleccion/
│   │   ├── personal/
│   │   ├── planillas/
│   │   │   ├── services/
│   │   │   ├── policies/
│   │   │   ├── repositories/
│   │   │   ├── validations/
│   │   │   └── types/
│   │   ├── capacitaciones/
│   │   ├── desempeno/
│   │   ├── bienestar/
│   │   └── comunicaciones/
│   ├── comercial/
│   └── logistica/
├── integrations/
└── plugins/
```

**Estado actual.** Los endpoints están agrupados en `api/core/`, `api/rrhh/` y `api/system/`. Los siete módulos se encuentran en `domains/rrhh/`. Selección, Personal y Planillas reutilizan la política de cierre de tareo de Planillas. Comercial y Logística se incorporarán cuando se implementen sus procesos.

| Directorio | Responsabilidad |
| --- | --- |
| `api/` | Recibir solicitudes HTTP, comprobar el acceso, delegar la operación y devolver la respuesta. |
| `core/` | Mantener una implementación común de los servicios corporativos del apartado 4. |
| `domains/` | Agrupar los módulos funcionales de cada área y las reglas propias de sus procesos. |
| `integrations/` | Encapsular las consultas a proveedores y fuentes externas como DNI, RUC y ubigeo. |
| `plugins/` | Inicializar Prisma y conectar Socket.IO con Nitro. |

El árbol omite dos directorios técnicos que se conservan en el proyecto. `generated/` contiene el cliente generado por Prisma y `utils/` reúne utilidades técnicas generales. El esquema y las migraciones permanecen en `prisma/` en la raíz.

#### Organización interna de un módulo

Todos los módulos de RRHH y los que se incorporen en otras áreas siguen la misma estructura. El árbol despliega Planillas como ejemplo. Cada módulo utiliza las cinco carpetas siguientes y reutiliza las funciones comunes del dominio o del núcleo.

| Carpeta | Qué contiene | Ejemplo en Planillas |
| --- | --- | --- |
| `services/` | Operaciones del módulo que coordinan reglas, persistencia y servicios compartidos. | Registrar marcaciones o cerrar el tareo. |
| `policies/` | Reglas que determinan si una operación está permitida. | `period-lock.ts` impide modificar fechas de un tareo cerrado. |
| `repositories/` | Consultas y escrituras de datos que conviene encapsular o reutilizar. | Consultar los periodos cerrados que se cruzan con un rango de fechas. |
| `validations/` | Comprobaciones de formato y consistencia de los datos recibidos. | Validar las fechas y horas de una marcación importada. |
| `types/` | Tipos y contratos internos del módulo. | Definir los datos de una marcación y el resultado de una importación. |

La responsabilidad se identifica por el módulo. Su modelo de negocio se expresa en las entidades, reglas y operaciones que lo componen. Una especialización se ubica junto al proceso que la necesita. Por ejemplo, si se confirma una regla particular de comisiones, pertenecerá a Planillas y se identificará por su función.

#### Dependencias de los módulos

`services/` contiene las operaciones del módulo. Al guardar una marcación, el servicio de asistencia aplica la política de cierre de Planillas y registra la operación. Para comunicar el resultado utilizará directamente el servicio del núcleo descrito en el apartado 6. No hace falta crear un segundo cliente de Socket.IO ni archivos que solo enumeren dependencias.

### 9.2. Endpoints por dominio

El servidor registra 79 manejadores HTTP. El núcleo reúne 21, RRHH tiene 56 y las comprobaciones del sistema suman 2. El árbol agrupa los archivos por prefijo de ruta.

```text
server/api/
├── core/
│   ├── auth/
│   ├── companies/
│   └── storage/avatars/
├── rrhh/
│   ├── seleccion/
│   │   ├── jobs/
│   │   ├── openings/
│   │   ├── applications/
│   │   ├── hiring/
│   │   └── talent/
│   ├── personal/
│   │   └── labor/
│   ├── planillas/
│   │   ├── attendance/
│   │   ├── schedules/
│   │   ├── payroll/
│   │   └── tareo/
│   ├── capacitaciones/
│   │   └── courses/
│   ├── desempeno/
│   ├── bienestar/
│   └── comunicaciones/
└── system/
    └── health/
```

### 9.3. Correspondencia de rutas

Los prefijos son relativos a `/api/`. La tabla cubre las familias actuales y conserva los métodos, parámetros dinámicos y subrutas de cada una. La columna anterior sirve como referencia histórica. Los consumidores deben utilizar los prefijos actuales.

| Prefijo anterior | Prefijo actual |
| --- | --- |
| `auth` | `core/auth` |
| `avatars` | `core/storage/avatars` |
| `companies` | `core/companies` |
| `jobs` | `rrhh/seleccion/jobs` |
| `openings` | `rrhh/seleccion/openings` |
| `applications` | `rrhh/seleccion/applications` |
| `hiring` | `rrhh/seleccion/hiring` |
| `talent` | `rrhh/seleccion/talent` |
| `labor` | `rrhh/personal/labor` |
| `attendance` | `rrhh/planillas/attendance` |
| `schedules` | `rrhh/planillas/schedules` |
| `payroll` | `rrhh/planillas/payroll` |
| `tareo` | `rrhh/planillas/tareo` |
| `courses` | `rrhh/capacitaciones/courses` |
| `performance` | `rrhh/desempeno` |
| `wellness` | `rrhh/bienestar` |
| `communications` | `rrhh/comunicaciones` |
| `health` | `system/health` |

El endpoint `server/api/rrhh/seleccion/applications/[companyId]/[id]/hire.post.ts` delega la contratación en Selección. La operación crea o reutiliza la cuenta, registra el vínculo laboral y asigna los cursos correspondientes.

### 9.4. Correspondencia de archivos internos

Las rutas son relativas a `server/`.

| Archivos de referencia | Ubicación actual |
| --- | --- |
| `auth.ts`, `auth-user.ts`, `auth-validation.ts` | `core/auth/` para identidad y sesiones, `core/users/` para datos de cuenta |
| `company.ts`, `company-logo.ts` | `core/companies/` para la estructura empresarial y `core/auth/` para la validación de sesión |
| `uploads.ts`, `logo-storage.ts`, `profile-photo.ts` | `core/storage/` |
| `dniperu-service.ts`, `ruc-search.ts`, `ubigeo-inei.ts` | `integrations/dniperu/`, `integrations/ruc/` e `integrations/ubigeo/`, respectivamente |
| `lookup-error.ts` | `integrations/` para el manejo común de errores de consulta |
| `applications.ts`, `openings.ts`, `resume-storage.ts` | `domains/rrhh/seleccion/services/` |
| `labor.ts` | `domains/rrhh/personal/policies/` |
| `attendance.ts`, `payroll.ts`, `schedules.ts`, `tareo.ts` | `domains/rrhh/planillas/services/` |
| `closed-periods.ts` | `domains/rrhh/planillas/repositories/` |
| `attendance.ts` (validación de marcaciones) | `domains/rrhh/planillas/validations/` |
| `inputs.ts` | `domains/rrhh/planillas/types/` |
| `period-lock.ts` | `domains/rrhh/planillas/policies/` para la regla de bloqueo por periodo cerrado |
| `courses.ts`, `academic.ts` | `domains/rrhh/capacitaciones/services/` |
| `wellness.ts` | `domains/rrhh/bienestar/policies/` |
| `communications.ts` | `domains/rrhh/comunicaciones/policies/` |
| `list-reviews.ts`, `save-review.ts` | `domains/rrhh/desempeno/services/` |
| `birth-date.ts`, `prisma.ts` | `utils/` para utilidades de fecha y acceso a datos |

Los archivos `domains/rrhh/context.ts` y `domains/rrhh/validation.ts` contienen funciones comunes a varios módulos de RRHH. La reorganización interna de los módulos conserva las rutas HTTP del apartado 9.3.
