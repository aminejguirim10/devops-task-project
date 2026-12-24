# DevOps Task API

End-to-end DevOps project implementing a lightweight **Task Management REST API** (`src/app.js`, **106 lines** — under the 150-line limit) with full observability, containerization, automated CI/CD, security scanning (SAST & DAST), and Kubernetes deployment on **Minikube**.

## Architecture

```
Developer (GitHub Issues → Branches → PRs)
        │
        ▼
GitHub Actions CI/CD Pipeline
  ├── Build & Test (Node.js 20, Jest + Supertest, <150 lines check)
  ├── SAST (npm audit + Semgrep)
  ├── Container Scan (Trivy) + DAST (OWASP ZAP Baseline)
  └── Publish Image → Docker Hub (aminejguirim10/devops-task-api)
        │
        ▼
Kubernetes (Minikube) / Docker Compose
  ├── API Pods (2 replicas, NodePort :30080, HPA 2–5)
  ├── Prometheus (:9090) — scrapes /metrics
  └── Grafana (:3001) — auto-provisioned dashboard
```

## Project Structure

```
.
├── .github/workflows/ci-cd.yml        # CI/CD + SAST + Trivy + DAST + Docker Hub push
├── docs/
│   ├── FINAL_REPORT.md                # 1–2 page DevOps final report
│   └── PRESENTATION.md                # ~10 min presentation outline & Q&A prep
├── k8s/                               # Kubernetes manifests (Minikube)
│   ├── namespace.yaml
│   ├── configmap.yaml
│   ├── deployment.yaml
│   ├── service.yaml
│   └── hpa.yaml
├── monitoring/
│   ├── prometheus.yml                 # Prometheus scrape config
│   └── grafana/                       # Auto-provisioned datasource & dashboard
├── src/
│   ├── app.js                         # Express REST API (106 lines)
│   ├── observability.js               # Metrics, JSON logging & W3C tracing
│   └── server.js                      # Graceful shutdown entrypoint
├── tests/app.test.js                  # 12 Jest/Supertest unit tests
├── Dockerfile                         # Multi-stage, non-root node:20-alpine
├── docker-compose.yml                 # API + Prometheus + Grafana stack
└── package.json
```

## Local Setup & Running

### Prerequisites
- Node.js >= 20
- Docker Engine / Docker Desktop
- Minikube & `kubectl`

### Run locally
```bash
npm install
npm start
# Server listens on http://localhost:3000
```

### Run tests
```bash
npm test
npm run test:coverage
```

## API Examples

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/` | Service metadata |
| `GET` | `/health` | Liveness probe |
| `GET` | `/ready` | Readiness probe |
| `GET` | `/metrics` | Prometheus metrics |
| `GET` | `/api/tasks` | List all tasks (`?completed=true\|false`) |
| `GET` | `/api/tasks/:id` | Get a single task |
| `POST` | `/api/tasks` | Create a task |
| `PUT` | `/api/tasks/:id` | Update a task |
| `DELETE` | `/api/tasks/:id` | Delete a task |

```bash
# List tasks
curl http://localhost:3000/api/tasks

# Create a task
curl -X POST http://localhost:3000/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Finish DevOps report","completed":false}'

# Update a task
curl -X PUT http://localhost:3000/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'

# Delete a task
curl -X DELETE http://localhost:3000/api/tasks/1

# Inspect tracing header & Prometheus metrics
curl -i -H "X-Trace-Id: 4bf92f3577b34da6a3ce929d0e0e4736" http://localhost:3000/health
curl http://localhost:3000/metrics
```

## Observability

- **Metrics (`/metrics`)**: Exposes `http_requests_total`, `http_request_duration_seconds`, `tasks_total`, and default Node.js runtime metrics via `prom-client`.
- **Structured Logs**: Every request and error is emitted as single-line JSON with `ts`, `level`, `service`, `traceId`, `spanId`, `method`, `path`, `route`, `statusCode`, and `durationMs`.
- **Tracing**: Generates or propagates `X-Trace-Id` and W3C `traceparent` headers across responses and logs.
- **Dashboard**: Grafana (`http://localhost:3001`, login `admin`/`admin`) auto-loads the **DevOps Task API Observability** dashboard.

## Docker & Docker Compose

```bash
# Build image
docker build -t aminejguirim10/devops-task-api:latest .

# Run full stack (API :3000, Prometheus :9090, Grafana :3001)
docker compose up --build -d

# Stop stack
docker compose down
```

## Kubernetes (Minikube)

```bash
# Start Minikube with Docker driver
minikube start --driver=docker

# Build image inside Minikube Docker daemon (recommended on Windows 11)
minikube -p minikube docker-env --shell powershell | Invoke-Expression
docker build -t aminejguirim10/devops-task-api:latest .

# Deploy manifests
kubectl apply -f k8s/namespace.yaml
kubectl apply -f k8s/
kubectl rollout status deployment/task-api -n devops-task
kubectl get all -n devops-task

# Access service locally
minikube service task-api-service -n devops-task
```

## CI/CD & Security

Configured in `.github/workflows/ci-cd.yml`:
1. **Build & Test**: Installs dependencies with `npm ci`, enforces `src/app.js < 150` lines, runs Jest tests with coverage, uploads artifact.
2. **SAST**: Runs `npm audit --omit=dev --audit-level=high` and Semgrep (`p/javascript`, `p/owasp-top-ten`) with JSON report artifact.
3. **Container & DAST**: Builds image, runs **Trivy** (`HIGH,CRITICAL`) via `ghcr.io/aquasecurity/trivy:latest`, starts container, and executes **OWASP ZAP Baseline** scan against the running API.
4. **Publish**: On push to `main`, pushes `:latest` and `:<sha>` tags to Docker Hub using `DOCKER_USERNAME` and `DOCKER_PASSWORD` repository secrets.

## GitHub Workflow

Every objective was tracked via a dedicated **GitHub Issue** (#1–#7), implemented on its own branch, and merged through a **Pull Request** referencing `Closes #<issue>`.

## Documentation

- [Final Report (1–2 pages)](docs/FINAL_REPORT.md)
- [Presentation Outline (~10 min)](docs/PRESENTATION.md)
