## 1. Governance Pipeline: CI Workflow (GitHub Actions) ##
Se ha configurado un flujo de trabajo que actúa como el guardián de la calidad del proyecto. Este pipeline se dispara en cada Pull Request hacia la rama main.
[Link](.github/workflows/governance-pipeline.ymlgovernance-pipeline.yml)

## 2. Dashboard de Métricas DORA y Quality Gates ##
Para medir la salud de la entrega de software, hemos establecido los siguientes umbrales y herramientas:

### A. Métricas DORA ###
| Métrica |	Objetivo (Siguiente Trimestre)	| Estado Actual |
|------------|------------|------------|
|Deployment Frequency	| 1 vez por semana	| Mensual
|Lead Time for Changes	| < 48 horas	| 14 días (Bloqueado por QA manual)
|Change Failure Rate	| < 15%	| > 40% (Fallas críticas en DB)
|Time to Restore Service	| < 4 horas	| Desconocido (Sin resolver)

### B. Quality Gates ###
Hemos definido los siguientes Quality Gates estrictos para el proyecto:

1. __Vulnerabilidades:__ 0 tolerancia (Bloqueo total si se detectan inyecciones SQL).

2. __Code Smells:__ Mantener calificación "A" en código nuevo.

3. __Duplicación de Código:__ No exceder el 5%.

4. __Complejidad Ciclomática:__ Máximo 15 por función.

## 3. Tech Debt Audit ##
Mediante el análisis de churn (frecuencia de cambios) y complejidad, se han identificado los archivos que representan el mayor riesgo:
| Archivo | Riesgo | Complejidad | Hallazgo |
|------------|------------|------------|------------|
| app.js | Alto | Media | Monolito de configuración; mezcla lógica de sesión, rutas y base de datos. |
| routes/products.js | Crítico | Alta | Contiene lógica de negocio, acceso a datos y validación regex vulnerable. |
| model/init_db.js | Alto | Media | Responsable del fallo de Onboarding. Lógica de reintento de DB frágil. |

## 4. Refactoring Plan: Strangler Fig Pattern ##
Para modernizar sin detener la operación, se aplicará el patrón Strangler Fig:

### Fase 1: Intercepción (Inmediata) ###
Introducir una fachada (API Gateway o Proxy) que intercepte las llamadas a /products. Las peticiones seguirán yendo al monolito, pero ahora se tentrá un punto de control.

### Fase 2: Estrangulamiento de "Catalog & Commerce" (Prioridad 1) ###
1.    __Nuevo Servicio:__ Crear un microservicio en Node.js solo para la búsqueda de productos.

2.   __Migración:__ Mover la lógica de routes/products.js (búsqueda) al nuevo servicio con validación de esquemas (Zod/Joi).

3. __Desvío:__ El Proxy redirige /products/search al nuevo servicio, mientras que /products/buy sigue en el legado.

### Fase 3: Estrangulamiento de "Identity & Access" (Prioridad 2) ###
Sustituir la lógica de login.js por un proveedor de identidad estándar (Keycloak o Auth0). Una vez que la sesión se gestione externamente, podemos eliminar el código de autenticación vulnerable del monolito.

### Fase 4: Eliminación (Final) ###
Cuando todas las rutas hayan sido migradas a los nuevos servicios, se apaga el contenedor de la aplicación legada, dejando solo los nuevos servicios modernos y seguros.
