<div align="center">

<h1>Sistema de Gestión Hotelera (PMS) — Plantilla Configurable</h1>

Aplicación web portable y parametrizable para la administración operativa y financiera de hoteles: reservas, huéspedes, habitaciones, cobros, reportes y auditoría.

![Pruebas](https://img.shields.io/badge/tests-30%2F30%20passing-brightgreen?style=flat)
![Versión](https://img.shields.io/badge/versión-3.0.0-blue?style=flat)
![Runtime](https://img.shields.io/badge/node.js-24.22%2B%20%7C%20sqlite-339933?style=flat)
![Plataforma](https://img.shields.io/badge/windows-.exe%20portable-0078D6?style=flat)

</div>

> **Nota sobre versiones y etiquetas (Tags):** La rama `main` ([`v3.0.0`](../../tree/v3.0.0)) contiene la versión final generalizable del sistema, empaquetable como ejecutable portable para cualquier establecimiento hotelero, desarrollada para los cursos de teoría de **Gestión de Proyectos de Software** y **Calidad de Software**. Si desea revisar el código correspondiente al entregable específico del curso **Laboratorio de Calidad de Software**, seleccione la etiqueta **[`v2.1.0`](../../tree/v2.1.0)** en el selector de ramas/tags de GitHub.

Aplicación web de gestión operativa y administrativa (**Property Management System**) diseñada como una plantilla comercializable y adaptable a cualquier hotel, hostal o alojamiento sin necesidad de modificar el código fuente.

El servidor está construido sobre **Node.js (v22.13+ / v24+)** utilizando exclusivamente módulos nativos (`node:http`, `node:sqlite`, `node:crypto`, `node:sea` y `node:test`), sin dependencias externas en tiempo de ejecución. Puede ejecutarse tanto en entorno Node.js como distribuirse en un **único archivo ejecutable standalone (`SistemaHotelero.exe`)** para Windows.

## Novedades de la Versión 3.0.0

- **Asistente de Configuración Inicial (3 pasos):** En el primer arranque con base de datos vacía, guía al administrador para definir la identidad del establecimiento, moneda, tipos de habitación, canales de reserva y medios de pago.
- **Panel de Configuración y Ajustes (`configuracion.js`):** Permite editar en caliente el nombre del hotel, subtítulo, moneda (`S/`, `$`, `€`, etc.), catálogos operativos y cuentas/billeteras digitales con titular y número de cuenta visibles en solo lectura al momento de cobrar.
- **Cargos libres de personal y permisos unificados:** Registro de cargos personalizados por trabajador (ej. *Gerente*, *Recepcionista turno noche*, *Auditor*) manteniendo niveles de acceso diferenciados (`administrador` y `recepcionista`).
- **Empaquetado Portable Standalone (`build:exe`):** Compilación mediante `esbuild`, `node:sea` y `postject` hacia un único binario `dist/SistemaHotelero.exe` con activos web incrustados, apertura automática del navegador y almacenamiento local (`hotel.db` y `respaldos/`) junto al ejecutable.

## Integrantes del Equipo

- Jordy Rolando Tejada Lazo
- Michael Steve Hurtado Bejarano
- Christopher Brad Del Castillo Montoya
- José Manuel Jaita Chura

## Ejecución y Despliegue

### 1. Modo Portable (Windows `.exe`)

1. Generar el ejecutable desde la raíz del proyecto (requiere Node.js v24+):
   ```powershell
   npm run build:exe
   ```
2. Copiar **`dist/SistemaHotelero.exe`** a cualquier carpeta o equipo con Windows y hacer doble clic.
3. El servidor iniciará automáticamente en `http://localhost:3000`, abrirá el navegador predeterminado y creará `hotel.db` junto al ejecutable.

> **Reiniciar datos de prueba en modo `.exe`:** Cierre la ventana de consola del programa, elimine el archivo `hotel.db` (y la carpeta `respaldos/` si existe) ubicados junto al `.exe` y vuelva a ejecutarlo para abrir nuevamente el asistente inicial.

### 2. Modo Desarrollo / Servidor Node.js

Se requiere **Node.js 22.13.0 o superior** (probado en `v24.22.0`).

```bash
# Arrancar con asistente de configuración inicial (si hotel.db no existe)
npm start

# Arrancar precargado con datos de demostración
npm run start:demo
```

### Credenciales de demostración (`--demo`)

| Usuario | Contraseña | Nivel de permisos |
| --- | --- | --- |
| `admin` | `admin123` | `administrador` |
| `recepcion` | `recepcion123` | `recepcionista` |

### Variables de entorno

| Variable | Valor predeterminado | Descripción |
| --- | --- | --- |
| `PORT` | `3000` | Puerto del servidor HTTP. |
| `DB_FILE` | `hotel.db` | Ruta del archivo SQLite (en `.exe` se ubica junto al binario). |
| `BACKUP_DIR` | `respaldos` | Directorio de copias de seguridad automáticas. |

Ejemplo en PowerShell:

```powershell
$env:PORT = '3001'
npm start
```

## Estructura del Proyecto

```text
Sistema_Gestion_Hotelera_PMS/
├── .gitignore
├── package.json
├── README.md
├── scripts/
│   └── build-exe.js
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
│           ├── usuarios.js
│           └── configuracion.js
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
│       ├── config.service.js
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
    ├── configuracion.test.js
    ├── huespedes.test.js
    ├── huespedes-migracion.test.js
    ├── reservas.test.js
    ├── reservas-listado.test.js
    └── pagos.test.js
```

## Arquitectura del Sistema

- **Capa de Presentación (`public/`):** Interfaz SPA modular en HTML5, CSS3 y JavaScript ES Modules. Incluye panel KPI en tiempo real, mapa visual de habitaciones, gestión de huéspedes, reservas con modal de cobro rápido, historial de pagos, reportes imprimibles, administración de personal, bitácora y configuración del establecimiento.
- **Capa HTTP y Seguridad (`src/server.js`, `src/routes/`, `src/middlewares/`):** Servidor HTTP nativo con autenticación por token Bearer en memoria, cifrado de contraseñas mediante `scrypt` con *salt* aleatorio y lectura transparente de recursos embebidos cuando se ejecuta como Single Executable Application (`node:sea`).
- **Capa de Negocio (`src/services/`):** Servicios desacoplados con validación de reglas de dominio, prevención de solapamientos mediante transacciones atómicas (`BEGIN IMMEDIATE`), cálculo dinámico de tarifas/saldos y trazabilidad en bitácora.
- **Capa de Persistencia (`src/db/`):** Base de datos SQLite (`hotel.db`) con claves foráneas activas, migraciones automáticas de esquema y respaldos consistentes diarios a las `00:00` mediante `VACUUM INTO`.

## Pruebas Automatizadas y Calidad

Ejecutar la suite completa de 30 pruebas de integración y seguridad:

```bash
npm test
```

Las pruebas emplean `node:test` con bases de datos SQLite en memoria y cubren autenticación, control de roles, configuración inicial y catálogos dinámicos, migración de datos históricos, concurrencia en reservas, registro/anulación de pagos y restricciones de mantenimiento.

### Atributos de Calidad (ISO/IEC 25010)

- **Portabilidad:** Parametrización completa en tiempo de ejecución y distribución en un único binario Windows sin dependencias externas.
- **Fiabilidad:** Transacciones `BEGIN IMMEDIATE` contra cruces de reservas y copias de seguridad automáticas (`npm start -- --respaldo` para respaldo manual inmediato).
- **Seguridad:** Contraseñas con `scrypt`, control de acceso por rol y auditoría inmutable de acciones en `bitacora`.
- **Capacidad de interacción (Usabilidad):** Navegación accesible por teclado, anuncios ARIA (`role="status"` / `role="alert"`), prevención de doble envío y validación de formatos documentales.
