# 💚 Pesso 2.1.0 - Personal Finance & Savings App

**Pesso** es una Aplicación Web Progresiva (PWA) de finanzas personales diseñada con arquitectura **Single Page Application (SPA)** nativa. Permite a los usuarios organizar sus ahorros en sobres de efectivo (*cash envelopes*), definir metas con gráficos dinámicos, transferir fondos con una experiencia fluida estilo Cash App y llevar un registro detallado de transacciones, todo bajo una interfaz minimalista, elegante y libre de recargas inspirada en la estética de iOS.

---

## 🌟 Características Principales

### 1. ⚡ Arquitectura SPA y Navegación Nativa (`index.html`)
- **Navegación Fluida sin Parpadeos**: La barra inferior flotante (`.appBottomMenu`) permanece montada permanentemente en pantalla sin desmontarse ni parpadear entre vistas.
- **Transición Instantánea (0 ms)**: Cambio inmediato entre pestañas (**Money**, **Goals**, **Transfer**, **Activity**) con micro-animaciones suaves de opacidad.
- **Sincronización de Historial**: Compatibilidad total con el botón Atrás/Adelante del navegador y accesibilidad mediante hash routing (`#goals`, `#transfer`, `#activity`).
- **Controladores Modulares**: Separación limpia de la lógica en controladores específicos (`app.js`, `goals.js`, `transfer.js`, `alerts.js`).

### 2. 💵 Dashboard Principal "Money"
- **Cálculo de Balance Total Unificado**: Refleja en tiempo real el saldo consolidado (**Wallet + Sobres de Ahorro + Fondos en Metas**).
- **Modo Privacidad**: Oculta o revela el balance con un solo toque (`$••••`).
- **Operaciones Rápidas**:
  - **Add Money**: Depositar saldo en Wallet o directamente en metas.
  - **Withdraw**: Retirar efectivo de la billetera.
  - **Transfer**: Transferencia ágil entre sobres y metas.
- **Sobres de Ahorro (Cash Envelopes)**: Tarjetas interactivas con íconos vectoriales y emojis para categorizar el dinero ahorrado.

### 3. 🎯 Gestor de Metas "Goals"
- **Gráfico de Donas Dinámico (SVG Donut Chart)**: Visualización vectorial del porcentaje global ahorrado respecto al total de las metas activas.
- **Creación y Personalización de Metas**: Nombre, monto objetivo, fecha límite y selector interactivo de emojis.
- **Cálculo de Días Restantes e Insignias**:
  - Indicadores visuales para metas vencidas (*Overdue*), metas por vencer hoy (*Due today*) o metas completadas (con insignia de trofeo 🎉).
- **Auto-Limpieza de Metas Completadas**: Eliminación automática en IndexedDB de metas finalizadas con más de 7 días de antigüedad.
- **Action Sheets estilo iOS**: Menús inferiores deslizables para consultar detalles, abonar fondos o realizar transferencias directas entre metas.

### 4. 💸 Pantalla de Transferencia Estilo Cash App
- **Navegación Directa e Integrada**: Acceso instantáneo desde el botón **$** de la barra de navegación flotante.
- **Teclado Numérico 3x4 y Tipografía Fina**: Teclado táctil (`1`-`9`, `.`, `0`, `<`) con tipografía refinada `400` y formateo dinámico con números tabulares (`tabular-nums`).
- **Selección de Cuentas (Desde / Hacia)**: Botones *Pill* desplegables para elegir cualquier sobre o meta registrada como origen o destino.
- **Ejecución Inmediata**: Transferencia directa reflejada en IndexedDB (`PessoDB` v5) con registro automático en el historial de actividad.

### 5. 🔔 Historial y Alertas Inteligentes "Activity"
- **Historial Completo de Movimientos**: Registro de depósitos, retiros, transferencias y creación/eliminación de sobres y metas.
- **Buscador Reactivo**: Filtrado instantáneo de transacciones por palabra clave.
- **Pestañas de Filtrado**: Categorización rápida por *All* (Todo), *Added* (Ingresos), *Withdrawn* (Retiros) y *Transfers* (Transferencias).
- **Recordatorios Automáticos**:
  - Alerta de saldo bajo en sobres (<20% o <$50).
  - Notificación de meta alcanzada al 100%.
  - Recordatorio de fecha límite próxima (≤7 días).
  - Sugerencia de revisión semanal si han transcurrido más de 7 días sin actividad.

### 6. ⚙️ Perfil y Configuraciones Avanzadas (`profile.html`)
- **Selector de 4 Colores para Avatar**: Personalización en *Settings* con 4 tonos vibrantes: Teal (`#00D6C2`), Cash App Green (`#00D632`), iOS Blue (`#007AFF`) y Purple (`#AF52DE`), sincronizado en tiempo real en todas las cabeceras.
- **Alineación Simétrica de Cabeceras**: Botón de avatar estandarizado (`44px x 44px`) con alineación simétrica en `calc(16px + env(safe-area-inset-top))`.
- **Modo Oscuro / Claro**: Selección entre tema Light, Dark o sincronizado automáticamente con el sistema operativo.
- **Cambio de PIN**: Flujo guiado de verificación del PIN actual y confirmación del nuevo PIN de 4 dígitos.
- **Respaldo y Restauración (Backup / Restore JSON)**: Exportación e importación de la base de datos completa IndexedDB en un archivo `.json`.

### 7. 🔒 Seguridad y Control de Acceso (`login.html`)
- **Acceso por PIN**: Protección mediante PIN personal de 4 dígitos con teclado numérico nativo estilo iOS.
- **Feedback Visual y Animaciones**: Animación de sacudida (*shake*) ante PIN incorrecto.
- **Cierre Automático por Inactividad**: Bloqueo tras 5 minutos de inactividad global para proteger los datos financieros.
- **Soporte Biométrico Simulado**: Opción visual para ingreso rápido vía Face ID.

### 8. 📱 PWA & Funcionamiento Offline (`sw.js` & `manifest.json`)
- **Instalable**: Compatible con iOS Safari ("Agregar a pantalla de inicio") y Android Chrome.
- **Soporte Offline**: Service Worker con pre-caché optimizada para iniciar la app al instante sin conexión a internet.

---

## 🛠️ Arquitectura Tecnológica

| Componente | Tecnología |
| :--- | :--- |
| **Arquitectura** | Single Page Application (SPA) Nativa |
| **Estructura** | HTML5 Semántico (`index.html`, `transfer.html`, `login.html`, `profile.html`) |
| **Estilos (CSS)** | Vanilla CSS3 con Variables HSL y Diseño iOS 27 (`style.css`) |
| **Lógica** | Vanilla JavaScript (ES6+) Modular (`app.js`, `goals.js`, `transfer.js`, `alerts.js`) |
| **Base de Datos Local** | IndexedDB (`PessoDB` Versión 5) |
| **Cache & Offline** | Service Worker (`sw.js` - Cache `pesso-v1`) |
| **Iconografía** | Ionicons v5 |

---

## 📜 Control de Versiones e Historial de Cambios

### ✨ **v2.1.0** *(Versión Actual - Rediseño iOS 27, Biometría WebAuthn, Haptics y Correcciones)*
- **Estética iOS 27 (Píldoras y Modales Compactos)**:
  - Filtros de *Activity* (`All`, `Added`, `Withdrawn`, `Transfers`) convertidos a píldoras horizontales de color sólido sin sombras.
  - Campos, selects y botones redondeados en todos los modales de *Home*, *Goals* y *Settings*, incluyendo el buscador de *Activity*, botones de *Account Details* y la tarjeta `FROM / TO` y selector de cuentas de *Transfer*.
  - Iconos circulares en *New Account*, *New Goal* y *Choose Avatar*; títulos centrados en modales; botón `X` alineado a la derecha en *New Goal* y *Goal Details*; altura optimizada en tarjetas de *My Goals* y modales de *Settings* (*Change PIN*, *Privacy & Security*, *Export Data*).
  - Tarjeta `Total Saved` renovada con degradado fintech y barra de progreso luminosa; altura uniforme en el campo `Target Date`.
  - Barra superior optimizada para iPhone 14 Pro Max (Dynamic Island) sin efecto difuminado sobre el título y avatar.
- **Home — Recent Activity**: Reemplazo de *Discover more* por *Recent activity* mostrando la última actividad reciente junto al botón *View all activity*, y botón `+ New` unificado con el estilo de *Goals*.
- **Transfer & Keypad Vibration**: Botón `Transfer` azul claro cuando no hay monto y negro (modo claro) / blanco (modo oscuro) al ingresar una cantidad; eliminación de la animación de entrada al navegar desde `Transfer`; vibración/pulso táctil en el teclado numérico configurable desde *Settings > Preferences > Keypad Vibration*.
- **Biometric Unlock & Notificaciones**: Integración de WebAuthn Platform Authenticator (Face ID / Touch ID) con respaldo en Modo Local para entornos HTTP, y soporte de permisos y notificaciones del sistema desde *Settings* y `addNotification()`.
- **Corrección de Bugs y Dark Mode**: Ajuste de contraste en botones de *Transfer* y *Settings* en modo oscuro, corrección de botones `0` y `<` en *Change PIN*, alineación de iconos en *Import Data*, mapeo completo de iconos de sobres, sanitización XSS, validación de IDs/fechas/montos en `app.js`, `goals.js`, `alerts.js` y `transfer.js`, y reseteo de caché de Service Worker a `pesso-v1`.

### 🌟 **v2.0.0** *(Arquitectura SPA Nativa, Experiencia Fluida y Optimización Integral)*
- **Arquitectura SPA Nativa**: Migración completa a Single Page Application en `index.html`. La barra de navegación inferior permanece fija sin desmontarse ni parpadear, logrando transiciones instantáneas (0 ms) entre pestañas con soporte de historial del navegador.
- **Limpieza y Consolidación de Código**:
  - Eliminación de la sección promocional *"More for you"* en la pantalla de inicio.
  - Eliminación de archivos HTML redundantes (`goals.html`, `transfer.html`, `alerts.html`) y unificación de modales en el DOM principal.
  - Modularización de la lógica en controladores dedicados: `goals.js`, `transfer.js`, `alerts.js` y `app.js`.
- **Experiencia de Transferencia Cash App**: Teclado táctil 3x4 con tipografía fina `400`, formateo de montos en tiempo real con números tabulares (`tabular-nums`), selector de cuentas origen/destino mediante action sheets desplegables y ejecución directa en balance.
- **Gestor de Metas con Gráfico Donut SVG**: Gráfico interactivo de progreso de ahorro, tarjetas con indicadores de vencimiento y auto-limpieza de metas completadas tras 7 días.
- **Historial y Alertas Inteligentes (Activity)**: Registro centralizado en IndexedDB, buscador en tiempo real, pestañas de filtrado rápido y notificaciones automáticas de saldo y metas.
- **Personalización de Avatar**: Selector de paleta de 4 colores en perfil (Teal, Green, Blue, Purple) con sincronización en vivo en las cabeceras de todas las pantallas.
- **Perfeccionamiento de Dark Mode**: Ajuste de contrastes en tarjetas, badges y botones de modales para prevenir fondos blancos no deseados.
- **Actualización PWA & Service Worker**: Caché estática actualizada a `pesso-v2.0.0` y compatibilidad offline garantizada.

### 🚀 **v1.2.0**
- **Migración a IndexedDB**: Implementación de `PessoDB` Versión 5 para almacenamiento estructurado de sobres, metas y notificaciones.
- **Cálculo de Balance Consolidado**: Totalización unificada de `Wallet + Sobres + Metas`.
- **Estandarización de Sesión**: Cierre automático por inactividad de 5 minutos en toda la aplicación.
- **Modales Action Sheet**: Incorporación de hojas inferiores desplegables estilo iOS para gestión de cuentas y metas.

### 🎨 **v1.1.0**
- **Soporte Dark Mode**: Implementación del selector de temas (Claro, Oscuro, Sistema).
- **Gestión de Seguridad**: Flujo para cambio y verificación de PIN de 4 dígitos.
- **Copia de Seguridad**: Exportación e importación de la base de datos en formato JSON.

### 💡 **v1.0.0**
- **Lanzamiento Inicial**: Creación de la aplicación de finanzas personales.
- **Gestión Básica**: Sobres de ahorro (*envelopes*) y saldo en billetera.
- **Autenticación**: Pantalla de login protegida por PIN de 4 dígitos.
- **PWA**: Configuración inicial de manifest y Service Worker para instalación móvil.

---

## 💻 Instalación y Uso Local

1. **Clonar o descargar el repositorio**:
   Coloca los archivos en tu servidor local o carpeta de preferencia.

2. **Ejecutar servidor local**:
   Puedes usar cualquier servidor web estático (Ej: Live Server en VS Code, Python HTTP server o Nginx):
   ```bash
   npx serve .
   ```

3. **Acceso inicial**:
   - Abre `http://localhost:3000` o `index.html`.
   - **PIN por defecto**: `1234`.
