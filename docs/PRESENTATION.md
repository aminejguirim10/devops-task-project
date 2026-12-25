# Presentation Outline (~10 min)

1. **Title & Objectives (1 min)**
   - Introduce `devops-task-api` and the end-to-end DevOps goal.
   - Show the repo, badges, Mermaid architecture diagram, GitHub Issues, branches, and PRs.

2. **Backend API & Testing (1 min)**
   - Express REST API (`src/app.js` = **106 lines**, strictly `< 150` lines).
   - CRUD endpoints + `/health` & `/ready` + Helmet + `Cache-Control: no-store`.
   - **13/13** Jest/Supertest unit tests passing with coverage artifact.

3. **Observability Live Demo (2.5 min)**
   - **Grafana Enterprise Dashboard v2** (4 rows / 14 panels — RED & Golden Signals):
     - Executive KPIs (UP/DOWN, Total Requests, Error Rate %, p95 ms, Tasks, Uptime)
     - Status Code Donut, Method Bar Gauge, p50/p95/p99 latency, 4xx/5xx error bars
     - Runtime saturation: RSS vs Heap, CPU %, Event Loop Lag
   - **Jaeger UI (`:16686`)**: click a trace to show the 2-span waterfall (`GET/POST /api/tasks` → `tasks.store`) exported via OTLP/HTTP (`src/tracing.js`).
   - **Structured JSON logs**: copy a `traceId` from `docker compose logs api` and find it directly in Jaeger.

4. **CI/CD & Supply-Chain Security (2 min)**
   - Walk through the **5-job pipeline** (`.github/workflows/ci-cd.yml`):
     - Build & Test + `<150` line check
     - SAST: `npm audit` + **Gitleaks** (`.gitleaks.toml`, `--redact`) + **Semgrep**
     - Container: **Trivy** report + **CycloneDX SBOM** + **blocking CRITICAL gate** + **OWASP ZAP**
     - Ephemeral **`kind`** Kubernetes deploy & smoke test
     - Push to Docker Hub (**skipped on PRs**, runs only on `main`)
   - Highlight the **6 GitHub Actions artifacts** and the **real fixes**:
     - PR #14: official Trivy container image
     - PR #16: ZAP write permissions + `Cache-Control: no-store`
     - PR #23: removed `npm`/`corepack`/`yarn` from runtime image to eliminate 2 `CRITICAL` CVEs

5. **Docker & Kubernetes on Minikube (1.5 min)**
   - Hardened multi-stage `node:20-alpine` Dockerfile (non-root, no package managers, `HEALTHCHECK`).
   - Live `kubectl get all -n devops-task`: 2/2 pods `Running`, NodePort `30080`, **HPA** (2–5 pods).
   - Security context (`runAsNonRoot`, `readOnlyRootFilesystem`, dropped capabilities).

6. **Known Limitations, Lessons Learned & Q&A (2 min)**
   - Honest limits: in-memory store vs `replicas: 2`, `NodePort` vs `Ingress`, demo Grafana credentials.
   - Windows 11 `minikube docker-env` workaround + why **kind** in CI and **Minikube** locally.
   - Next steps: PostgreSQL/Redis persistence, Ingress + TLS, Helm chart, OpenTelemetry Collector.

## Anticipated Q&A

- **Why keep `src/app.js` under 150 lines?** Rubric constraint — cleanly isolated `observability.js` and `tracing.js`.
- **Difference between OpenTelemetry and Jaeger?** OpenTelemetry (OTLP/HTTP) is the transport standard/protocol; Jaeger is the UI/backend displaying the traces. We export native OTLP/HTTP JSON without the heavy SDK to keep 0 extra dependencies.
- **Why is `Push Image to Docker Hub` skipped on PRs?** To guarantee unmerged code never overwrites `:latest` on Docker Hub; it runs only on push to `main`.
- **Why use `kind` in CI if you use `Minikube` locally?** `kind` runs directly as a lightweight Docker container and starts in ~20s in GitHub Actions, testing the exact same `k8s/` manifests.
- **What is a CycloneDX SBOM?** A machine-readable JSON inventory of all OS and npm packages/versions inside the image, allowing instant impact analysis when new CVEs are disclosed.
- **Difference between SAST and DAST?** SAST (`Semgrep`, `Gitleaks`, `npm audit`) inspects static code/history/dependencies; DAST (`OWASP ZAP`) attacks the live running HTTP container.
- **Why remove `npm`/`yarn`/`corepack` from the runtime Docker stage?** Production only runs `node src/server.js`. Removing them eliminated 2 `CRITICAL` CVEs (`cross-spawn`, `tar`) caught by the Trivy hard gate and shrank the attack surface.
