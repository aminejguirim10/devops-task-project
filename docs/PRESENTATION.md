# Presentation Outline (~10 min)

1. **Title & Objectives (1 min)**
   - Introduce `devops-task-api` and the end-to-end DevOps lifecycle goal.
   - Show the repo, 7 GitHub Issues, feature branches, and Pull Requests.

2. **Backend API & Testing (1 min)**
   - Express REST API (`src/app.js` = 106 lines, strictly < 150 lines).
   - CRUD endpoints + `/health` & `/ready` + Helmet security headers.
   - 12/12 Jest/Supertest unit tests passing with coverage.

3. **Observability Demo (2 min)**
   - Prometheus `/metrics` (`http_requests_total`, `http_request_duration_seconds`, `tasks_total`).
   - Structured JSON logs with `traceId` and `spanId`.
   - W3C `traceparent` / `X-Trace-Id` header propagation.
   - Grafana dashboard (`docker compose up -d` → `http://localhost:3001`).

4. **CI/CD & Security (2 min)**
   - Walk through `.github/workflows/ci-cd.yml`:
     - Build & Test (<150 line check + Jest coverage)
     - SAST (`npm audit` + Semgrep)
     - Trivy container scan + OWASP ZAP Baseline DAST
     - Automated Docker Hub push (`latest` + commit SHA)
   - Highlight the real fix: switching Trivy from unresolved action tag to `ghcr.io/aquasecurity/trivy:latest`.

5. **Docker & Kubernetes on Minikube (2 min)**
   - Multi-stage non-root `node:20-alpine` Dockerfile with `HEALTHCHECK`.
   - Live `kubectl get all -n devops-task` showing 2/2 Running pods, NodePort `30080`, and HPA.
   - Security context (`runAsNonRoot`, `readOnlyRootFilesystem`, dropped capabilities).

6. **Lessons Learned & Q&A (2 min)**
   - Windows 11 `minikube docker-env` workaround.
   - Direct scanner container execution vs brittle action tags.
   - Potential next steps: persistent DB (PostgreSQL), Ingress with TLS, Helm chart, OpenTelemetry collector + Jaeger.

## Anticipated Q&A

- **Why keep `src/app.js` under 150 lines?** To meet the rubric constraint cleanly while isolating observability middleware in `src/observability.js`.
- **Difference between SAST and DAST?** SAST analyzes static source/dependencies (`Semgrep`, `npm audit`) without running the app; DAST (`OWASP ZAP`) probes the live running container over HTTP.
- **Why both liveness and readiness probes?** Liveness restarts a stuck container; readiness controls whether Kubernetes routes traffic to the pod.
- **Why `readOnlyRootFilesystem: true`?** Prevents runtime tampering/persistence if the container process is ever compromised.
