# Hotel Luxor PMS — Sistema de Gestión Hotelera

Sistema web para la gestión operativa y administrativa del **Hotel Luxor**. La versión **2.1.0** organiza la aplicación en capas de presentación, servicios y persistencia, con módulos separados por responsabilidad e interfaz administrativa modernizada.

El servidor utiliza HTTP nativo de **Node.js**, la base de datos usa **SQLite** mediante `node:sqlite` y la interfaz está construida con **HTML, CSS y JavaScript modular**. El proyecto utiliza módulos ES y funciona con la biblioteca estándar de Node.js, sin dependencias externas de npm.

## Novedades de la Versión 2.1.0

- **Rediseño integral de interfaz (`public/`):** Estructura uniforme con tarjetas KPI en tiempo real, mapa visual (rack) del estado de habitaciones, grillas alineadas de formularios, píldoras de estado y barra lateral con iconografía vectorial.
- **Módulo dedicado de Pagos (`pagos.js`):** Vista independiente para consultar, filtrar y auditar abonos, manteniendo el modal de cobro rápido en dos columnas desde Reservas.
- **Control visual de disponibilidad:** Interruptor deslizante (switch) con confirmación inmediata para alternar habitaciones entre *Disponible* y *Mantenimiento*.
- **Reportes ejecutivos y auditoría:** Resumen de cuentas por cobrar, atajos rápidos de fechas, barras de participación por medio de pago, vista imprimible y filtrado instantáneo en la bitácora.

## Integrantes del Equipo

- Jordy Rolando Tejada Lazo (Analista Líder / Desarrollador)
- Michael Steve Hurtado Bejarano (Evaluador de Calidad / Arquitecto Web)
- Kevin Pedro Yare Chulunquia (Responsable de Configuración / Desarrollador)
- José Manuel Jaita Chura (Analista de Riesgos y Costos / Desarrollador)

## Objetivo del Proyecto

Desarrollar un producto de software web funcional (Property Management System) para la administración integral del Hotel Luxor, optimizando los procesos operativos de reservas, control de habitaciones, registro de huéspedes, estancias, pagos y generación de reportes financieros y estadísticos.

## Ejecución Rápida

Se requiere **Node.js 22.13.0 o superior**, con soporte para SQLite integrado. Ejecutar los comandos desde la raíz del repositorio:

```bash
node --version
npm start
```

Abrir `http://localhost:3000` en el navegador. El servidor crea el esquema de `luxor.db` y carga los usuarios de demostración y seis habitaciones cuando la tabla de usuarios está vacía. No se necesita instalar paquetes de npm ni un servidor de base de datos independiente.

### Acceso de demostración

| Usuario | Contraseña | Rol |
| --- | --- | --- |
| `admin` | `admin123` | `administrador` |
| `recepcion` | `recepcion123` | `recepcionista` |

Estas credenciales se utilizan para demostración y pruebas. Deben sustituirse antes de utilizar el sistema con datos reales.

### Configuración

| Variable de entorno | Valor predeterminado | Uso |
| --- | --- | --- |
| `PORT` | `3000` | Puerto del servidor HTTP. |
| `DB_FILE` | `luxor.db` | Ruta del archivo de base de datos. |
| `BACKUP_DIR` | `respaldos` | Directorio de copias de seguridad. |

Las variables se leen del entorno del proceso. Por ejemplo, en PowerShell:

```powershell
$env:PORT = '3001'
npm start
```

## Estructura del Proyecto

```text
Sistema_Gestion_Hotelera_Luxor_2026/
├── .gitignore
├── package.json
├── README.md
├── public/
│   ├── index.html
│   ├── css/
│   │   └── styles.css
│   └── js/
│       ├── app.js
│       ├── api.js
│       └── views/
│           ├── tablero.js
│           ├── huespedes.js
│           ├── habitaciones.js
│           ├── reservas.js
│           ├── pagos.js
│           ├── reportes.js
│           └── usuarios.js
├── src/
│   ├── server.js
│   ├── db.js
│   ├── services.js
│   ├── errors.js
│   ├── db/
│   │   ├── connection.js
│   │   ├── schema.js
│   │   ├── seed.js
│   │   └── backup.js
│   ├── middlewares/
│   │   └── auth.js
│   ├── routes/
│   │   └── api.routes.js
│   └── services/
│       ├── helpers.js
│       ├── auth.service.js
│       ├── huespedes.service.js
│       ├── habitaciones.service.js
│       ├── reservas.service.js
│       ├── estancias.service.js
│       ├── pagos.service.js
│       ├── reportes.service.js
│       └── usuarios.service.js
└── test/
    ├── helpers.js
    ├── auth.test.js
    ├── roles.test.js
    ├── huespedes.test.js
    ├── huespedes-migracion.test.js
    ├── reservas.test.js
    ├── reservas-listado.test.js
    └── pagos.test.js
```

## Arquitectura y Responsabilidades

### Archivos de la raíz

- **`package.json`**: Define la versión (`2.1.0`), el uso de módulos ES y los comandos `npm start` y `npm test`.
- **`.gitignore`**: Excluye las bases de datos `*.db`, sus archivos auxiliares `*.db-wal` y `*.db-shm`, y el directorio `respaldos/`.
- **`README.md`**: Describe la estructura, la ejecución y las funcionalidades de esta versión.

### Capa de Presentación (`public/`)

- **`public/index.html`**: Contiene el acceso al sistema, la navegación lateral, el área de vistas y el modal de pagos en dos columnas.
- **`public/css/styles.css`**: Define el sistema visual completo: grillas responsivas, tarjetas KPI, interruptores de estado, píldoras de roles/estados, barra lateral con iconos SVG y estilos de impresión.
- **`public/js/app.js`**: Inicializa la aplicación, organiza la navegación entre vistas y gestiona el inicio y cierre de sesión.
- **`public/js/api.js`**: Centraliza las peticiones HTTP mediante `fetch`, el token de sesión y las utilidades de interfaz.
- **`public/js/views/`**: Separa las siete vistas del sistema (`tablero.js`, `huespedes.js`, `habitaciones.js`, `reservas.js`, `pagos.js`, `reportes.js` y `usuarios.js`). La vista de reservas integra además los cobros rápidos, el check-in y el check-out.

### Capa HTTP y Control de Acceso (`src/`)

- **`src/server.js`**: Crea el servidor con `node:http`, sirve los recursos de `public/`, delega las solicitudes `/api/` y coordina el arranque y los respaldos.
- **`src/routes/api.routes.js`**: Define las rutas de la API, procesa JSON, recibe parámetros y delega las operaciones a los servicios.
- **`src/middlewares/auth.js`**: Valida el token de sesión y aplica los permisos de los roles `administrador` y `recepcionista`.
- **`src/errors.js`**: Define los errores de aplicación y sus estados HTTP.

La API responde en JSON. Tras iniciar sesión en `POST /api/login`, las solicitudes autenticadas envían el encabezado `Authorization: Bearer <token>`. Las sesiones se mantienen en memoria y se pierden al reiniciar el servidor.

### Capa de Aplicación y Negocio (`src/services/`)

**`src/services.js`** construye los servicios y sus dependencias compartidas:

- **`auth.service.js`**: Autenticación, creación de tokens, consulta de sesiones y cierre de sesión.
- **`huespedes.service.js`**: Registro, búsqueda por tipo y número de documento, actualización de datos e historial de reservas.
- **`habitaciones.service.js`**: Consulta, creación, edición, disponibilidad y control de mantenimiento.
- **`reservas.service.js`**: Creación, consulta, edición, confirmación y cancelación de reservas, cálculo de importes y validación de solapamientos.
- **`estancias.service.js`**: Check-in y check-out, con registro de las horas reales y actualización del estado de la habitación.
- **`pagos.service.js`**: Registro, consulta y eliminación controlada de pagos, con validación de medios y saldo.
- **`reportes.service.js`**: Cuentas con saldo pendiente, ingresos por medio de pago y estadísticas de ocupación.
- **`usuarios.service.js`**: Consulta y gestión de usuarios, cambios de rol y consulta de bitácora.
- **`helpers.js`**: Utilidades de validación, fechas, consultas, cálculo de saldos y registro en bitácora.

### Capa de Persistencia (`src/db/`)

**`src/db.js`** expone la apertura de la base de datos y las funciones compartidas de persistencia:

- **`connection.js`**: Conexión SQLite, activación de claves foráneas, transacciones y hash de contraseñas.
- **`schema.js`**: Creación de las siete tablas (`usuarios`, `huespedes`, `habitaciones`, `reservas`, `checkins`, `pagos` y `bitacora`) y sus índices.
- **`seed.js`**: Carga de usuarios y habitaciones de demostración.
- **`backup.js`**: Copias consistentes mediante `VACUUM INTO` y programación del respaldo diario.

## Roles y Reglas de Operación

| Rol | Permisos |
| --- | --- |
| `administrador` | Consulta información operativa, reportes, estadísticas y bitácora; crea y elimina usuarios y modifica sus roles. |
| `recepcionista` | Gestiona huéspedes, habitaciones, reservas, estancias y pagos; consulta reportes, usuarios y bitácora. |

Reglas principales de la versión actual:

- El registro exige tipo y número de documento. El DNI usa ocho dígitos. El pasaporte y el carné de extranjería admiten letras y números, con guiones entre grupos. La clave es única por tipo y número y se muestra en solo lectura al editar.
- Al abrir una base anterior se conservan los huéspedes, sus documentos y sus reservas. Los huéspedes que carecen de tipo aparecen como **Sin tipo registrado** y bloquean un alta con el mismo número.
- En **Huéspedes**, la consulta requiere un nombre, apellido, documento o tipo documental. Ordena por apellidos y permite abrir la ficha en solo lectura. Los perfiles anteriores conservan su nombre completo como criterio de orden cuando falta el apellido separado.
- En **Huéspedes → Editar**, recepción actualiza nombres, apellidos, departamento y contacto. Los nombres y apellidos admiten letras y espacios.
- El historial de huéspedes indica el total de reservas y muestra 50 por página. **Anterior** y **Siguiente** recorren el historial completo.
- Las reservas pendientes o confirmadas bloquean las fechas de la habitación para evitar solapamientos.
- Recepción puede editar reservas pendientes o confirmadas que aún no tengan check-in. Al guardar se comprueba la disponibilidad excluyendo la reserva editada y se recalculan el importe y el saldo. Si hay pagos, se conserva el huésped y el importe debe cubrir lo abonado.
- Al reservar se guarda la tarifa de la habitación. Un cambio posterior de precio aplica a las altas futuras. Al mover una reserva a otra habitación se toma su tarifa vigente. La migración inicial usa el precio de la habitación que consta en la base al actualizarla.
- La cancelación se permite antes del check-in. Una estadía iniciada se finaliza con check-out.
- Las estadías por horas usan la misma fecha de entrada y salida y se facturan como una unidad de la tarifa de la habitación.
- El check-in requiere una reserva confirmada y una habitación que esté libre de ocupación y mantenimiento.
- El check-out puede realizarse con saldo pendiente; el sistema informa el importe por cobrar.
- Los pagos admiten `efectivo`, `transferencia` y `yape`. Transferencia y Yape requieren banco, fecha y número de operación.
- Cada nuevo abono conserva el nombre de usuario de la sesión que lo registró, incluso si después se elimina esa cuenta. La bitácora incluye el identificador del pago y las vistas de pagos y reservas muestran el responsable. Los pagos de bases anteriores se conservan y aparecen como **Sin responsable registrado**.
- La vista **Pagos** combina filtros por nombre o documento del huésped, rango de fechas y medio. Ordena los resultados por fecha descendente y permite abrir el detalle en solo lectura. Usa la fecha de operación cuando está disponible y, en su defecto, el día de registro en hora de Perú.
- Recepción puede eliminar pagos de reservas pendientes o canceladas previa confirmación. La eliminación se registra en la bitácora y la vista muestra el saldo actualizado.
- La transferencia y Yape requieren una fecha de operación válida en el calendario.
- El importe de un pago debe ser positivo y no superar el saldo de la reserva.
- Un pago solo puede eliminarse si la reserva está pendiente o cancelada; la operación queda registrada en bitácora.
- Una habitación con reservas activas futuras queda bloqueada para pasar a mantenimiento.

`POST /api/huespedes` recibe el campo `tipo_documento` con uno de los valores `dni`, `pasaporte` o `carne_extranjeria`. `GET /api/huespedes` admite filtros combinables por `tipo_documento` y prefijo de `documento`.

`GET /api/reservas` combina `estado`, `criterio` (número de reserva, huésped, documento o habitación) y `desde` / `hasta` (fechas AAAA-MM-DD). El rango incluye las estadías que ocupan al menos uno de los días consultados. El día de salida solo cuenta en las estadías por horas. `GET /api/reservas/:id` devuelve el detalle y `PUT /api/reservas/:id` permite a recepción enviar únicamente los campos que quiere editar.

## Pruebas Automatizadas

```bash
npm test
```

Las pruebas de integración utilizan `node:test`, SQLite en memoria y un servidor HTTP en un puerto asignado automáticamente. Se organizan por responsabilidad:

| Archivo | Cobertura |
| --- | --- |
| `test/auth.test.js` | Credenciales inválidas, solicitudes sin token, perfil autenticado y cierre de sesión. |
| `test/roles.test.js` | Permisos de administración y recepción, y gestión de usuarios. |
| `test/huespedes.test.js` | Registro, búsqueda, edición, clave documental y permisos de recepción. |
| `test/huespedes-migracion.test.js` | Apertura de una base anterior y conservación del historial del huésped. |
| `test/reservas.test.js` | Flujo de reserva y estadía. Verifica edición, disponibilidad, recálculo con abonos, permisos y filtros combinados. |
| `test/reservas-listado.test.js` | Importes y orden del listado, y una sola consulta para listar con o sin filtros. |
| `test/pagos.test.js` | Medios de pago, límite de saldo, eliminación de pagos y restricciones de mantenimiento. |
| `test/helpers.js` | Preparación del servidor, la base de datos y las sesiones de prueba. |

## Calidad de la Interfaz (ISO/IEC 25010)

La interfaz se alinea con la característica **capacidad de interacción** del modelo de calidad de producto **ISO/IEC 25010:2023** (antes llamada usabilidad), con los principios de diálogo de **ISO 9241-110:2020** y con el nivel **AA de WCAG 2.1** (la versión 2.0 de WCAG está publicada como ISO/IEC 40500:2012).

| Subcaracterística ISO/IEC 25010 | Implementación en Luxor PMS | Principio ISO 9241-110 / criterio WCAG |
| --- | --- | --- |
| Operabilidad | El menú, los botones y el modal de pagos se manejan con teclado. El login se envía con Enter y el monto del pago se confirma con Enter. Cada vista tiene su dirección (`#reservas`), que se conserva al recargar. | Controlabilidad · WCAG 2.1.1, 2.4.3 |
| Protección contra errores de usuario | El botón de una operación queda deshabilitado mientras se procesa, lo que evita pagos o registros duplicados por doble clic. Cancelar una reserva, eliminar un pago y eliminar un usuario piden confirmación con el detalle de la acción. El login vacío se rechaza antes de enviarse. | Tolerancia a errores · WCAG 3.3.1, 3.3.4 |
| Autodescriptividad | La barra lateral muestra el usuario y el rol de la sesión. El título de la pestaña indica la vista actual y el menú marca la vista activa (`aria-current`). Los mensajes de error explican la causa y cómo continuar, incluida la sesión vencida y la falta de conexión. | Autodescriptividad · WCAG 2.4.2, 3.3.3 |
| Inclusividad | Todos los campos tienen etiqueta visible asociada, incluidos el login y el modal de pagos. Los avisos se anuncian a lectores de pantalla (`role="status"` / `role="alert"`). El modal se declara como diálogo y retiene el foco. Hay un enlace "Saltar al contenido", foco visible en todo elemento operable y contraste de texto de al menos 4,5:1. Se respeta la preferencia de reducir animaciones. | Adecuación a la individualización · WCAG 1.3.1, 1.4.3, 2.4.1, 2.4.7, 4.1.2, 4.1.3 |
| Reconocibilidad de adecuación y aprendizaje | Las siete vistas comparten una estructura (encabezado, tarjetas de formulario y listado) y usan los mismos colores de estado en reservas, habitaciones y pagos. | Conformidad con las expectativas · WCAG 3.2.3, 3.2.4 |
| Compromiso del usuario | El diseño de tarjetas con indicadores, el mapa de habitaciones y los avisos breves se adaptan a pantallas de 390 px sin desplazamiento horizontal. | Compromiso del usuario · WCAG 1.4.10 |

Las demás características del modelo se cubren en otras secciones: la seguridad, con los roles y la sesión (RNF-02); la fiabilidad, con los respaldos (RNF-04); la eficiencia de desempeño (RNF-03), y la adecuación funcional, con las pruebas automatizadas.

## Respaldos

El servidor programa una copia diaria a las **00:00**, según la hora local del equipo, mientras el proceso está en ejecución. Las copias se guardan como `respaldos/luxor-AAAA-MM-DD.db`; una nueva copia del mismo día reemplaza la anterior.

Para iniciar el servidor y generar también una copia inmediata:

```bash
npm start -- --respaldo
```

## Requisitos del Proyecto

Los siguientes requisitos definen el alcance del proyecto. Las funcionalidades disponibles se describen en las secciones técnicas anteriores.

### Requisitos Funcionales (RF)

1. **RF-01 (Registro de Reserva):** Registrar una reserva con huésped, habitación, fechas, tarifa, importe y estado, verificando disponibilidad.
2. **RF-02 (Consulta de Reservas):** Consultar reservas por criterio, estado y rango de fechas, mostrando listado y detalle sin modificar datos.
3. **RF-03 (Edición de Reservas):** Editar los datos de una reserva y recalcular importe y disponibilidad, excluyendo la propia reserva de la comparación.
4. **RF-04 (Cancelación de Reservas):** Cancelar una reserva Pendiente o Confirmada, conservando su registro y liberando la disponibilidad correspondiente.
5. **RF-05 (Registro de Huéspedes):** Registrar huéspedes con identificación y datos personales, controlando formatos y duplicidad por tipo y número de documento.
6. **RF-06 (Consulta de Huéspedes):** Consultar huéspedes mediante criterio o filtros, con orden ascendente por apellidos y detalle de consulta.
7. **RF-07 (Edición de Huéspedes):** Editar datos del huésped preservando como no editables el tipo y número de documento.
8. **RF-08 (Registro de Pagos):** Registrar pagos en efectivo o transferencia, asociados al huésped y la reserva, con fecha y responsable.
9. **RF-09 (Consulta de Pagos):** Consultar pagos por huésped, fecha o modalidad, mostrando el detalle en modo de solo lectura.
10. **RF-10 (Eliminación de Pagos):** Eliminar un pago únicamente si la reserva asociada está Pendiente o Cancelada, con confirmación y recálculo del saldo.

### Requisitos No Funcionales (RNF)

1. **RNF-01 (Disponibilidad):** Atención del módulo de recepción las 24 horas del día (servicio 24 h/día).
2. **RNF-02 (Seguridad):** Autenticación y permisos por rol para proteger información personal y restringir el acceso.
3. **RNF-03 (Rendimiento):** Tiempo máximo de 2 segundos en la búsqueda del historial de huéspedes (umbral menor o igual a 2 s).
4. **RNF-04 (Respaldo):** Respaldo automático de la base de datos cada 24 horas, programado a las 00:00.
5. **RNF-05 (Concurrencia):** Soporte de registros simultáneos en temporada alta.

## Cronograma del Proyecto

Las actividades, fases e hitos del proyecto se encuentran en el [cronograma completo de Google Sheets](https://docs.google.com/spreadsheets/d/1SKPj9q5H6jslAHcK-98jFi0Ce2P9pwwAuuccE_cCHi8/edit?usp=sharing).