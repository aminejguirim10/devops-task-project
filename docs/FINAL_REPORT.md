# DevOps Task API — Final Report

**Author:** Amine Jguirim (`aminejguirim10`)  
**Repository:** https://github.com/aminejguirim10/devops-task-project  
**Date:** December 2026

## 1. Architecture Overview

This project implements a lightweight **Task Management REST API** using Node.js 20 and Express (`src/app.js`, **106 lines** — strictly under the 150-line limit), taken end-to-end through modern DevOps practices: task tracking, version control, automated testing, container hardening, CI/CD, supply-chain security, observability, and Kubernetes orchestration.

Every change followed a structured GitHub workflow: dedicated **GitHub Issues** with descriptive labels (`feature`, `observability`, `devops`, `ci-cd`, `security`, `kubernetes`, `documentation`), isolated feature branches, and Pull Requests (`Closes #N`) validated by CI before merging to `main`.

## 2. Tools & Technology Stack

| Area | Tools Used |
|---|---|
| Backend & Testing | Node.js 20, Express, Helmet, Jest, Supertest (**13/13 tests passing**) |
| Observability | `prom-client`, Prometheus v2.54.1, Grafana 11.2.2 (v2, 14 panels), **Jaeger 1.62.0** (OTLP/HTTP) |
| Containerization | Docker (multi-stage `node:20-alpine`, non-root, no `npm`/`yarn`/`corepack`), Docker Compose |
| CI/CD | GitHub Actions (5 jobs, `concurrency`), Docker Buildx, Docker Hub (`DOCKER_USERNAME` / `DOCKER_PASSWORD`) |
| Security & Supply Chain | `npm audit`, **Gitleaks**, Semgrep (SAST), **Trivy** (report + gate + **CycloneDX SBOM**), OWASP ZAP (DAST) |
| Orchestration | Kubernetes v1.30.0 on **Minikube** (local) & ephemeral **kind** (CI), Deployment, Service, ConfigMap, **HPA** |

## 3. Observability (Metrics, Logs, Tracing & Dashboard)

The API implements all three pillars of observability in `src/observability.js` and `src/tracing.js`:

- **Metrics (`/metrics`)**: Exposes Prometheus metrics using route templates (bounded cardinality): `http_requests_total`, `http_request_duration_seconds` histogram, `tasks_total` gauge, and default Node.js process metrics (CPU, RSS, Heap, Event Loop lag).
- **Structured Logging**: Every HTTP request and unhandled error is emitted as single-line JSON to stdout/stderr with `ts`, `level`, `traceId`, `spanId`, `method`, `path`, `route`, `statusCode`, and `durationMs`.
- **Distributed Tracing (OTLP/HTTP + Jaeger)**: `src/tracing.js` exports OpenTelemetry-compliant OTLP/HTTP JSON spans (`POST /v1/traces` → Jaeger `:4318`) using native `fetch` (zero extra npm dependencies, fire-and-forget timeout `1.5s`). Each API call produces a parent `SERVER` span and a child `tasks.store` span sharing the exact `traceId` carried in `X-Trace-Id`, W3C `traceparent`, and JSON logs. Probe noise (`/health`, `/ready`, `/metrics`) is excluded.
- **Enterprise Grafana Dashboard (`v2`)**: Auto-provisioned dashboard (`monitoring/grafana/dashboards/task-api-dashboard.json`) organized into **4 rows / 14 panels** following the **RED Method & Google SRE Golden Signals**:
  - *Executive Overview*: Service Status (`UP`/`DOWN`), Total Requests, Error Rate %, Latency p95 (ms), Current Tasks, Process Uptime.
  - *Traffic & Errors (RED)*: Request Rate by Route & Status, HTTP Status Code Donut Chart, Requests by HTTP Method Bar Gauge.
  - *Latency & Error Trends*: p50 / p95 / p99 Latency Percentiles (ms), 4xx vs 5xx Error Rate Bars.
  - *Node.js Runtime & Saturation*: RSS vs Heap Total vs Heap Used (MB), Process CPU Usage (%), Event Loop Lag (mean & p99 ms).

Sample log captured from a live Kubernetes pod:
```json
{"ts":"2026-12-24T15:26:43.943Z","level":"info","service":"devops-task-api","msg":"http_request","traceId":"b8f4e03e1294e2de94e92a59e39f7861","spanId":"a9400bdf997e65b3","method":"GET","path":"/api/tasks","route":"/api/tasks","statusCode":200,"durationMs":1.41}
```

## 4. Security & Supply-Chain Protection

Security is embedded across code, dependencies, containers, runtime, and CI/CD:

- **Application & Container Hardening**: Helmet HTTP headers, `Cache-Control: no-store`, strict input validation, non-root `node` user in Docker, `npm`/`corepack`/`yarn` stripped from the runtime stage, `readOnlyRootFilesystem: true`, `allowPrivilegeEscalation: false`, and dropped Linux capabilities in Kubernetes.
- **SAST & Secret Detection**: `npm audit --omit=dev --audit-level=high` (**0 vulnerabilities**), **Gitleaks** full-history scan (`.gitleaks.toml`, `--redact`), and **Semgrep** (`p/javascript`, `p/owasp-top-ten`).
- **Image Scan, SBOM & Hard Gate**: **Trivy** generates a table report, exports a **CycloneDX SBOM** (`sbom.cdx.json`), and enforces a blocking gate (`--ignore-unfixed --severity CRITICAL --exit-code 1`).
- **DAST**: **OWASP ZAP Baseline** probes the live containerized API and uploads HTML/JSON reports.
- **Evidence (6 GitHub Actions Artifacts)**: `test-coverage`, `sast-gitleaks-report`, `sast-semgrep-report`, `trivy-container-report`, `sbom-cyclonedx`, and `dast-zap-reports`.

Real security findings remediated via Pull Requests:
1. **PR #16 (OWASP ZAP)**: Fixed `/zap/wrk` write permissions for report uploads and added `Cache-Control: no-store` to resolve `Storable and Cacheable Content [10049]`.
2. **PR #23 (Trivy CRITICAL Gate)**: The gate blocked 2 fixable `CRITICAL` CVEs (`cross-spawn`, `tar`) inside bundled `npm`. Removing unused package managers from the final Docker stage eliminated both CVEs and shrank the image.

## 5. CI/CD & Kubernetes Setup

The 5-job pipeline (`.github/workflows/ci-cd.yml`) runs with `concurrency` cancellation:
1. **Build & Test** (`npm ci`, `<150` lines check, 13 Jest tests + coverage).
2. **SAST Security Scan** (`npm audit`, Gitleaks, Semgrep).
3. **Docker Build, Trivy Gate, SBOM & DAST** (image build, Trivy report/SBOM/gate, OWASP ZAP).
4. **Kubernetes Deploy & Smoke Test (`kind`)**: Creates an ephemeral `kind` cluster, applies `k8s/`, verifies rollout, smoke-tests `/health`, `/ready`, `/api/tasks`, `/metrics`, and checks pod logs.
5. **Publish to Docker Hub** (`main` branch only — skipped on PRs): Pushes `:latest` and `:<sha>` tags using repository secrets.

Local deployment on **Minikube** (Kubernetes v1.30.0, namespace `devops-task`) uses five manifests: `namespace.yaml`, `configmap.yaml`, `deployment.yaml` (2 replicas, RollingUpdate, probes, resource limits, scrape annotations), `service.yaml` (`NodePort 30080`), and `hpa.yaml` (2–5 replicas @ 70% CPU).

## 6. Known Limitations & Lessons Learned

- **Known limitations**: Tasks are stored in an in-memory `Map` (reset on restart; independent per pod with `replicas: 2`); local access uses `NodePort` rather than Ingress + TLS; Grafana uses `admin`/`admin` for local demonstration only.
- **Windows 11 Minikube image loading**: `minikube image load` failed because `wmic` is removed in recent Windows 11 builds. Building directly inside Minikube's Docker daemon (`minikube docker-env`) resolved it cleanly.
- **Avoid brittle third-party Action tags**: `aquasecurity/trivy-action@0.28.0` failed to resolve; running official scanner images directly (`trivy`, `semgrep`, `gitleaks`, `zaproxy`) keeps CI reproducible.
- **Dual cluster strategy**: Using **Minikube** locally for interactive development and **kind** in CI for fast (~20s) ephemeral smoke tests ensures manifests are continuously verified.
- **Shift-left gates catch real issues**: Activating the Trivy hard gate immediately surfaced real CVEs in unused runtime tooling and forced cleaner container hardening.
