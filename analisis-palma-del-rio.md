# Sistema de Gestión de Recursos Humanos Multiempresa

## Palma del Río, Brighton y empresas que se incorporen

**Documento:** Análisis funcional y arquitectónico preliminar  
**Versión:** 0.3  
**Fecha:** 14 de diciembre de 2026  
**Estado:** Alcance definido como RR. HH. multiempresa; detalle funcional pendiente de validación con Recursos Humanos y Gerencia.

## 1. Contexto y objetivo

El encargo comprende cinco módulos de Recursos Humanos: planillas, selección de personal, capacitación, evaluación de desempeño y actividades de bienestar. Adicionalmente, se requiere gestionar encuestas, comunicaciones internas y un portal de autoservicio para los trabajadores.

El sistema debe permitir reutilizar la información desde la postulación hasta el cese laboral, evitando duplicidad de registros. Debe atender a Palma del Río, Brighton y las empresas que se incorporen, con usuarios autorizados, configuración y reglas de Recursos Humanos por empresa.

**Decisión de alcance:** este proyecto se dedicará exclusivamente a Recursos Humanos. Legal, logística, comercial, finanzas, operaciones y otras áreas se gestionarán mediante sistemas y proyectos independientes, cada uno con su propia lógica de negocio. Los cinco módulos de RR. HH. compartirán la base laboral y las funciones de apoyo dentro de este sistema. Las integraciones con otros sistemas se definirán cuando un proceso concreto las requiera y se valide su alcance.

```mermaid
flowchart TD
    A[RR. HH. multiempresa] --> B[Palma del Río]
    A --> C[Brighton]
    A --> D[Otras empresas incorporadas]
    A --> E[Módulos de Recursos Humanos]
    E --> F[Planillas]
    E --> G[Selección de personal]
    E --> H[Capacitación]
    E --> I[Evaluación de desempeño]
    E --> J[Actividades de bienestar]
    A --> K[Empresas, usuarios y permisos]
    A --> L[Base laboral compartida]
    A --> M[Portal del trabajador]
```

La delimitación del proyecto a RR. HH. multiempresa y la separación de los sistemas de las demás áreas quedan definidas en este documento. El detalle de los procesos, las funcionalidades adicionales y las reglas de cada empresa deberán validarse antes de comprometer su implementación.

## 2. Los cinco módulos de Recursos Humanos

El alcance funcional se organiza en cinco módulos: **planillas, selección de personal, capacitación, evaluación de desempeño y actividades de bienestar**. El control de asistencia y tareo se describe como componente de apoyo a planillas; la administración de personal se detalla como función compartida en la sección 3.1.

### 2.1. Planillas

**Objetivo:** gestionar la información remunerativa y distribuir los documentos de pago, integrando los resultados del tareo.

#### 2.1.1. Gestión remunerativa y documentos de pago

| Submódulo | Funcionalidades |
|---|---|
| Remuneraciones | Sueldos y conceptos remunerativos. |
| Periodos de pago | Apertura, procesamiento, revisión y cierre. |
| Ingresos | Bonificaciones, comisiones y horas extras. |
| Descuentos | Adelantos, préstamos y descuentos aplicables. |
| Beneficios sociales | CTS, gratificaciones y vacaciones según régimen. |
| Aportes y retenciones | AFP, ONP, EsSalud y quinta categoría cuando corresponda. |
| Boletas | Generación o importación, publicación y constancia de recepción. |
| Liquidaciones | Procesamiento de beneficios por cese, si está dentro del alcance. |
| Integración contable | Exportaciones o integración con el sistema existente. |
| Declaraciones | Preparación de información para T-Registro y PLAME, si corresponde. |
| Historial | Consulta de periodos anteriores y trazabilidad de modificaciones. |

**Decisión crítica:** distinguir entre un sistema que consolida el tareo e importa boletas de un software existente y un motor completo de cálculo de planillas. La segunda alternativa requiere reglas laborales, tributarias y remunerativas versionadas, validación especializada y pruebas de cálculo. No se considera confirmada en el encargo inicial.

#### 2.1.2. Control de asistencia y tareo

**Objetivo:** registrar y consolidar la jornada laboral de los trabajadores para alimentar el proceso de planillas.

| Submódulo | Funcionalidades |
|---|---|
| Marcaciones | Entradas, salidas, inicio y fin de refrigerio, fecha, origen de la marcación. |
| Asistencias | Consulta individual y grupal de jornadas y días trabajados. |
| Tareo | Consolidación de horas ordinarias, extras, ausencias y días trabajados. |
| Horarios | Horarios individuales, grupales, rotativos y nocturnos. |
| Turnos | Programación y asignación de turnos. |
| Horas extras | Solicitud, registro, autorización y consolidación. |
| Incidencias | Tardanzas, faltas y marcaciones incompletas. |
| Permisos | Solicitudes, justificaciones y aprobaciones. |
| Descansos médicos | Periodos y documentación sustentatoria con acceso restringido. |
| Calendario laboral | Feriados, descansos y días no laborables. |
| Cierre de tareo | Validación, aprobación, bloqueo y reapertura autorizada por periodo. |
| Reportes | Información por trabajador, sede, empresa, área y periodo. |

```mermaid
flowchart TD
    A[Registro de marcaciones] --> B[Procesamiento de asistencias]
    B --> C[Revisión de incidencias]
    C --> D[Validación del responsable]
    D --> E[Cierre de tareo]
    E --> F[Envío a planillas]
```

Se debe determinar cómo se realizan actualmente las marcaciones: relojes biométricos, tarjetas, registros manuales o software externo. Como alternativas sujetas a validación, se pueden contemplar marcaciones móviles, QR, geolocalización y operación sin conexión. Las marcaciones originales deben conservarse; las correcciones deben contar con justificación, responsable y auditoría.

##### Edición de turnos y horarios con fecha de vigencia (pendiente de desarrollo)

Actualmente, para modificar un turno u horario en uso, RR. HH. debe duplicarlo y actualizar las asignaciones. Se permitirá editarlo directamente e indicar desde qué fecha se aplicará el cambio.

- Al editar un turno, actualizar desde la fecha elegida las jornadas que utilicen ese turno en los horarios asignados.
- Al editar un horario, aplicar los cambios de días laborables, turnos, descansos y rotaciones a quienes lo tengan asignado individualmente o lo hereden por sede y área.
- Reflejar los cambios automáticamente en Programación, respetando la vigencia de cada contrato, las excepciones por día y las reasignaciones posteriores.
- Conservar las versiones anteriores para que la consulta de cualquier fecha previa muestre la programación que regía ese día.

##### Claridad de las incidencias que impiden el cierre del tareo (pendiente de evaluación con RR. HH.)

En una jornada con entrada registrada y sin salida, el aviso «Marcación incompleta» y la acción «Ver asistencia» dificultaron identificar qué dato faltaba. La ficha de la incidencia ya identifica la marcación pendiente y permite abrir el formulario de corrección.

Validar con RR. HH. si conviene mostrar también en el resumen del tareo qué impide el cierre, a qué trabajador y fecha corresponde cada incidencia y qué acción permite resolverla. Por ejemplo, «Falta registrar la salida» junto a «Registrar salida». La hora de salida programada sirve de referencia y debe distinguirse de la hora real confirmada.

Comprobar si, después de guardar la corrección, resulta claro qué pendientes quedan o si ya se puede validar el periodo.

### 2.2. Selección de personal (ATS)

**Objetivo:** centralizar las convocatorias, postulaciones y etapas de contratación, incluyendo la página web corporativa.

| Submódulo | Funcionalidades |
|---|---|
| Requerimientos | Solicitudes de contratación por áreas. |
| Aprobaciones | Autorización de plazas y presupuesto. |
| Ofertas laborales | Creación, publicación y cierre de convocatorias. |
| Portal de empleos | Vacantes públicas y formularios de postulación. |
| Postulaciones | Datos personales, CV y documentos. |
| Banco de talentos | Historial de candidatos y perfiles, sujeto a política de conservación. |
| Preselección | Filtros por requisitos, experiencia y estudios. |
| Entrevistas | Programación, responsables y resultados. |
| Evaluaciones | Pruebas técnicas, psicológicas u otras según el puesto. |
| Comunicaciones | Notificaciones a los candidatos. |
| Contratación | Selección final y transferencia de información al expediente laboral. |
| Indicadores | Tiempo de contratación, postulantes y fuentes de captación. |

```mermaid
flowchart TD
    A[Solicitud de personal] --> B[Aprobación de vacante]
    B --> C[Publicación de oferta]
    C --> D[Recepción de postulaciones]
    D --> E[Preselección y entrevistas]
    E --> F[Evaluaciones]
    F --> G{Decisión de contratación}
    G -->|Seleccionado| H[Alta laboral]
    G -->|No seleccionado| I[Historial o banco de talentos autorizado]
```

Computrabajo y Bumeran pueden continuar como fuentes de captación. Las integraciones automáticas quedan condicionadas a las interfaces y autorizaciones disponibles; alternativamente puede contemplarse importación manual.

#### Evaluaciones de postulantes (pendiente de desarrollo)

Postulaciones ya incluye la etapa **Evaluación**. Queda pendiente gestionar las pruebas desde la ficha del postulante.

- Permitir varias evaluaciones por postulación y conservar su historial. Cada prueba podrá ser técnica, psicológica, práctica o de otro tipo según el puesto.
- Asignar al responsable entre los usuarios existentes. Si la prueba requiere una cita, reutilizar la agenda de Entrevistas para registrar fecha, hora e instrucciones.
- Al registrar la evaluación, cambiar automáticamente la etapa de la postulación a **Evaluación**.
- Al finalizar la prueba, registrar el resultado, el puntaje opcional y las observaciones del evaluador. Permitir adjuntar el informe.
- RR. HH. decidirá si selecciona o descarta al postulante. La calificación por sí sola no cambiará esa decisión.

#### Comunicaciones con postulantes (pendiente de desarrollo)

Enviar correos automáticos a la dirección registrada en la postulación, sin exigir una cuenta al candidato. Cada envío se activará al guardar la acción correspondiente.

| Acción | Contenido del correo |
|---|---|
| Registrar la postulación | Confirmación de recepción y puesto al que postuló. |
| Programar una entrevista | Fecha, hora, modalidad y dirección, enlace o teléfono según corresponda. |
| Reprogramar una entrevista | Datos actualizados de la cita. |
| Cancelar una entrevista | Aviso de cancelación con la fecha y hora de la cita cancelada. |
| Programar una evaluación | Fecha, hora e instrucciones para la prueba. |
| Marcar la postulación como seleccionada | Confirmación de selección y siguientes pasos. |
| Marcar la postulación como no seleccionada | Comunicación de la decisión y agradecimiento por participar. |

Mostrar el historial de envíos y la opción de reenviar cada correo en la misma ficha de Postulaciones. Los correos de selección o descarte se enviarán cuando RR. HH. registre su decisión.

### 2.3. Capacitación (LMS)

**Objetivo:** gestionar el aprendizaje obligatorio y complementario durante toda la relación laboral.

#### Administración académica

| Submódulo | Funcionalidades |
|---|---|
| Catálogo | Inducción corporativa, capacitación por área y especialización. |
| Estructura | Cursos, módulos, unidades, sesiones y lecciones. |
| Contenidos | Videos, documentos, presentaciones y otros materiales. |
| Rutas de aprendizaje | Cursos obligatorios por cargo, área o empresa. |
| Asignaciones | Inscripciones individuales, grupales y automáticas. |
| Capacitaciones presenciales | Programación, asistencia y evidencias. |
| Instructores | Responsables internos y externos. |
| Certificados | Generación, vigencia y renovación. |
| Plan anual | Programación y presupuesto de capacitación. |

#### Evaluaciones académicas

| Submódulo | Funcionalidades |
|---|---|
| Banco de preguntas | Preguntas reutilizables y categorizadas. |
| Exámenes | Una o varias evaluaciones por curso, módulo o sesión. |
| Tipos de preguntas | Alternativas, verdadero/falso y desarrollo. |
| Configuración | Tiempo límite, intentos, nota mínima y ponderaciones. |
| Calificación | Automática o manual. |
| Resultados | Respuestas, notas, resolución y registro de intentos. |
| Reevaluaciones | Recuperaciones y nuevos intentos. |

#### Seguimiento del aprendizaje

Registrar fecha de asignación e inicio, última actividad, sesión actual, avance, lecciones completadas, tiempo activo, notas, intentos y fecha de finalización. El tiempo activo no debe equipararse simplemente al tiempo que una pestaña permanece abierta; se propone medir actividad mediante eventos y periodos de inactividad.

Ejemplo ilustrativo:

| Curso | Avance | Nota |
|---|---:|---|
| Inducción corporativa | 100% | 18/20 |
| Seguridad y salud en el trabajo | 100% | 17/20 |
| Procedimientos del área | 65% | Pendiente |
| Buenas prácticas laborales | 30% | Pendiente |
| Políticas internas | 0% | Pendiente |

### 2.4. Evaluación de desempeño (PMS)

**Objetivo:** gestionar evaluaciones entre superiores y subordinados, consolidar resultados y facilitar la revisión por RR. HH. y Gerencia.

Se propone permitir configuraciones de evaluación por superior, subordinados, compañeros y autoevaluación (modelos de 90°, 180°, 270° y 360°, cuya composición exacta debe validarse con la empresa).

| Submódulo | Funcionalidades |
|---|---|
| Periodos | Evaluaciones mensuales, trimestrales, anuales u otros ciclos. |
| Competencias | Liderazgo, responsabilidad, productividad y otras. |
| Objetivos | Metas individuales y grupales. |
| Formularios | Cuestionarios configurables por cargo y perfil. |
| Ponderaciones | Pesos por competencia, pregunta y tipo de evaluador. |
| Asignación | Determinación de quién evalúa a quién. |
| Resultados | Consolidación automática y escalas de calificación. |
| Confidencialidad | Anonimato cuando corresponda y restricciones de acceso. |
| Retroalimentación | Observaciones y comentarios. |
| Planes de mejora | Compromisos, acciones correctivas y plazos. |
| Seguimiento | Comparación de resultados entre periodos. |
| Revisión gerencial | Validación de resultados y registro de decisiones. |

Ejemplo de ponderación (no constituye una política aprobada):

| Evaluador | Peso | Calificación | Aporte |
|---|---:|---:|---:|
| Superior | 40% | 85% | 34.0 |
| Subordinados | 25% | 78% | 19.5 |
| Compañeros | 20% | 90% | 18.0 |
| Autoevaluación | 15% | 92% | 13.8 |
| **Total** | **100%** | | **85.3%** |

La continuidad laboral no debe decidirse automáticamente por una calificación. La decisión corresponde a las personas autorizadas, considerando el contexto, revisión de resultados y criterios laborales aplicables. Deben definirse mecanismos de rectificación y revisión.

### 2.5. Actividades de bienestar

**Objetivo:** planificar, ejecutar y documentar actividades internas, incluyendo el control de presupuesto y gastos.

| Submódulo | Funcionalidades |
|---|---|
| Plan anual | Programación de actividades durante el año. |
| Calendario | Fechas, responsables y eventos. |
| Actividades | Objetivos, beneficiarios, estados y responsables. |
| Participantes | Inscripciones y asistencia. |
| Presupuestos | Montos solicitados, aprobados y ejecutados. |
| Gastos | Costos, comprobantes y rendiciones. |
| Proveedores | Servicios y proveedores relacionados. |
| Aprobaciones | Autorizaciones de actividades y gastos. |
| Evidencias | Fotografías, videos y documentos. |
| Evaluaciones | Encuestas posteriores a las actividades. |
| Informes | Participación, resultados y ejecución presupuestaria. |

Ejemplo ilustrativo de control anual:

| Categoría | Aprobado | Ejecutado |
|---|---:|---:|
| Actividades recreativas | S/ 15,000 | S/ 12,000 |
| Integración | S/ 20,000 | S/ 9,500 |
| Campañas de salud | S/ 15,000 | S/ 8,000 |
| Celebraciones | S/ 10,000 | S/ 5,000 |
| **Total** | **S/ 60,000** | **S/ 34,500** |

Saldo ilustrativo: S/ 25,500. Cuando corresponda, las solicitudes de compra, órdenes de servicio y movimientos asociados se coordinarán con los sistemas independientes de finanzas o logística. El módulo de bienestar conservará el seguimiento de su presupuesto y gastos; cualquier intercambio con otros sistemas tendrá un alcance acordado.

## 3. Funciones y servicios transversales de apoyo

Estas funciones dan soporte a los cinco módulos principales. Sus funcionalidades propuestas deben validarse antes de comprometer el alcance definitivo.

### 3.1. Administración de personal (HRIS)

La administración de personal constituye la base compartida de datos laborales que utilizan los cinco módulos. La selección termina con la contratación; desde allí comienza la administración de la relación laboral. Su detalle funcional debe validarse con RR. HH.

| Submódulo | Funcionalidades |
|---|---|
| Ficha del trabajador | Datos personales, foto, contacto y documentos. |
| Expediente digital | Documentación personal y laboral. |
| Contratos | Generación, renovaciones, adendas, vencimientos e historial. |
| Firmas | Documentos firmados, constancias y trazabilidad; mecanismo por definir. |
| Vacaciones | Saldos, solicitudes, programación y aprobación. |
| Organización | Empresas, sedes, áreas, cargos y jerarquías. |
| Movimientos internos | Ascensos, cambios de cargo, sede o empresa. |
| Dependientes | Información familiar y derechohabientes cuando corresponda. |
| Historial laboral | Cambios contractuales y remunerativos. |
| Medidas disciplinarias | Amonestaciones e incidencias con acceso restringido. |
| Incorporación | Documentación, accesos, inducciones y asignación de recursos. |
| Desvinculación | Cese, devolución de recursos y baja de accesos. |

### 3.2. Servicios compartidos

Estas funcionalidades se compartirán entre los cinco módulos de RR. HH., el portal del trabajador y las empresas autorizadas. Su configuración debe responder a procesos concretos del área, con permisos y datos asociados a la empresa correspondiente.

| Servicio | Funcionalidades |
|---|---|
| Encuestas y formularios | Satisfacción, clima laboral, formularios dinámicos, anonimato y estadísticas. |
| Comunicaciones internas | Comunicados, segmentación por empresa y área, confirmación de lectura. |
| Gestión documental | Archivos, versiones, plantillas, firmas y vencimientos. |
| Notificaciones | Correo, notificaciones internas, push y eventualmente WhatsApp. |
| Solicitudes y aprobaciones | Flujos de autorización por empresa y área. |
| Mesa de atención interna | Consultas, reclamos y solicitudes del personal. |
| Calendario corporativo | Eventos, cumpleaños, actividades y vencimientos. |
| Reportes y estadísticas | Indicadores, filtros, exportaciones y reportes programados. |
| Auditoría | Operaciones, modificaciones, accesos sensibles y responsables. |

Por ejemplo, las encuestas podrán utilizarse para clima laboral y evaluación de actividades de bienestar, mientras que las aprobaciones podrán resolver solicitudes de personal, permisos o actividades dentro de RR. HH.

## 4. Portal del trabajador (ESS)

Canal de acceso de los trabajadores a las funcionalidades autorizadas de los cinco módulos y sus servicios de apoyo. Se plantea como una interfaz diferenciada del panel administrativo dentro del proyecto de RR. HH., inicialmente web responsive; la PWA y una aplicación móvil posterior quedan sujetas a validación. Sus operaciones utilizan los mismos datos, permisos y reglas de negocio de RR. HH.

| Funcionalidad | Alcance |
|---|---|
| Mi perfil | Consulta y solicitud de actualización de datos. |
| Asistencias | Marcación si se autoriza, historial e incidencias propias. |
| Boletas | Consulta y descarga segura de documentos de pago. |
| Vacaciones | Saldos, solicitudes y seguimiento. |
| Capacitaciones | Cursos, sesiones, exámenes, notas y certificados. |
| Desempeño | Evaluaciones asignadas y resultados autorizados. |
| Comunicados | Recepción, lectura y confirmación. |
| Documentos | Contratos, constancias y documentos autorizados. |
| Encuestas | Participación en encuestas asignadas. |
| Bienestar | Actividades, inscripciones y participación. |
| Solicitudes | Permisos, justificaciones y trámites. |
| Atención RR. HH. | Consultas y seguimiento de solicitudes. |

## 5. Ciclo de vida del trabajador y modelo conceptual

```mermaid
flowchart TD
    A[Postulante] --> B[Candidato]
    B --> C[Contratación]
    C --> D[Incorporación e inducción]
    D --> E[Trabajador activo]
    E --> F[Capacitación y desempeño]
    F --> E
    E --> G[Desvinculación]
    G --> H[Historial laboral]
    H -.->|Reincorporación| C
```

No se debe confundir la identidad personal con la cuenta de acceso, la postulación o la relación laboral.

| Entidad | Responsabilidad |
|---|---|
| Person | Identidad y datos personales. |
| User | Cuenta de acceso. |
| Candidate | Perfil de candidato. |
| Application | Postulación a una vacante específica. |
| Employee | Vinculación laboral con una empresa. |
| EmploymentContract | Contrato o relación contractual. |
| EmployeeAssignment | Asignación de área, cargo y sede, con historial. |

Una persona puede tener varias postulaciones, contratos o relaciones laborales, incluyendo reincorporaciones. La reutilización de información entre empresas debe respetar el aislamiento y las autorizaciones correspondientes.

## 6. Arquitectura del sistema de RR. HH. multiempresa

### 6.1. Jerarquía organizacional

| Nivel | Representación |
|---|---|
| Grupo empresarial | Agrupación de empresas relacionadas, cuando corresponda para la administración y los reportes autorizados de RR. HH. |
| Empresa | Razón social o entidad jurídica. |
| Sede | Establecimiento o ubicación de trabajo. |
| Área | Unidad del organigrama para ubicar al personal, definir responsables y limitar el alcance de los accesos. |
| Cargo | Posición dentro de la estructura. |
| Módulo de RR. HH. | Planillas, selección, capacitación, evaluación de desempeño o actividades de bienestar. |

Las empresas podrán compartir un equipo administrador de RR. HH. y contar con accesos y configuraciones particulares. Las áreas y los cargos se registran como parte de su estructura laboral; los procesos propios de legal, logística, comercial u otras áreas corresponden a sus sistemas independientes.

La administración de varias empresas no implica que cada una requiera un proyecto o una base de datos distinta. El nivel de aislamiento de sus datos se validará según la independencia administrativa, los accesos compartidos y las necesidades de operación.

### 6.2. Arquitectura lógica

```mermaid
flowchart TD
    A[Portal público de empleos] --> D[API de RR. HH.]
    B[Portal del trabajador] --> D
    C[Panel administrativo y gerencial de RR. HH.] --> D
    D --> E[Identidad, empresas, permisos y auditoría]
    E --> F[Base laboral y cinco módulos de RR. HH.]
    F --> G[(Persistencia de RR. HH. con aislamiento por empresa)]
    F --> H[Almacenamiento privado por empresa]
    F --> I[Procesos asíncronos e integraciones acordadas]
```

### 6.3. Organización interna del proyecto

El proyecto mantendrá los cinco módulos de RR. HH. organizados por sus procesos y reglas de negocio. La administración de personal, empresas, usuarios, permisos, archivos y auditoría dará soporte a esos módulos. Se reutilizarán la información laboral y las funciones compartidas que correspondan a cada proceso.

Las páginas y componentes resolverán la presentación; los endpoints validarán las solicitudes, la sesión y los permisos; la lógica de negocio se organizará por dominio dentro del servidor. Los sistemas de las demás áreas tendrán sus propios proyectos, configuración y lógica. Sus procesos no formarán parte del catálogo de módulos de este proyecto.

### 6.4. Estrategia de bases de datos

La base tecnológica del proyecto es PostgreSQL con Prisma. La persistencia de RR. HH. debe identificar la empresa correspondiente a cada relación laboral, proceso y documento, y aplicar ese contexto en las consultas y operaciones autorizadas.

- Los datos personales y la cuenta de acceso se distinguirán de las relaciones laborales con cada empresa.
- Las relaciones entre registros deberán respetar su alcance empresarial.
- El contexto de empresa se validará en backend y se propagará al almacenamiento, los trabajos asíncronos, la caché y los reportes que se implementen.
- La consolidación entre empresas estará limitada a usuarios expresamente autorizados.
- La información de los demás sistemas se intercambiará mediante integraciones acordadas, con responsabilidades de escritura y consulta definidas.

La distribución física de los datos —base compartida, esquemas o bases diferenciadas— se definirá durante el levantamiento, según volumen, aislamiento, respaldos y capacidad operativa. La separación de sistemas por área ya está definida y es independiente de esta elección.

### 6.5. Administración multiempresa e interfaz

El panel contará con un apartado de administración de empresas. Permitirá registrar las empresas atendidas por RR. HH., su estructura laboral, los usuarios asignados, los permisos y las configuraciones aplicables.

Una cuenta podrá tener acceso a varias empresas y asumir distintos roles o alcances en cada una. La configuración por empresa comprenderá los módulos de RR. HH. habilitados y, según el proceso validado, sus formularios, etapas, aprobaciones, responsables y parámetros. El catálogo funcional del proyecto conservará los cinco módulos definidos en la sección 2. Las reglas deberán contar con historial y vigencia para preservar los procesos y resultados anteriores.

Una vez iniciada sesión, la interfaz ofrecerá un selector de empresa. La navegación corresponderá siempre a RR. HH. y mostrará los módulos y acciones habilitados para la empresa y autorizados para el usuario. Las áreas del organigrama se utilizarán como datos y filtros de los procesos laborales. Los equipos que atiendan varias empresas podrán disponer de vistas consolidadas autorizadas; las operaciones deberán identificar claramente la empresa sobre la que se actúa.

## 7. Integración entre módulos y sistemas externos

| Evento | Acción derivada |
|---|---|
| Candidato contratado | Creación del expediente laboral. |
| Trabajador incorporado | Asignación de inducciones. |
| Contrato próximo a vencer | Notificación a responsables. |
| Vacaciones aprobadas | Actualización de calendario y tareo. |
| Tareo cerrado | Disponibilidad de información para planillas. |
| Planilla aprobada | Publicación de boletas. |
| Capacitación completada | Actualización del historial académico. |
| Evaluación deficiente | Posible propuesta de plan de mejora. |
| Actividad aprobada | Registro del presupuesto de bienestar y, si se acuerda una integración, envío de la solicitud al sistema de compras correspondiente. |
| Cese laboral | Proceso de salida y revocación de los accesos a este sistema que correspondan a la relación laboral finalizada. |

Se propone utilizar eventos de dominio, colas, operaciones idempotentes y trazabilidad de reintentos para los procesos que lo requieran.

Las integraciones con sistemas de legal, logística, comercial, finanzas u otras áreas se definirán por necesidad concreta: datos intercambiados, sistema responsable, autorizaciones, formato, frecuencia y manejo de errores. Su implementación estará sujeta a validación; la lógica propia de cada área permanecerá en su sistema.

## 8. Roles y permisos

| Rol | Alcance |
|---|---|
| Superadministrador | Administración técnica, sin acceso indiscriminado a datos laborales. |
| Administrador de RR. HH. multiempresa | Administración de empresas, usuarios y configuración dentro del alcance autorizado. |
| Administrador de empresa | Configuración y accesos de las empresas asignadas. |
| Gerencia general | Indicadores consolidados autorizados. |
| Jefatura de RR. HH. | Supervisión de procesos del área. |
| Responsable de planillas | Tareo, remuneraciones y boletas autorizadas. |
| Responsable de selección | Convocatorias y postulaciones. |
| Responsable de capacitación | Cursos y seguimiento. |
| Responsable de evaluación de desempeño | Periodos, formularios, asignaciones y resultados autorizados. |
| Responsable de bienestar | Actividades y presupuestos. |
| Jefe de área | Gestión y supervisión de su equipo. |
| Instructor | Contenidos y evaluaciones académicas. |
| Trabajador | Información y servicios propios. |
| Postulante | Convocatorias y postulaciones propias. |
| Auditor | Consulta autorizada de registros e historial. |

La autorización debe combinar roles, acciones y alcance organizacional:

`Usuario → Empresa autorizada → Módulo de RR. HH. → Acción permitida`

Cuando corresponda, el alcance se restringirá adicionalmente por sede, área, equipo o información propia. Una misma cuenta podrá tener permisos diferentes en cada empresa.

Un responsable de planillas de una empresa no debe acceder automáticamente a las remuneraciones de otra. Debe aplicarse mínimo privilegio, separación de funciones y verificación de acceso en el backend.

## 9. Dashboard gerencial

Indicadores propuestos:

| Dimensión | Indicadores |
|---|---|
| Personal | Trabajadores activos, distribución por área, rotación y ceses. |
| Asistencias | Tasa de asistencia, ausentismo, tardanzas y horas extras. |
| Contratos | Contratos por vencer y renovaciones pendientes. |
| Selección | Vacantes abiertas, tiempo de contratación y tasa de cobertura. |
| Planillas | Costos de personal, evolución y periodos cerrados, según permisos. |
| Capacitación | Cumplimiento, avance, notas y horas de actividad. |
| Desempeño | Promedios, distribución de resultados y planes de mejora. |
| Bienestar | Participación, satisfacción y ejecución presupuestaria. |
| Comunicaciones | Lectura y confirmación de comunicados. |

Filtros por empresa, sede, área y periodo según autorización. Las vistas consolidadas requerirán acceso explícito a las empresas incluidas. Las fórmulas, denominadores, fuentes y periodicidad de cada KPI deben acordarse durante el levantamiento. Los indicadores pueden incorporar tendencias históricas y comparaciones entre periodos.

## 10. Procesos adicionales por evaluar

| Proceso | Prioridad preliminar |
|---|---|
| Seguridad y salud en el trabajo (SST) | Alta; determinar área responsable. |
| Exámenes médicos ocupacionales | Alta; acceso restringido. |
| Gestión de equipos y uniformes | Evaluar integración con logística. |
| Clima y cultura organizacional | Alta. |
| Gestión disciplinaria | Alta. |
| Organigrama y perfiles de puestos | Alta. |
| Manual de organización y funciones (MOF) | Alta. |
| Competencias laborales | Media-alta. |
| Planes de carrera y sucesión | Media. |
| Practicantes | Según operación. |
| Personal externo y contratistas | Según operación. |
| Compensaciones | Según alcance de planillas. |
| Riesgos psicosociales | Según responsabilidades del área. |

Estas funcionalidades son propuestas para el levantamiento, no compromisos de implementación.

## 11. Stack del proyecto y componentes por evaluar

La base instalada del proyecto utiliza Nuxt, TypeScript, Tailwind CSS, shadcn-vue, Prisma, PostgreSQL y Socket.IO. El panel administrativo, el portal del trabajador y el portal público de empleos se organizarán dentro del proyecto de RR. HH., con sus vistas y permisos correspondientes.

| Componente | Tecnología | Estado |
|---|---|---|
| Frontend administrativo | Nuxt 4 + TypeScript + Tailwind CSS + shadcn-vue | Base instalada. |
| Backend | API de Nuxt/Nitro sobre Node.js, en `server/api` | Base instalada. |
| Base de datos | PostgreSQL | Base del proyecto. |
| ORM | Prisma | Instalado y conectado a PostgreSQL. |
| Tiempo real | Socket.IO | Base instalada; usos funcionales por definir. |
| Portal del trabajador | Nuxt 4 responsive; PWA por evaluar | Funcionalidades por implementar y validar. |
| Portal público de empleos | Nuxt 4 + SSR | Por implementar según el proceso de selección. |
| Aplicación móvil futura | React Native + Expo | Alternativa sujeta a necesidad y validación. |
| Caché | Redis | Por evaluar según necesidad. |
| Colas | BullMQ | Por evaluar para los procesos asíncronos que lo requieran. |
| Archivos | Almacenamiento privado; S3 o compatible según infraestructura | Estrategia documental por validar. |
| PDF | Puppeteer | Por evaluar según los documentos que deban generarse. |
| Documentación API | OpenAPI / Swagger | Por definir. |
| Infraestructura | Docker + Nginx | Propuesta sujeta al entorno de despliegue. |
| Repositorios | GitHub | Configuración y flujo de trabajo por definir. |
| Despliegue | CI/CD | Por configurar según infraestructura. |

La incorporación de tecnologías complementarias responderá a necesidades verificadas de RR. HH. Si se adoptan políticas de seguridad a nivel de filas (RLS) en PostgreSQL, deberá validarse su integración con Prisma y las conexiones antes de utilizarlas como parte del aislamiento entre empresas.

### Estructura conceptual del repositorio

La estructura orientará el crecimiento del proyecto Nuxt actual. Las carpetas funcionales se incorporarán conforme se implemente cada entrega. Personal y asistencia/tareo serán componentes de apoyo a los cinco módulos; los portales y las funciones compartidas permanecerán dentro del alcance de RR. HH.

```text
talento_humano/
├── app/
│   ├── layouts/
│   ├── pages/
│   │   ├── administracion/    # Empresas, usuarios, permisos y configuración
│   │   ├── rrhh/
│   │   │   ├── personal/      # Base laboral compartida
│   │   │   ├── planillas/     # Incluye asistencia y tareo como apoyo
│   │   │   ├── seleccion/
│   │   │   ├── capacitacion/
│   │   │   ├── desempeno/
│   │   │   └── bienestar/
│   │   ├── portal/            # Autoservicio del trabajador
│   │   └── empleos/           # Vacantes y postulaciones públicas
│   ├── components/
│   │   ├── ui/                # Componentes shadcn-vue
│   │   └── rrhh/
│   └── composables/
├── server/
│   ├── api/                   # Endpoints de RR. HH. y su administración
│   ├── domains/
│   │   ├── core/              # Identidad, empresas, organización y permisos
│   │   ├── employees/
│   │   ├── payroll/           # Incluye reglas de asistencia y tareo
│   │   ├── recruitment/
│   │   ├── learning/
│   │   ├── performance/
│   │   ├── wellbeing/
│   │   └── shared/            # Documentos, encuestas, avisos y auditoría de RR. HH.
│   └── utils/
├── shared/
│   ├── types/
│   └── validations/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
└── tests/
```

Los accesos a datos y las reglas de negocio residirán en el servidor. Los contratos y validaciones compartidos entre cliente y servidor se mantendrán en `shared`. Las integraciones acordadas con otros sistemas tendrán interfaces delimitadas dentro del dominio de RR. HH. correspondiente.

## 12. Seguridad y protección de información

| Componente | Medida propuesta |
|---|---|
| Autenticación | MFA para usuarios administrativos. |
| Autorización | Permisos por empresa, módulo y acción, con alcance por sede, área o equipo cuando corresponda. |
| Documentación | Archivos privados, acceso temporal y validación de cargas. |
| Auditoría | Registro de consultas y modificaciones sensibles. |
| Base de datos | Aislamiento de los datos de cada empresa y cifrado según riesgo. |
| Comunicaciones | HTTPS. |
| Respaldos | Copias automáticas y pruebas de restauración. |
| Sesiones | Revocación y control de dispositivos. |
| Datos personales | Políticas de finalidad, conservación y tratamiento. |
| Evaluaciones | Acceso restringido y confidencialidad. |
| Remuneraciones | Permisos específicos y trazabilidad. |
| Operación | Monitoreo, alertas, gestión de incidentes y actualizaciones. |

En Perú debe revisarse la Ley N.º 29733, Ley de Protección de Datos Personales, y su reglamento vigente, especialmente para datos biométricos, médicos y expedientes laborales. También deben validarse las obligaciones aplicables a planillas, firmas, conservación de documentos y derechos de los trabajadores. Este documento no constituye una validación jurídica ni tributaria.

## 13. Fases preliminares de desarrollo

| Fase | Alcance |
|---|---|
| 0. Levantamiento | Empresas atendidas, procesos actuales de RR. HH., reglas por empresa, documentación, integraciones y arquitectura. |
| 1. Base compartida de RR. HH. | Administración de empresas, estructura laboral, usuarios, accesos por empresa, configuración y auditoría. |
| 2. Selección de personal y base laboral compartida | ATS, portal de empleos, expedientes, contratos y ciclo laboral. |
| 3. Planillas | Asistencia y tareo como componentes de apoyo, gestión de periodos, integración de planillas y boletas; cálculo propio sujeto a la decisión de la sección 2.1.1. |
| 4. Portal del trabajador | Autoservicio, vacaciones, solicitudes, documentos y comunicaciones. |
| 5. Capacitación | LMS, exámenes, seguimiento y certificados. |
| 6. Evaluación de desempeño | Competencias, cuestionarios, ponderaciones y planes de mejora. |
| 7. Actividades de bienestar | Actividades, presupuestos, encuestas y reportes gerenciales. |
| 8. Validación y producción | Migración, pruebas, capacitación, seguridad y despliegue. |

Las fases incluyen la implementación de los cinco módulos de RR. HH. y de sus componentes de apoyo. El portal del trabajador podrá ampliarse junto con las entregas de cada módulo, reutilizando sus reglas y datos. Las fases representan dependencias funcionales; algunas pueden ejecutarse en paralelo. Las pruebas y la seguridad deben incorporarse durante todas las fases, no únicamente al final. No se establecen tiempos ni costos hasta conocer el alcance validado y los recursos disponibles.

## 14. Información pendiente de levantamiento

| Área | Información requerida |
|---|---|
| Organización | Empresas, razones sociales, sedes, trabajadores y organigramas. |
| Administración multiempresa | Empresas atendidas, independencia administrativa, usuarios compartidos, módulos habilitados y reglas particulares. |
| Sistemas existentes | Herramientas actuales de RR. HH. y sistemas externos con los que se requiera intercambiar información. |
| Asistencias | Equipos, protocolos, horarios, turnos y formatos de tareo. |
| Planillas | Cálculo completo o integración; regímenes, conceptos y reglas. |
| Selección | Etapas, responsables, formatos y fuentes de postulaciones. |
| Contratos | Tipos, plantillas, renovaciones y mecanismos de firma. |
| Vacaciones | Políticas, cálculos y autorizaciones. |
| Capacitaciones | Contenidos, formatos, exámenes y metodología. |
| Desempeño | Formularios, criterios, ponderaciones, anonimato y periodicidad. |
| Bienestar | Presupuestos, comprobantes, estados y aprobaciones. |
| Comunicaciones | Canales, segmentación y confirmaciones de lectura. |
| Encuestas | Tipos, población objetivo, confidencialidad y resultados. |
| Conectividad | Disponibilidad de internet y necesidad de operación offline. |
| Migración | Datos históricos, calidad, formatos y volumen. |
| Gerencia | Indicadores, reportes y niveles de acceso. |
| Infraestructura | Servidores, nube, seguridad y políticas corporativas. |
| Operación | Soporte, responsables, disponibilidad, recuperación y mantenimiento. |

Solicitar muestras anonimizadas de formatos de tareo, boletas, contratos, evaluaciones, cursos, presupuestos y reportes para contrastar el análisis con los procesos reales.

## 15. Consolidación del alcance preliminar

| Clasificación | Cantidad |
|---|---:|
| Módulos principales solicitados | 5 |
| Componentes de apoyo: asistencia y tareo; administración de personal | 2 |
| Servicios transversales propuestos | 9 |
| Portal del trabajador | 1 |
| Portal público de empleos | 1 |
| Dashboard gerencial | 1 |
| Administración multiempresa de RR. HH. | 1 |

Los cinco módulos principales son **planillas, selección de personal, capacitación, evaluación de desempeño y actividades de bienestar**. La administración de personal (HRIS), la asistencia y tareo (T&A), las funciones compartidas, los portales, el dashboard y la administración multiempresa se consideran componentes de apoyo de RR. HH. Esta clasificación mantiene el alcance organizado en los cinco módulos esperados.

## 16. Conclusión y siguiente paso

La denominación del proyecto es **Sistema de Gestión de Recursos Humanos Multiempresa**. Su alcance comprende exclusivamente RR. HH. para Palma del Río, Brighton y las empresas que se incorporen, con cinco módulos, una base laboral compartida y configuración y permisos por empresa.

Las demás áreas se desarrollarán en sistemas y proyectos independientes, con su propia lógica de negocio. Cualquier integración se acordará a partir de una necesidad concreta de RR. HH. El crecimiento de este proyecto se orientará a sus procesos laborales y a la incorporación de empresas.

El siguiente paso es realizar el levantamiento detallado por proceso, validar los requerimientos con RR. HH. y Gerencia, establecer prioridades y criterios de aceptación y definir las integraciones. Solo después corresponde cerrar el detalle funcional, diseñar los modelos de datos pendientes y estimar costos y plazos.

**Limitaciones del análisis:** el alcance exclusivo de RR. HH. multiempresa y la separación de los sistemas de las demás áreas están definidos. Los ejemplos numéricos son ilustrativos; los procesos detallados, las reglas por empresa, las funcionalidades adicionales, las tecnologías complementarias, la distribución física de los datos y las fases requieren validación. No se han inspeccionado los sistemas existentes de las empresas ni validado reglas laborales o integraciones externas.
