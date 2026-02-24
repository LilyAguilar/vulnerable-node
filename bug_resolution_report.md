# Bug Resolution Report: Infinite Login Loading & Empty Database

This document details the root causes and resolutions for the critical bugs preventing application startup, database initialization, and user login (stuck on infinite loading).

## 1. The Environment Consistency Problem
**Symptoms:** The application attempted to connect to an unreachable IP address (`10.211.55.70`), causing immediate hanging or timeouts.
**Root Cause:** The `docker-compose.yml` file defined the `STAGE` environment variable incorrectly as `LOCAL` (which pointed to a development profile), instead of `DOCKER`.
**Resolution:** 
* Updated `docker-compose.yml` to explicitly set `STAGE=DOCKER`.
* Updated `config.js` to ensure the default fallback configuration points to `127.0.0.1` for smoother local development, while Docker correctly routes to the `postgres_db` container.

## 2. Incompatible Database Driver (The "Infinite Loading" Bug)
**Symptoms:** The login page would hang indefinitely (infinite loading spinner) when clicking "Sign in", without returning any error to the UI or standard logs.
**Root Cause:** The application was built using an ancient version of the database driver (`pg` v5.1.0, bundled with `pg-promise` v4) from circa 2016. The Dockerfile uses `node:19.4.0`. Modern Node.js versions handle native `net.Socket` and DNS resolution differently, causing this specific legacy driver version to fail silently and hang forever when attempting to negotiate a connection with the database. It never threw a timeout or promise rejection.
**Resolution:** 
* Upgraded `"pg-promise"` to `"^11.5.4"` in `package.json`.
* Explicitly added the peer dependency `"pg": "^8.11.3"` to `package.json` to ensure NPM resolves the correct, modern Postgres driver that is fully compatible with Node 19's asynchronous networking.

## 3. Database Authentication & Protocol Compatibility 
**Symptoms:** Connection verification tools inside the container reported authentication failures or dropped connections from the database container.
**Root Cause:** The `docker-compose.yml` was using `postgres:15.1-bullseye`, which defaults to modern SCRAM-SHA-256 password encryption. The older application stack expected simpler authentication protocols.
**Resolution:** 
* Downgraded the database image in `services/postgresql/Dockerfile` from version `15.1-bullseye` to `postgres:11`. This ensures maximum protocol compatibility with the application's ecosystem.
* Enforced `POSTGRES_HOST_AUTH_METHOD=trust` in `docker-compose.yml` to streamline the local containerized connection logic.

## 4. Initialization Race Condition & Flawed Logic (The "Empty Database" Bug)
**Symptoms:** Even when connections succeeded, the database remained empty (no tables or data). The Node server would crash shortly after startup complaining about missing relations (e.g., `error: relation "purchases" does not exist`).
**Root Cause:** Two critical flaws existed in the initialization sequence:
1. **Flawed Logic:** `model/init_db.js` only populated data if the `CREATE TABLE` command *failed* (via the `.catch` block), meaning fresh installations resulted in empty tables.
2. **Race Condition:** `app.js` executed `init_db()` asynchronously but did not wait for it to finish. `bin/www` immediately bound the HTTP server to port 3000 and the application attempted to query the `products` and `purchases` tables while they were still being created in the background, causing a crash.
**Resolution:**
* Completely rewrote `model/init_db.js` to use modern `async/await`. This guarantees sequential execution and uses `CREATE TABLE IF NOT EXISTS` and `ON CONFLICT DO NOTHING` for robust, restartable initialization.
* Modified `app.js` to export a Promise (`initPromise`) that resolves only when the database is fully verified and populated.
* Modified `bin/www` to await `initPromise` before executing `server.listen()`. The web server now safely waits until the database is 100% ready before accepting any traffic.

## Conclusion
The combination of an outdated driver on a modern runtime, network misconfigurations, and asynchronous race conditions created a complex failure state. By aligning dependency versions, ensuring sequential startup logic, and correctly targeting the database container, the application now boots cleanly, initializes its schema/data automatically, and processes logins instantly.
