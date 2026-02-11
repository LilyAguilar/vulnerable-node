# Delivery 1: Discovery & Reverse Engineering - Vulnerable Node
## 1. Onboarding Log (DevEx Audit)
Este registro documenta el proceso de despliegue inicial y las fricciones encontradas al intentar estabilizar la aplicación legada.

### 1.1 Resumen del Proceso de Despliegue
**Pre-requisitos:** Git y Docker Desktop.

**Comando de inicialización:** docker-compose build && docker-compose up.

**Punto de acceso:** http://localhost:3000.

En general el proceso de levantar el proyecto fue simple, sin embargo al intentar acceder surgieron varios inconvenientes lo que imposibilitó tener un acceso completo al sistema.

### 1.2 Hallazgos y Fricciones Críticas
Durante la auditoría de experiencia de desarrollador (DevEx), se identificaron las siguientes barreras técnicas:

Inconsistencia en la Capa de Datos: Aunque el archivo init_db.js está diseñado para poblar la base de datos usando dummy.js, el proceso falla silenciosamente. Las tablas no se crean de forma consistente, lo que bloquea el flujo principal de autenticación.

Arquitectura de Inicialización Frágil: La aplicación intenta gestionar el esquema de la base de datos mediante capturas de errores (.catch) en el código de aplicación en lugar de utilizar herramientas de migración formales. Esto genera estados de "carga infinita" donde el servidor está activo pero es funcionalmente inútil.

Dependencias Obsoletas: El uso de versiones extremadamente antiguas (ej. Express 4.13.1, Log4js 0.6.36) introduce una superficie de ataque masiva y dificulta la compatibilidad con entornos de desarrollo modernos.

Secretos Hardcodeados: Se observan cadenas de conexión y secretos de sesión expuestos directamente en el código fuente (config.js y app.js), violando las prácticas de seguridad cloud-native.

### 1.3 Conclusiones de Ingeniería
La barrera de entrada es alta debido a la fragilidad de la infraestructura. La falta de un mecanismo de healthcheck robusto entre el contenedor de Node.js y la base de datos PostgreSQL impide un inicio del sistema.

## 2. AI-Driven Discovery: Context Map
Mediante el análisis estático del código y el uso de modelos de lenguaje, hemos aplicado Domain-Driven Design (DDD) para identificar los contextos delimitados (Bounded Contexts) de la aplicación.

### 2.1 Mapa de Contextos (MermaidJS)

<img width="888" height="392" alt="image" src="https://github.com/user-attachments/assets/5c60410f-a28f-4e65-8dda-2466a5fad714" />


### 2.2 Definición de Contextos
**Identity & Access Context:**

Responsabilidad: Controla la identidad y seguridad. Gestiona el ciclo de vida de la sesión y la validación de credenciales.

Componentes: routes/login.js, routes/login_check.js, model/auth.js.

**Catalog & Commerce Context:**

Responsabilidad: El núcleo del negocio. Gestiona la visualización de productos, búsquedas y el proceso transaccional de compra.

Componentes: routes/products.js, model/products.js, vistas EJS.

**Observability Context:**

Responsabilidad: Registro transversal de eventos. Utiliza morgan y log4js para capturar la actividad del tráfico y errores críticos del sistema para auditoría forense.

### 3. Backlog Recovery: Historias de Usuario ###
---

## 3. Backlog Recovery: Historias de Usuario

A partir del análisis estático del código fuente, revisión de rutas, modelos, vistas EJS y configuración de base de datos, se identificaron las siguientes capacidades funcionales actualmente soportadas por el sistema.

Las siguientes historias representan **comportamiento existente**, no funcionalidades nuevas.

---

### Contexto: Identity & Access (Autenticación)

### HU-01 – Iniciar sesión
**Como** usuario registrado  
**Quiero** autenticarme con usuario y contraseña  
**Para** acceder a las funcionalidades protegidas del sistema  

**Criterios de aceptación**
- POST `/login/auth`
- Validación contra tabla `users`
- Se crea sesión activa
- Redirección a la página principal
- Mensaje de error si las credenciales son inválidas

---

### HU-02 – Cerrar sesión
**Como** usuario autenticado  
**Quiero** cerrar sesión  
**Para** proteger mi información y finalizar mi acceso  

**Criterios de aceptación**
- GET `/logout`
- La sesión se destruye
- Redirección a login

---

### HU-03 – Proteger rutas privadas
**Como** sistema  
**Quiero** validar que el usuario tenga sesión activa  
**Para** evitar accesos no autorizados  

**Criterios de aceptación**
- Middleware verifica `session.logged`
- Si no está autenticado → redirige a login

---

##  Contexto: Catálogo & Comercio

### HU-04 – Visualizar catálogo de productos
**Como** usuario  
**Quiero** ver la lista de productos disponibles  
**Para** explorar las opciones de compra  

---

### HU-05 – Ver detalle de producto
**Como** usuario  
**Quiero** consultar información detallada de un producto  
**Para** tomar decisiones de compra  

---

### HU-06 – Buscar productos
**Como** usuario  
**Quiero** buscar productos por nombre o palabra clave  
**Para** encontrarlos rápidamente  

---

### HU-07 – Comprar producto
**Como** usuario autenticado  
**Quiero** registrar la compra de un producto  
**Para** adquirirlo dentro del sistema  

**Criterios de aceptación**
- Se inserta registro en órdenes/ventas
- Se persiste en base de datos
- Se confirma operación al usuario

---

### HU-08 – Ver historial de compras
**Como** usuario  
**Quiero** visualizar mis compras anteriores  
**Para** llevar control de mis transacciones  

---

##  Contexto: Persistencia y Datos

### HU-09 – Inicializar base de datos
**Como** sistema  
**Quiero** crear y poblar tablas automáticamente  
**Para** permitir el funcionamiento inicial del sistema  

---

### HU-10 – Persistir información
**Como** sistema  
**Quiero** almacenar usuarios, productos y compras  
**Para** mantener la integridad del negocio  

---

##  Contexto: Observabilidad

### HU-11 – Registrar actividad del sistema
**Como** administrador  
**Quiero** registrar eventos y tráfico HTTP  
**Para** poder auditar errores y comportamientos sospechosos  

**Criterios de aceptación**
- Uso de morgan/log4js
- Registro de requests
- Registro de errores

---

## Hallazgos Técnicos (Deuda Técnica Detectada)

Durante la ingeniería inversa se detectaron riesgos que pueden convertirse en backlog futuro:

- Contraseñas almacenadas en texto plano
- Posible SQL Injection (queries directas)
- Sin paginación en listados
- Validaciones de entrada débiles
- Inicialización manual de BD sin migraciones
- Manejo de errores frágil
- Dependencia fuerte a sesiones en memoria

Estas observaciones sugieren oportunidades de mejora para siguientes iteraciones.
