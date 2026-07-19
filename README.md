# Pesso - App de Ahorro Personal

Pesso es una aplicación web progresiva (PWA) de finanzas personales diseñada bajo un estilo minimalista e intuitivo inspirado en interfaces premium tipo Cash App. Permite gestionar tus ahorros, establecer metas y mantener un control total de tus transacciones de forma segura y local.

---

## 🚀 Características Principales

### 1. Gestión de Saldos y Cuentas de Ahorro (Sobres)
* **Balance Total**: Visualización del balance general unificado en tiempo real.
* **Sobres / Cuentas de Ahorro**: Creación de apartados independientes para organizar tus fondos según diferentes propósitos.
* **Operaciones de Depósito y Retiro**: Flujo sencillo para añadir o retirar dinero de tus cuentas de ahorro.

### 2. Metas de Ahorro (Saving Goals)
* **Seguimiento Visual**: Barra de progreso detallada que muestra el porcentaje completado de cada meta.
* **Transferencias Directas**: Opción de transferir montos entre diferentes metas de forma directa.
* **Alertas de Vencimiento**: Distinción visual para metas al día, urgentes o vencidas.
* **Iconos Personalizados**: Posibilidad de asignar un emoji descriptivo a cada meta.

### 3. Historial de Actividad (History & Activity)
* **Registro Detallado**: Bitácora cronológica de todas las transacciones realizadas (ingresos, retiros y transferencias).
* **Filtros Avanzados**: Búsqueda interactiva y pestañas para filtrar transacciones por tipo (todo, agregados, retirados).
* **Recordatorios Dinámicos**: Notificaciones sobre la inactividad o la proximidad de los plazos de tus metas.

### 4. Seguridad de Acceso (PIN de Acceso)
* **Pantalla de Bloqueo**: PIN pad estilo iOS de 4 dígitos para proteger la privacidad de la información financiera local.
* **Cambio de PIN Seguro**: Panel para modificar el PIN actual requiriendo confirmación previa.

### 5. Respaldo de Datos (Backup Import/Export)
* **Exportar en JSON**: Descarga una copia de seguridad en formato JSON que contiene el perfil, cuentas, metas y transacciones.
* **Importar JSON**: Restaura tus datos en cualquier momento o transfiérelos a otro dispositivo.

### 6. Configuración de Apariencia
* **Temas**: Soporte para Modo Claro, Modo Oscuro y Sincronización Automática con el Sistema.
* **Preferencias**: Habilitar o deshabilitar notificaciones y recordatorios.

---

## 📈 Historial de Versiones (Version Control)

### **v1.3.0** *(Versión Actual - Cambios de Hoy)*
* **Corrección de Diseño en Encabezados**:
  * Se corrigió la alineación del subtítulo en las páginas de **Goals** y **Activity**. Ahora los subtítulos se apilan verticalmente de forma correcta y centrada bajo el título principal.
* **Actualización del Icono de Transferencia**:
  * Se reemplazó el icono de signo de dólar (`logo-usd`) en el menú inferior por flechas horizontales (`swap-horizontal-outline`), representando mucho mejor la acción de transferir.
  * Se aplicó de forma exclusiva el color corporativo **azul Pesso** (`#1C5CCF`) a este icono en el menú de navegación en todas las páginas.
* **Simplificación del Perfil (Eliminación de Ocupación)**:
  * Se removió el campo de "Occupation" (Ocupación) del formulario "Personal Info".
  * Se eliminó el texto secundario de ocupación en la lista de ajustes y bajo el nombre del usuario en el perfil general.
  * Se depuró la inicialización y el guardado de datos en JavaScript (manteniendo compatibilidad en importaciones/exportaciones JSON).
* **Efecto Rebote Nativo (Bounce Effect)**:
  * Se restauró el efecto de rebote de desplazamiento nativo configurando `overscroll-behavior-y: auto` en las hojas de estilo del cuerpo y de la pantalla de inicio de sesión.
  * Se implementaron animaciones de rebote físico (spring transition) al presionar botones principales, tarjetas y avatares mediante funciones de curva `cubic-bezier(0.34, 1.56, 0.64, 1)`.
* **Actualización del Service Worker**:
  * Se incrementó el nombre del caché del Service Worker a la versión `v1.3.0` (`pesso-v1.3.0`) para forzar la actualización de recursos locales en los dispositivos.

### **v1.2.22**
* Corrección en el diseño del PIN pad y ajustes menores en la sección de notificaciones del perfil.

### **v1.2.0**
* Implementación de la exportación e importación de archivos de respaldo JSON en IndexedDB.
* Integración del sistema de cambio de PIN en hojas modales.

### **v1.1.0**
* Integración de IndexedDB para la persistencia local de metas y transacciones en el navegador.

### **v1.0.0**
* Lanzamiento inicial de la interfaz Pesso, maquetación de sobres de ahorro y navegación por pestañas.
