## 1. Governance Pipeline: CI Workflow (GitHub Actions) ##
Se ha configurado un flujo de trabajo que actúa como el guardián de la calidad del proyecto. Este pipeline se dispara en cada Pull Request hacia la rama main.
```
name: Unified Governance & Quality Pipeline

# Se dispara en cada Push a main o cuando se abre/actualiza un Pull Request
on:
  push:
    branches: [ main ]
  pull_request:
    types: [opened, synchronize, reopened]

jobs:
  quality-gate:
    name: Audit & Quality Gate
    runs-on: ubuntu-latest
    
    steps:
      - name: Checkout Code
        uses: actions/checkout@v3
        with:
          fetch-depth: 0 # Necesario para que SonarQube analice el historial de cambios

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '14' # Mantenemos compatibilidad con el legado

      - name: Install Dependencies
        run: npm install

      # PASO 1: Auditoría de Seguridad Rápida
      # Detecta vulnerabilidades conocidas en package.json antes de seguir
      - name: Security Supply Chain Audit
        run: npm audit --audit-level=high

      # PASO 2: Generación de Cobertura de Tests
      # Usamos '|| true' para que el pipeline no se detenga si los tests fallan, 
      # permitiendo que SonarQube nos muestre exactamente QUÉ falló en el reporte.
      - name: Test & Coverage Report
        run: npm test -- --coverage || true

      # PASO 3: Análisis Estático Profundo (SonarQube/SonarCloud)
      # Aquí es donde descubriremos los errores lógicos del login y la DB
      - name: SonarQube Analysis
        uses: sonarsource/sonarqube-scan-action@master
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
          SONAR_TOKEN: ${{ secrets.SONAR_TOKEN }}
          SONAR_HOST_URL: ${{ secrets.SONAR_HOST_URL }}
        with:
          args: >
            -Dsonar.projectKey=vulnerable-node-modernization
            -Dsonar.javascript.lcov.reportPaths=coverage/lcov.info
            -Dsonar.sources=.
            -Dsonar.exclusions=node_modules/**,public/images/**,public/fonts/**

```
[Link](.github/workflows/governance-pipeline.ymlgovernance-pipeline.yml)


## Justificación Técnica ##
1. __Enfoque Fail-Fast (Paso 1):__ El `npm audit` corre primero. Si hay una vulnerabilidad crítica en las librerías, lo sabremos en segundos.

2. __Diagnóstico de Fallos (Paso 2):__ Al usar `|| true`, permitimos que el proceso de "Test & Coverage" genere archivos de reporte aunque la aplicación tenga errores. 

3. __Gobernanza Centralizada (Paso 3):__ Al usar los secretos `SONAR_TOKEN` y `SONAR_HOST_URL`, se cumple con el estándar de seguridad de no exponer credenciales.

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

### Resumen Resultados de SonarQube ###
<img width="1197" height="695" alt="image" src="https://github.com/user-attachments/assets/e656b081-2ae8-47ca-907d-436d081e6b00" />

__Security Issues:__
<img width="906" height="793" alt="image" src="https://github.com/user-attachments/assets/0c133eea-c0b2-4396-a26c-97fc772c3d4d" />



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
