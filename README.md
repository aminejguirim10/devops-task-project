# DevOps Task API

End-to-end DevOps project taking a lightweight **Task Management REST API** (`src/app.js`, **106 lines** — strictly under the 150-line limit) through the complete modern DevOps lifecycle: version control workflow, automated testing, container hardening, supply-chain security (SAST, secret scanning, SBOM, container gate, DAST), full observability (metrics, structured logs, distributed tracing, enterprise dashboard), and Kubernetes orchestration.

---

## Architecture

```mermaid
flowchart LR
    dev["Developer"] -->|"Issue -> Branch -> PR"| gh["GitHub"]
    gh --> ci["CI: Build & Test<br/>(<150 lines, 13 Jest tests)"]
    gh --> sast["SAST: npm audit<br/>Gitleaks + Semgrep"]
    ci & sast --> sec["Docker Build + Trivy Gate<br/>CycloneDX SBOM + OWASP ZAP"]
    sec --> k8sci["Ephemeral kind Cluster<br/>Deploy & Smoke Tests"]
    k8sci -->|"main only"| hub[("Docker Hub<br/>:latest & :sha")]
    hub --> mk["Kubernetes (Minikube)<br/>2 pods + NodePort + HPA"]
    hub --> comp["Docker Compose<br/>Local Demo Stack"]

    subgraph obs["Observability Stack"]
        api["devops-task-api<br/>:3000"] -->|"/metrics (5s pull)"| prom["Prometheus :9090"]
        prom --> graf["Grafana :3001<br/>14 panels (RED & Golden Signals)"]
        api -->|"OTLP/HTTP :4318"| jaeg["Jaeger UI :16686<br/>Distributed Traces"]
    end
```

---

## Quick Overview

| Area                          | Implementation                                                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| **Backend API**               | Node.js 20, Express, Helmet (`src/app.js`: **106 lines**)                                                                    |
| **Testing**                   | Jest + Supertest (**13/13 passing** + coverage artifact)                                                                     |
| **GitHub Workflow**           | Dedicated Issues, feature branches, Pull Requests (`Closes #N`), CI gate before merge                                        |
| **CI/CD**                     | GitHub Actions with `concurrency` cancellation and 5 staged jobs                                                             |
| **Security (SAST & Secrets)** | `npm audit`, **Gitleaks** (`.gitleaks.toml`, full history, `--redact`), **Semgrep**                                          |
| **Supply Chain & Image**      | **Trivy** report + **CycloneDX SBOM** + hard gate (`CRITICAL` fixable CVEs)                                                  |
| **Security (DAST)**           | **OWASP ZAP Baseline** against live containerized API                                                                        |
| **Containerization**          | Multi-stage `node:20-alpine`, non-root `node` user, package managers stripped at runtime, `HEALTHCHECK`                      |
| **Observability**             | Prometheus `/metrics`, structured JSON logs, **OTLP/HTTP tracing (Jaeger UI)**, **Enterprise Grafana Dashboard (v2)**        |
| **Kubernetes**                | `namespace`, `configmap`, `deployment` (probes + hardened `securityContext`), `service` NodePort `30080`, **HPA** (2–5 pods) |

---

## Project Structure

```text
.
├── .github/workflows/ci-cd.yml            # 5-job CI/CD, security, kind & Docker Hub pipeline
├── .gitleaks.toml                         # Gitleaks secret scanning allowlist config
├── docs/
│   ├── FINAL_REPORT.md                    # 1–2 page DevOps final report
│   └── PRESENTATION.md                    # ~10 min presentation outline & Q&A prep
├── k8s/
│   ├── namespace.yaml                     # devops-task namespace
│   ├── configmap.yaml                     # NODE_ENV & PORT configuration
│   ├── deployment.yaml                    # 2 replicas, probes, limits, securityContext, scrape annotations
│   ├── service.yaml                       # NodePort 30080
│   └── hpa.yaml                           # HorizontalPodAutoscaler (2–5 pods @ 70% CPU)
├── monitoring/
│   ├── prometheus.yml                     # Prometheus scrape config (5s interval)
│   └── grafana/
│       ├── dashboards/task-api-dashboard.json  # Enterprise v2 dashboard (14 panels / 4 rows)
│       └── provisioning/                  # Auto-provisioned datasource & dashboard loader
├── src/
│   ├── app.js                             # Express REST API (106 lines)
│   ├── observability.js                   # Prometheus metrics, JSON logs & trace middleware
│   ├── tracing.js                         # Lightweight zero-dep OTLP/HTTP exporter for Jaeger
│   └── server.js                          # HTTP server with graceful SIGTERM shutdown
├── tests/app.test.js                      # 13 Jest/Supertest unit tests
├── Dockerfile                             # Hardened multi-stage image (non-root, no npm/yarn)
├── .dockerignore
├── docker-compose.yml                     # API + Prometheus + Grafana + Jaeger stack
└── package.json
```

---

## Local Setup & Running

### Prerequisites

- Node.js `>= 20`
- Docker Engine / Docker Desktop
- Minikube & `kubectl`

### Run without Docker

```bash
npm install
npm start
# API listens on http://localhost:3000
```

### Run automated tests

```bash
npm test
npm run test:coverage
```

---

## API Reference & Examples

| Method   | Endpoint         | Description                                        |
| -------- | ---------------- | -------------------------------------------------- |
| `GET`    | `/`              | Service metadata & available endpoints             |
| `GET`    | `/health`        | Liveness probe                                     |
| `GET`    | `/ready`         | Readiness probe                                    |
| `GET`    | `/metrics`       | Prometheus metrics endpoint                        |
| `GET`    | `/api/tasks`     | List all tasks (optional `?completed=true\|false`) |
| `GET`    | `/api/tasks/:id` | Get a task by ID                                   |
| `POST`   | `/api/tasks`     | Create a new task                                  |
| `PUT`    | `/api/tasks/:id` | Update a task                                      |
| `DELETE` | `/api/tasks/:id` | Delete a task                                      |

```bash
# List tasks
curl http://localhost:3000/api/tasks

# Create a task
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Prepare DevOps demo","completed":false}'

# Update a task
curl -X PUT http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete a task
curl -X DELETE http://localhost:3000/api/tasks/1

# Verify trace propagation headers & Prometheus metrics
curl -i -H "X-Trace-Id: 4bf92f3577b34da6a3ce929d0e0e4736" http://localhost:3000/health
curl http://localhost:3000/metrics
```

---

## Docker & Full Observability Stack

```bash
# Build local image
docker build -t aminejguirim10/devops-task-api:latest .

# Start API + Prometheus + Grafana + Jaeger
docker compose up -d --build

# Check containers and structured logs
docker compose ps
docker compose logs -f api

# Stop stack
docker compose down
```

| Service                 | URL                                         | Credentials / Notes                                    |
| ----------------------- | ------------------------------------------- | ------------------------------------------------------ |
| **REST API**            | http://localhost:3000/api/tasks             | `/health`, `/ready`, `/metrics`                        |
| **Grafana Dashboard**   | http://localhost:3001/d/devops-task-api-obs | `admin` / `admin` (auto-provisioned v2 dashboard)      |
| **Prometheus UI**       | http://localhost:9090                       | Scrapes `api:3000/metrics` every `5s`                  |
| **Jaeger UI (Tracing)** | http://localhost:16686                      | Select service **`devops-task-api`** → **Find Traces** |

---

## Observability

1. **Metrics (`/metrics`)**: Exposed via `prom-client` using route templates (bounded cardinality): `http_requests_total`, `http_request_duration_seconds`, `tasks_total`, plus default Node.js runtime metrics (CPU, RSS, Heap, Event Loop lag).
2. **Structured JSON Logs**: One JSON line per request/error with `traceId`, `spanId`, `method`, `path`, `route`, `statusCode`, and `durationMs`.
   ```json
   {
     "ts": "2026-12-24T15:26:43.943Z",
     "level": "info",
     "service": "devops-task-api",
     "msg": "http_request",
     "traceId": "b8f4e03e1294e2de94e92a59e39f7861",
     "spanId": "a9400bdf997e65b3",
     "method": "GET",
     "path": "/api/tasks",
     "route": "/api/tasks",
     "statusCode": 200,
     "durationMs": 1.41
   }
   ```
3. **Distributed Tracing (OTLP/HTTP + Jaeger)**: `src/tracing.js` exports OpenTelemetry-compliant OTLP/HTTP JSON spans (`POST /v1/traces` → Jaeger `:4318`) using native `fetch` (zero extra npm dependencies, fire-and-forget with 1.5s timeout). Parent `SERVER` spans link to child `tasks.store` spans using the exact same `traceId` carried in `X-Trace-Id`, W3C `traceparent`, and JSON logs. Health/readiness/metrics noise is filtered out.
4. **Enterprise Grafana Dashboard (`v2`)**: Organized into **4 rows / 14 panels** following the **RED Method & Google SRE Golden Signals** (`now-15m`, `5s` auto-refresh):
   - _Executive Overview_: Service Status (`UP`/`DOWN`), Total Requests, Error Rate %, Latency p95 (ms), Current Tasks, Process Uptime.
   - _Traffic & Errors (RED)_: Request Rate by Route & Status, HTTP Status Code Donut Chart, Requests by HTTP Method Bar Gauge.
   - _Latency & Error Trends_: p50 / p95 / p99 Latency Percentiles (ms), 4xx vs 5xx Error Rate Bars.
   - _Node.js Runtime & Saturation_: RSS vs Heap Total vs Heap Used (MB), Process CPU Usage (%), Event Loop Lag (mean & p99 ms).

---

## Kubernetes Deployment (Minikube)

```bash
# Start Minikube with Docker driver
minikube start --driver=docker

# Build image inside Minikube's Docker daemon (avoids Windows 11 wmic issue in minikube image load)
minikube -p minikube docker-env --shell powershell | Invoke-Expression
docker build -t aminejguirim10/devops-task-api:latest .

# Deploy manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
kubectl rollout status deployment/task-api -n devops-task
kubectl get all -n devops-task

# Access the API via NodePort
minikube service task-api-service -n devops-task --url
```

Pod security hardening applied in `k8s/deployment.yaml`: `runAsNonRoot: true`, `runAsUser: 1000`, `allowPrivilegeEscalation: false`, `readOnlyRootFilesystem: true`, `capabilities.drop: ["ALL"]`, CPU/memory requests & limits, liveness/readiness probes, and `prometheus.io/*` scrape annotations.

---

## CI/CD Pipeline & Security

Configured in `.github/workflows/ci-cd.yml` (with `concurrency` to cancel stale runs):

1. **Build & Test**: `npm ci`, enforces `src/app.js < 150` lines, runs 13 Jest tests with coverage.
2. **SAST Security Scan**: `npm audit --omit=dev --audit-level=high`, **Gitleaks** full-history secret scan (`--redact`), and **Semgrep** (`p/javascript`, `p/owasp-top-ten`).
3. **Docker Build, Trivy Gate, SBOM & DAST**:
   - Builds the image and generates a **Trivy** vulnerability table report.
   - Generates a **CycloneDX SBOM** (`sbom.cdx.json`) via Trivy.
   - Enforces a **blocking Trivy gate** (`--ignore-unfixed --severity CRITICAL --exit-code 1`).
   - Runs **OWASP ZAP Baseline** against the live containerized API.
4. **Kubernetes Deploy & Smoke Test (`kind`)**: Spins up an ephemeral **`kind`** cluster, deploys `k8s/`, waits for rollout, smoke-tests `/health`, `/ready`, `/api/tasks`, and `/metrics`, and inspects pod logs.
5. **Publish to Docker Hub** (`main` only — skipped on PRs): Pushes `latest` and `:<sha>` tags using `DOCKER_USERNAME` and `DOCKER_PASSWORD` secrets.

### GitHub Actions Artifacts (Evidence)

Every workflow run uploads **6 downloadable artifacts** directly under the **Actions** tab:

| Artifact                 | Contents                                               |
| ------------------------ | ------------------------------------------------------ |
| `test-coverage`          | Jest code coverage report                              |
| `sast-gitleaks-report`   | Redacted Gitleaks secret detection JSON report         |
| `sast-semgrep-report`    | Semgrep SAST JSON report                               |
| `trivy-container-report` | Trivy container vulnerability report                   |
| `sbom-cyclonedx`         | CycloneDX Software Bill of Materials (`sbom.cdx.json`) |
| `dast-zap-reports`       | OWASP ZAP HTML & JSON baseline scan reports            |

### Notable Security Fixes Applied via PRs

- **Trivy CI stability (PR #14)**: Replaced unresolved `aquasecurity/trivy-action@0.28.0` tag with the official `ghcr.io/aquasecurity/trivy:latest` image.
- **OWASP ZAP warning fix (PR #16)**: Fixed `/zap/wrk` write permissions so reports upload properly, and added `Cache-Control: no-store` to resolve `Storable and Cacheable Content [10049]`.
- **Trivy CRITICAL CVE remediation (PR #23)**: Removed unused `npm`, `corepack`, and `yarn` from the runtime Docker stage, eliminating 2 `CRITICAL` CVEs (`cross-spawn`, `tar`) detected by the hard gate.

---

## Known Limitations

- **In-memory task storage**: Tasks live in a JavaScript `Map` and reset on pod/container restart. In Kubernetes (`replicas: 2`), each pod maintains its own state; production would use a shared database (e.g., PostgreSQL or Redis).
- **Local exposure**: Uses Kubernetes `NodePort` (`30080`) for local Minikube access; production would use an Ingress controller with TLS.
- **Demo Grafana credentials**: `admin`/`admin` is configured in `docker-compose.yml` for local demonstration only.

---

## Documentation

- [Final Report (PDF, 2 pages)](docs/rapport.pdf)
- [Presentation Slides (PPTX)](docs/presentation.pptx)
- [Evidence Screenshots](docs/screenshots/)
