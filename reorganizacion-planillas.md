# Propuesta de reorganización de Planillas

**Estado pendiente de implementación.** Este documento complementa el [análisis de Palma del Río](analisis-palma-del-rio.md).

## Objetivo

Que RRHH pueda seleccionar un periodo una sola vez y seguirlo desde la revisión del tareo hasta la entrega de boletas. La configuración de jornadas y el control diario de asistencia conservan sus propios espacios.

## Navegación propuesta

```text
Planillas
├── Horarios y turnos
│   ├── Turnos
│   ├── Programación
│   └── Calendario laboral
├── Asistencia
│   ├── Marcaciones manuales e importación de Excel
│   ├── Incidencias, faltas y tardanzas
│   ├── Permisos y descansos médicos
│   └── Horas extras
└── Gestión de planillas
    └── Periodos
        ├── 1. Tareo
        ├── 2. Remuneraciones
        ├── 3. Aprobación
        └── 4. Boletas de pago
```

## Cómo se reorganizan las seis páginas actuales

| Página actual | Destino y función |
| --- | --- |
| Horarios y turnos | Conserva la programación de jornadas, descansos, feriados y días no laborables por empresa. |
| Asistencia | Conserva el registro diario y la resolución de incidencias según la jornada programada. |
| Tareo | Pasa a la primera etapa del periodo. Consolida las asistencias y señala qué impide el cierre. |
| Remuneraciones | El sueldo contractual y su historial se gestionan en Expediente laboral. Los importes y ajustes de cada periodo se revisan en la segunda etapa. |
| Periodos de pago | Se convierte en la entrada a Gestión de planillas. La revisión final y el cierre del pago pasan a la tercera etapa. |
| Boletas de pago | Pasa a la cuarta etapa, con publicación, descarga y seguimiento por trabajador. |

## Recorrido de RRHH

La lista de periodos muestra fechas, frecuencia, etapa actual, pendientes y próxima acción. Al crear o retomar un periodo se conserva la empresa, el rango de fechas y el conjunto de trabajadores correspondiente. Se reutiliza la relación actual entre tareo y pago para evitar crear dos veces el mismo periodo.

Cada etapa tiene su propia vista dentro del periodo. El encabezado mantiene visibles las fechas y el progreso. RRHH puede consultar etapas anteriores sin perder el contexto.

| Etapa | Qué revisa RRHH | Condición para avanzar |
| --- | --- | --- |
| 1. Tareo | Días trabajados, horas ordinarias y extras, faltas, tardanzas, permisos e incidencias. | El periodo y sus turnos finalizaron, hay trabajadores incluidos, se resolvieron los bloqueos y se cerró el tareo. |
| 2. Remuneraciones | Sueldo vigente según el historial contractual, resultados del tareo, ingresos, descuentos y neto por trabajador. | Todos los trabajadores tienen sus importes revisados y confirmados. |
| 3. Aprobación | Cantidad de trabajadores, totales y detalle de los ajustes del periodo. | RRHH aprueba y cierra el pago. |
| 4. Boletas de pago | Documentos pendientes de publicación, publicados y recibidos. | El seguimiento muestra qué trabajadores siguen pendientes de publicación o recepción. |

El cierre del tareo fija las jornadas y horas que se usarán para el pago. El cierre del pago fija los importes que corresponden a cada trabajador. Mientras el tareo siga abierto, el periodo permanece en la primera etapa y no aparece como pago listo para procesar.

### Ejemplo de resolución de una incidencia

Si falta una salida, el tareo debe indicar el trabajador, la fecha y el mensaje «Falta registrar la salida». La acción «Corregir salida» abre la jornada correspondiente en Asistencia. Al guardar, el sistema vuelve al mismo periodo, recalcula el tareo y actualiza las condiciones de cierre.

## Decisiones pendientes antes de implementar

- Confirmar con RRHH si el sistema calculará los importes y generará las boletas o si se importarán resultados externos. Definir cómo se obtendrán los importes semanales y quincenales.
- Revisar qué validaciones y aprobaciones requieren acciones separadas en el tareo y en el pago.
- Definir cómo corregir un pago con boletas ya publicadas y cómo conservar el historial de cambios.
- Acordar si abrir el documento cuenta como recepción o si se requiere confirmación expresa del trabajador.

## Comprobaciones para la futura implementación

- Reutilizar los componentes y servicios existentes y conservar los periodos, historiales y documentos registrados.
- Verificar que una corrección de asistencia permita retomar el periodo sin volver a buscar al trabajador.
- Comprobar que un ajuste puntual del periodo conserve el sueldo contractual y su historial.
- Recorrer un periodo completo hasta que el trabajador consulte su boleta y RRHH vea el estado correspondiente.
