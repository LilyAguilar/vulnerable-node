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
Fragmento de código
```
graph TD
    subgraph "Identity & Access Context"
        AuthService[Auth Service]
        SessionManager[Session Manager]
    end

    subgraph "Catalog & Commerce Context"
        ProductCatalog[Product Catalog]
        Inventory[Inventory Management]
        OrderService[Order/Purchase Service]
    end

    subgraph "Observability Context"
        TrafficLogger[Traffic Logger]
        SystemAudit[System Audit Log]
    end

    AuthService -->|Validates| ProductCatalog
    OrderService -->|Persists| Inventory
    ProductCatalog -->|Triggers| TrafficLogger
    AuthService -->|Audit Events| SystemAudit
```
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
