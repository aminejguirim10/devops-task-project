# DevOps Task API — Final Report

**Author:** Amine Jguirim (`aminejguirim10`)  
**Repository:** https://github.com/aminejguirim10/devops-task-project  
**Date:** December 2026

## 1. Architecture Overview

This project implements a lightweight **Task Management REST API** using Node.js and Express (`src/app.js`, **106 lines**), taken end-to-end through modern DevOps practices: task tracking, version control, automated CI/CD, observability, security scanning, containerization, and Kubernetes orchestration.

Every change followed a structured GitHub workflow: **7 GitHub Issues** with descriptive labels (`feature`, `observability`, `devops`, `ci-cd`, `security`, `kubernetes`, `documentation`), dedicated feature branches, and Pull Requests referencing `Closes #N`.

## 2. Tools & Technology Stack

| Area | Tools Used |
|------|------------|
| Backend & Testing | Node.js 20, Express, Helmet, Jest, Supertest (12/12 tests passing) |
| Observability | `prom-client`, Prometheus v2.54.1, Grafana 11.2.2, W3C `traceparent` / `X-Trace-Id` |
| Containerization | Docker (multi-stage `node:20-alpine`, non-root user), Docker Compose |
| CI/CD | GitHub Actions, Docker Buildx, Docker Hub (`DOCKER_USERNAME` / `DOCKER_PASSWORD`) |
| Security | `npm audit`, Semgrep (SAST), Trivy (container scan), OWASP ZAP Baseline (DAST) |
| Orchestration | Kubernetes v1.30.0 on Minikube (Deployment, Service, ConfigMap, HPA) |

## 3. Observability

The API instruments all three pillars of observability in `src/observability.js`:

- **Metrics (`/metrics`)**: Exposes Prometheus metrics including `http_requests_total`, `http_request_duration_seconds` histogram (p95 latency), `tasks_total` gauge, and default Node.js process metrics.
- **Structured Logging**: Every HTTP request and unhandled error is emitted as single-line JSON to stdout/stderr with `ts`, `level`, `traceId`, `spanId`, `method`, `path`, `route`, `statusCode`, and `durationMs`.
- **Request Tracing**: Propagates incoming `X-Trace-Id` headers or generates a 128-bit trace ID and 64-bit span ID, returning both `X-Trace-Id` and W3C `traceparent` headers.
- **Visualization**: `docker-compose.yml` provisions Prometheus and a pre-configured Grafana dashboard (`monitoring/grafana/dashboards/task-api-dashboard.json`) displaying request rate, p95 latency, task count, total requests, and RSS memory.

Sample log captured from a live Kubernetes pod:
```json
{"ts":"2026-12-24T15:26:43.943Z","level":"info","service":"devops-task-api","msg":"http_request","traceId":"b8f4e03e1294e2de94e92a59e39f7861","spanId":"a9400bdf997e65b3","method":"GET","path":"/api/tasks","route":"/api/tasks","statusCode":200,"durationMs":1.41}
```

## 4. Security (SAST & DAST)

Security is built directly into the application and CI/CD pipeline:

- **Application & Container Hardening**: Helmet HTTP security headers, strict input validation, non-root `node` user in the Docker image, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, and dropped Linux capabilities in Kubernetes.
- **SAST**: `npm audit --omit=dev --audit-level=high` (local result: **0 vulnerabilities**) and **Semgrep** scanning `p/javascript` and `p/owasp-top-ten`.
- **Container Scan**: **Trivy** (`ghcr.io/aquasecurity/trivy:latest`) checks the built image for `HIGH` and `CRITICAL` vulnerabilities and archives the report.
- **DAST**: **OWASP ZAP Baseline** runs against the live containerized API inside GitHub Actions, uploading HTML and JSON reports as workflow artifacts.

## 5. Kubernetes Deployment (Minikube)

The application is deployed into the dedicated `devops-task` namespace on Minikube (Kubernetes v1.30.0) using five manifests under `k8s/`:

- **ConfigMap** (`task-api-config`): externalizes `NODE_ENV` and `PORT`.
- **Deployment** (`task-api`): 2 replicas, `RollingUpdate` (`maxUnavailable: 0`), resource requests/limits (`50m`/`64Mi` → `250m`/`192Mi`), `/health` liveness probe, `/ready` readiness probe, and `prometheus.io/*` scrape annotations.
- **Service** (`task-api-service`): `NodePort` exposing port `3000` on `30080`.
- **HorizontalPodAutoscaler** (`task-api-hpa`): scales between 2 and 5 replicas at 70% CPU utilization.

Verification inside Minikube confirmed `2/2` pods `Running` with `0` restarts, and live requests to `/health`, `/api/tasks`, and `/metrics` returned expected responses and structured logs.

## 6. Lessons Learned

1. **Windows 11 Minikube image loading**: `minikube image load` failed because modern Windows 11 removes `wmic`. Building directly against Minikube's Docker daemon via `minikube docker-env` solved it cleanly and reliably.
2. **Avoid brittle third-party Action tags**: `aquasecurity/trivy-action@0.28.0` failed to resolve in GitHub Actions. Running official scanner images directly (`ghcr.io/aquasecurity/trivy:latest`, `semgrep/semgrep`, `ghcr.io/zaproxy/zaproxy:stable`) eliminates version-resolution breakage and keeps CI reproducible.
3. **Observability from day one**: Adding correlation `traceId` values to both HTTP headers and structured JSON logs made verifying live Kubernetes pods straightforward.
4. **Shift-left security**: Combining `npm audit`, Semgrep, Trivy, and OWASP ZAP in a single automated pipeline catches issues across code, dependencies, containers, and runtime before images reach Docker Hub.
