<a id="top"></a>

<div align="center">

<sub>DEVOPS GUIDE</sub>

# DevOps & Kubernetes — Features Guide with Basic Examples

<sub>18 SECTIONS · 9 MIN READ · 1 DIAGRAM</sub>

</div>

> [!TIP]
> **THE GUIDE** — The delivery stack behind a production service — containers, Kubernetes, CI/CD, GitOps, infrastructure as code, observability and the gates that stop a bad deploy.

A quick-reference catalog of the DevOps toolchain behind every design in this repo: containers, Kubernetes objects (pods, deployments, services, probes, HPA, RBAC), CI systems (Jenkins vs GitHub Actions vs GitLab CI), GitOps CD (ArgoCD/Flux), quality gates (SonarQube, Trivy), infrastructure-as-code (Terraform), and observability — each with a small, concrete example.

**DevOps in one line:** make shipping changes **boring** — declarative infrastructure, automated gates on the way in, self-healing runtime on the way out, and observability to prove it all works.

### DevOps toolchain at a glance

![DevOps at a Glance](diagrams/features/devops-at-a-glance.svg)

**Interactive:** [Open diagram](diagrams/features/devops-at-a-glance.architecture.html) · pan/zoom · search · dark/light · export

---

## On this page

<details open>
<summary><b>19 sections</b></summary>

1. [Containers & Images (Docker)](#1-containers--images-docker)
2. [Kubernetes Core — Pods, Deployments, Services](#2-kubernetes-core--pods-deployments-services)
3. [Scheduling & Scaling — Requests, Limits, HPA](#3-scheduling--scaling--requests-limits-hpa)
4. [ConfigMaps, Secrets & RBAC](#4-configmaps-secrets--rbac)
5. [Probes & Self-Healing](#5-probes--self-healing)
6. [Ingress, Service Mesh & Traffic Splitting](#6-ingress-service-mesh--traffic-splitting)
7. [CI — Jenkins vs GitHub Actions vs GitLab CI](#7-ci--jenkins-vs-github-actions-vs-gitlab-ci)
8. [CD & GitOps — ArgoCD / Flux](#8-cd--gitops--argocd--flux)
9. [Quality & Security Gates — SonarQube, Trivy, SAST](#9-quality--security-gates--sonarqube-trivy-sast)
10. [Infrastructure as Code — Terraform](#10-infrastructure-as-code--terraform)
11. [Observability — Prometheus, Grafana, Loki, OpenTelemetry](#11-observability--prometheus-grafana-loki-opentelemetry)
12. [SRE Practice — SLOs, Error Budgets, Postmortems](#12-sre-practice--slos-error-budgets-postmortems)
13. [The Golden Pipeline (Reference Flow)](#13-the-golden-pipeline-reference-flow)
14. [DevOps in This Repo's Designs](#14-devops-in-this-repos-designs)
15. [Key Takeaways](#15-key-takeaways)
16. [Version Matrix (verified 20 December 2026)](#16-version-matrix-verified-20-december-2026)
17. [Production Tool Stack & Basic-to-Advanced Ladder](#17-production-tool-stack--basic-to-advanced-ladder)
18. [Hidden Tips & Tricks](#18-hidden-tips--tricks)
19. [Do's & Don'ts](#19-dos--donts)

</details>

---


## 1. Containers & Images (Docker)

A container packages an app with its dependencies into an isolated, immutable unit. An **image** is a layered template; a **container** is a running instance; layers are cached and shared, which is what makes builds and pulls fast.

```dockerfile
# Multi-stage build: compiler toolchain stays OUT of the final image
FROM node:24-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY . .

FROM node:24-alpine
WORKDIR /app
COPY --from=build /app .
USER node                          # never run as root
EXPOSE 3000
HEALTHCHECK CMD wget -qO- http://localhost:3000/healthz || exit 1
CMD ["node", "server.js"]
```

```bash
docker build -t api:1.4.2 .            # tag immutably — deploy tags, never :latest
docker run -p 3000:3000 api:1.4.2
```

Production rules: one process per container; pin base images by digest; scan every image (`trivy image api:1.4.2`); keep images <200 MB (smaller = faster pull = faster scale-out).

**12-factor (twelve-factor) habits** keep an app portable across environments: one codebase with many deploys; config in the environment, not in code; explicit dependencies; backing services as attached resources; separate build, release and run stages; stateless processes that can be killed at any time; port binding; concurrency by process scale; fast start and graceful shutdown (disposability); dev/prod parity; logs as event streams on stdout; and admin tasks as one-off processes. These habits make containers, autoscaling and zero-downtime deploys work.

## 2. Kubernetes Core — Pods, Deployments, Services

```yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: api
spec:
  replicas: 3
  strategy:
    type: RollingUpdate
    rollingUpdate: { maxSurge: 1, maxUnavailable: 0 }   # zero-downtime default
  selector:
    matchLabels: { app: api }
  template:
    metadata:
      labels: { app: api }
    spec:
      containers:
        - name: api
          image: registry.example.com/api:1.4.2
          ports: [{ containerPort: 3000 }]
          resources:
            requests: { cpu: 250m, memory: 256Mi }
            limits:   { cpu: "1",  memory: 512Mi }
---
apiVersion: v1
kind: Service
metadata:
  name: api
spec:
  selector: { app: api }
  ports: [{ port: 80, targetPort: 3000 }]
```

The mental model: a **pod** is the unit of scheduling (containers sharing localhost), a **Deployment** keeps N replicas alive and rolls them forward revision by revision, and a **Service** is the stable virtual IP fronting the ever-changing pod set. `kubectl rollout undo deployment/api` is your panic button — revisions are kept for exactly this.

> **Latest stable (verified 20 Dec 2026): Kubernetes 1.38.0** (16 Dec). Kubernetes 1.38 graduates pod-level resource requests and limits, including in-place resizing, and DRA partitionable devices to Stable. Managed-cluster availability and supported upgrade paths vary by provider, so verify them before rollout. ([Kubernetes releases](https://github.com/kubernetes/kubernetes/releases/tag/v1.38.0) · [1.38 release notes](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/))

## 3. Scheduling & Scaling — Requests, Limits, HPA

**Requests** are what the scheduler reserves; **limits** are the ceiling. CPU over-limit → throttled (slow); memory over-limit → OOMKilled (dead).

```yaml
apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: api
spec:
  scaleTargetRef: { apiVersion: apps/v1, kind: Deployment, name: api }
  minReplicas: 3
  maxReplicas: 30
  metrics:
    - type: Pods
      pods:
        metric: { name: http_requests_per_second }   # scale on the signal users feel
        target: { type: AverageValue, averageValue: "500" }
  behavior:
    scaleDown:
      stabilizationWindowSeconds: 300                # don't flap down after a spike
```

HorizontalPodAutoscaler scales replica count; the **Cluster Autoscaler / Karpenter** scales nodes when pods are unschedulable; **VPA** recommends (or applies) right-sized requests/limits. Scale on application signals (RPS, queue depth, p99) — CPU is a lagging proxy.

## 4. ConfigMaps, Secrets & RBAC

```yaml
apiVersion: v1
kind: ConfigMap
metadata: { name: api-config }
data:
  LOG_LEVEL: info
---
apiVersion: v1
kind: Secret
metadata: { name: api-secrets }
type: Opaque
stringData:
  DB_PASSWORD: "set-via-sealed-secrets-or-external-secrets"   # never plain git
---
apiVersion: rbac.authorization.k8s.io/v1
kind: Role
metadata: { namespace: prod, name: deployer }
rules:
  - apiGroups: ["apps"]
    resources: ["deployments"]
    verbs: ["get", "list", "watch", "patch", "update"]
```

Secrets in Git must be encrypted: **SealedSecrets** (asymmetric — only the cluster can decrypt) or the **External Secrets Operator** (sync from Vault/AWS SM/GCP SM). RBAC principle: CI deploys via ServiceAccounts with the *minimum* verbs — a pipeline that can `patch deployments` but not `delete namespaces`.


## 5. Probes & Self-Healing

```yaml
containers:
  - name: api
    startupProbe:                       # slow-boot apps: no other probe fires until this passes
      httpGet: { path: /healthz, port: 3000 }
      failureThreshold: 30
      periodSeconds: 5
    readinessProbe:                     # failed → pod removed from Service endpoints (no traffic)
      httpGet: { path: /readyz, port: 3000 }
      periodSeconds: 5
    livenessProbe:                      # failed → container RESTARTED (use sparingly!)
      httpGet: { path: /healthz, port: 3000 }
      periodSeconds: 10
      timeoutSeconds: 3
```

The rules that prevent the liveness death spiral (see interview-qa.md §79): **readiness** checks *can I serve* (dependencies OK, warmed up); **liveness** checks only *is the process wedged* — never probe a database in liveness, or a DB blip restarts your whole fleet; `startupProbe` buys slow boots their own budget.

## 6. Ingress, Service Mesh & Traffic Splitting

```yaml
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata:
  name: api
spec:
  parentRefs:
    - name: public-gateway
  hostnames: ["api.example.com"]
  rules:
    - backendRefs:
        - name: api-stable
          port: 80
          weight: 95
        - name: api-canary
          port: 80
          weight: 5
```

An **Ingress** used to be the L7 front door: TLS termination, host/path routing, and controller-specific annotations for canaries. The Ingress API still exists, but it is **feature-frozen**, and **Ingress-NGINX was retired on 24 March 2026** — no further releases, bug fixes, or security patches. New clusters should use **Gateway API**, the role-oriented successor: `GatewayClass` (infrastructure owner), `Gateway` (cluster operator), and `HTTPRoute`/`GRPCRoute`/`TCPRoute`/`UDPRoute` (app owner). Weights on `backendRefs` are relative, not required to sum to 100; header matches handle internal canaries. Gateway API [v1.6](https://kubernetes.io/blog/2026/08/03/gateway-api-v1-6-release) standardized TCPRoute and UDPRoute in June 2026, and [`ingress2gateway`](https://kubernetes.io/blog/2026/03/20/ingress2gateway-1-0-release/) translates existing Ingress resources. See the [Ingress-NGINX retirement notice](https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/) and the [Gateway API migration guide](https://gateway-api.sigs.k8s.io/guides/getting-started/migrating-from-ingress).

A **service mesh** (Istio/Linkerd) adds mTLS, retries/outlier ejection, and precise traffic splitting across services. The traditional **sidecar** model injects a proxy into every pod; **ambient mode** splits the data plane into a node-level `ztunnel` for L4 identity and mTLS plus optional waypoint proxies for L7 policy. Ambient removes the per-pod proxy tax and lets sidecar and ambient workloads coexist during migration, but not every sidecar feature has parity. Rule of thumb: start with Gateway API; adopt a mesh when you need mTLS and fine-grained routing across many services, not before — sidecars or ambient both add operational maturity requirements.

## 7. CI — Jenkins vs GitHub Actions vs GitLab CI

| | GitHub Actions | Jenkins | GitLab CI |
| :--- | :--- | :--- | :--- |
| **Model** | Hosted runners, YAML in-repo | Self-hosted masters + agents, Groovy pipelines | Built into GitLab, YAML in-repo |
| **Setup cost** | ~zero for small/medium teams | You own patching, plugins, agents | Zero if SCM is GitLab |
| **Strength** | Marketplace of reusable actions; tight GitHub integration | Infinite plugins, on-prem compliance, GPU/self-hosted fleets | `include:` composition, environments, built-in registries |
| **Watch out** | Minutes bills at scale; runner limits | Plugin upgrade pain ("Jenkins avalanche") | Ecosystem smaller than Actions |
| **2026 pattern** | CI (build/test/SAST) | Legacy-integration workhorse | All-in-one GitLab shops |

```yaml
# .github/workflows/ci.yml — the canonical modern CI
name: ci
on: { pull_request: {} }
jobs:
  verify:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7.0.1
      - uses: actions/setup-node@v7.1.0
        with: { node-version: 24, cache: npm }
      - run: npm ci
      - run: npm run lint && npm test
      - run: npx sonarqube-scanner -Dsonar.qualitygate.wait=true   # gate on the result
      - run: docker build -t api:${{ github.sha }} .
      - run: trivy image --exit-code 1 --severity CRITICAL,HIGH api:${{ github.sha }}
```

## 8. CD & GitOps — ArgoCD / Flux

GitOps inverts deployment: instead of CI *pushing* to the cluster, an in-cluster controller **pulls** the declared state from Git and reconciles — continuously. The wins: Git is the audit trail; drift is auto-corrected; rollback is `git revert`; deploy credentials never leave the cluster.

```yaml
apiVersion: argoproj.io/v1alpha1
kind: Rollout                              # Argo Rollouts: canary as a CRD
metadata: { name: api }
spec:
  replicas: 10
  strategy:
    canary:
      steps:
        - setWeight: 5
        - pause: { duration: 5m }          # analysis gates between steps
        - analysis: { templates: [ { templateName: error-rate } ] }
        - setWeight: 25
        - pause: { duration: 5m }
        - setWeight: 100
  selector: { matchLabels: { app: api } }
  template:
    metadata: { labels: { app: api } }
    spec:
      containers: [ { name: api, image: registry.example.com/api:1.4.2 } ]
```

Flow: CI builds + pushes image → CI bumps the tag in the **manifests repo** → ArgoCD syncs → Rollout ramps 5% → analysis (error rate, p99) passes → 100%. Promotion between environments is a PR; rollback is a revert.


## 9. Quality & Security Gates — SonarQube, Trivy, SAST

```yaml
# SonarQube quality gate (configured in UI, enforced in CI)
#   New coverage            >= 80%
#   New duplicated lines    <  3%
#   New security hotspots   =  0  (reviewed)
#   New blocker/critical    =  0
# Fail the PR, not production: -Dsonar.qualitygate.wait=true
```

The shift-left stack, cheapest catch first: **lint/format** (pre-commit) → **SAST** (SonarQube, Semgrep — code patterns) → **dependency scanning** (Dependabot/Snyk — CVEs in libraries) → **image scanning** (Trivy) → **secrets scanning** (gitleaks, so no key ships in a commit) → **DAST** (ZAP against staging). Gates belong on *new* code ("no new blockers") — gating the entire legacy codebase at once just trains people to override the gate.

### Supply-chain integrity — SBOM, provenance and signatures

The scan stack answers "is this component known-bad?" It does not answer "is this the artifact we built, from the source we reviewed, by the builder we trust?" That is the supply-chain layer:

| Control | What it proves | Default implementation |
| :--- | :--- | :--- |
| **SBOM** | Every direct and transitive component in the artifact | Syft or Trivy producing SPDX/CycloneDX; [CISA's 2026 minimum-elements update](https://www.cisa.gov/sites/default/files/2026-07/2026_cisa_sbom_minimum_elements_508c.pdf) expects transitive coverage |
| **Provenance** | Which source, build definition, and builder produced the digest | [SLSA v1.2](https://slsa.dev/spec/v1.2) Build L0–L3, plus the Source track (L1–L4); generate it in CI, then **verify it** against the expected repository and builder identity |
| **Signature** | The artifact was signed by the identity it claims | [Sigstore/cosign](https://docs.sigstore.dev/) keyless signing by digest; verify with Kyverno or OPA Gatekeeper at admission |
| **Pipeline identity** | A compromised PR cannot mint release credentials | Short-lived OIDC tokens, least-privilege `GITHUB_TOKEN`, protected environments, and no secrets on fork builds |

- Pin third-party Actions to a **full commit SHA**, not a movable tag; review workflow changes like production code.
- Treat the pipeline as privileged infrastructure: isolate untrusted PR builds, separate build from release, and log who changed what. The [OWASP Top 10 CI/CD Security Risks](https://owasp.org/projects/top-10-cicd-security-risks) names poisoned pipeline execution and improper artifact-integrity validation as core risks.
- An SBOM or provenance file that nobody verifies is storage, not assurance. Make verification failure block, quarantine, or require a documented exception.

## 10. Infrastructure as Code — Terraform

```hcl
resource "aws_eks_cluster" "main" {
  name     = "prod-cluster"
  role_arn = aws_iam_role.eks.arn
  vpc_config { subnet_ids = var.subnet_ids }
}

resource "kubernetes_deployment" "api" {
  metadata { name = "api" }
  spec {
    replicas = 3
    selector { match_labels = { app = "api" } }
    template {
      metadata { labels = { app = "api" } }
      spec {
        container {
          image = "registry.example.com/api:1.4.2"
          name  = "api"
        }
      }
    }
  }
}
```

`terraform plan` is the review artifact — every PR shows the exact infra diff before it happens. **State** is the one foot-gun: keep it remote (S3 + DynamoDB locking, or Terraform Cloud), never edit by hand, and split state per environment/component so a bad apply can't nuke everything. Terraform provisions the *platform* (VPC, EKS/GKE/AKS, RDS); Kubernetes manifests (or Helm/Kustomize) run *on* it; ArgoCD reconciles those — three clean layers, no overlap. Modern alternates: Pulumi (real languages), OpenTofu (open-source Terraform fork), Crossplane (infra as Kubernetes CRDs).

## 11. Observability — Prometheus, Grafana, Loki, OpenTelemetry

```yaml
# ServiceMonitor (Prometheus Operator): scrape /metrics every 15s
apiVersion: monitoring.coreos.com/v1
kind: ServiceMonitor
metadata: { name: api }
spec:
  selector: { matchLabels: { app: api } }
  endpoints: [{ port: metrics, interval: 15s }]
```

The three stable signals, concretely: **metrics** (Prometheus — cheap to store, great for alerting: RED rates: *rate*, *errors*, *duration* per service), **logs** (Loki — label-indexed, queries like `app="api" | json | level="error"`), **traces** (OpenTelemetry → Tempo/Jaeger — the *why is p99 bad* answer across service hops). Grafana stitches all three into one pane. Alert on **symptoms users feel** (SLO burn rate, §45), never on causes alone ("CPU > 90%" pages nobody).

**What to measure first.** The **four golden signals** for a user-facing service are latency (p50/p95/p99), traffic (requests per second), errors (rate and type) and saturation (queue depth, CPU, memory, threads). For resources, use the **USE** method: utilisation, saturation and errors. Add queue depth and cache hit rate where they decide the user outcome.

**Profiles (Alpha) and eBPF** are covered in the observability pipeline guide — OTel Profiles status, OBI, Cilium Hubble/Tetragon, and caveats. See [Profiles and eBPF](system-design-observability-pipeline.md#profiles-and-ebpf--the-fourth-signal-still-alpha).

## 12. SRE Practice — SLOs, Error Budgets, Postmortems

- **SLI** the measurement (p99 latency, success rate); **SLO** the target (99.9%); **error budget** the allowed failure (0.1% = 43 min/month).
- Burn-rate alerting: page when 5% of the 30-day budget burns in 1h (fast) *or* 10% in 6h (slow) — no static thresholds.
- Budget spent → feature work pauses, reliability work takes priority: the budget converts "reliability vs velocity" arguments into arithmetic.
- **Blameless postmortems**: timeline, root cause (5 whys), action items with owners and dates; punish the same root cause twice, never the human once.
- **Runbooks and on-call**: every alert links to a short step-by-step runbook, an owner and a way to roll back or disable the feature. Review the runbook after every use; an alert with no action is noise.
- **Chaos engineering**: state the steady-state metric, inject one failure in a controlled scope (kill a pod, add latency, drop a dependency, expire a certificate), verify detection and recovery, then stop. Start in staging; in production use a small blast radius and an abort switch.

## 13. The Golden Pipeline (Reference Flow)

```text
PR opened ──▶ lint+unit+SAST (SonarQube gate) ──▶ build image ──▶ SBOM + Trivy scan ──▶ sign (cosign)
   ──▶ push by digest ──▶ verify signature/provenance at admission ──▶ bump digest in GitOps repo
   ──▶ ArgoCD syncs ──▶ canary 5% (analysis: error rate, p99) ──▶ 25% ──▶ 100%
   ──▶ rollback path at every step: kubectl rollout undo / git revert / halt ramp
```

Every gate answers one question: *what is the cheapest place this defect could have been caught?* Shift it left one more step.

## 14. DevOps in This Repo's Designs

| Design doc | Where the DevOps tooling appears |
| :--- | :--- |
| `system-design-code-deployment.md` | The CI/CD pipeline *is* the design: blue-green/canary (§47 concepts), artifact stores, rollback |
| `system-design-pastebin.md` + file storage | Object storage (cloud.md tiers), CDN, lifecycle rules |
| `system-design-serverless.md` | FaaS runtime, cold starts, scale-to-zero — k8s-alternative compute |
| `system-design-online-judge.md` | Sandboxed pods per submission — k8s as the isolation + queueing substrate |
| `cloud.md` | The AWS/GCP/Azure service mapping: EKS/GKE/AKS, registries, managed CI |
| interview-qa.md §79 | The failure vocabulary (OOMKilled, CrashLoopBackOff, PDBs) in battle dress |

## 15. Key Takeaways

- **Declarative beats imperative**: YAML in Git + a reconciler (GitOps) — the cluster converges to what you declared, drift included.
- **Requests/limits are the lease agreement**: requests schedule, limits cap; getting them right is 80% of "why is my cluster unhappy".
- **Probes are policy, not decoration**: readiness = traffic, liveness = restart, startup = boot budget. Wrong probe, wrong recovery.
- **Gates on new code**: SonarQube/Trivy/gitleaks fail PRs, not 3 a.m.; legacy gets a burn-down plan, not a wall.
- **Canary everything user-facing**: progressive delivery + automated analysis turns bad releases into 5% 10-minute stories.
- **Observability is a design input, not an afterthought**: metrics/logs/traces designed in from day one (§38 tracing, §45 SLOs).


## 16. Version Matrix (verified 20 December 2026)

Pin your mental model to current releases — "which version?" is a real interview question, and stale versions in a design doc are a red flag. This is an upstream snapshot, not a blanket upgrade recommendation; verify provider channels and compatibility before quoting.

| Tool | Latest stable (Dec 2026) | What changed recently |
| :--- | :--- | :--- |
| Kubernetes | [**1.38.0**](https://github.com/kubernetes/kubernetes/releases/tag/v1.38.0) (16 Dec) | Pod-level resource requests/limits (with in-place resize) and DRA partitionable devices graduate to Stable; see [1.38 release notes](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/) |
| Docker Engine | [**29.10.2**](https://docs.docker.com/engine/release-notes/29/) (10 Dec) | Fixes Windows junction handling; hybrid post-quantum TLS key exchange is on by default for CLI connections |
| Redis | [**8.12.2**](https://github.com/redis/redis/releases/tag/8.12.2) (8 Dec) | Security fixes for Sentinel configuration injection and a Lua debugger issue; 8.12 adds compressed bitmaps, set-member expiry, `BLESS`, SQ8 HNSW vectors |
| Apache Kafka | [**4.4.0**](https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/) (22 Oct) | Still current: share-group DLQs, Kafka Streams transactional state stores, optional async bootstrap DNS resolution |
| PostgreSQL | [**19.0**](https://www.postgresql.org/docs/release/19.0/) (19 Nov) | `REPACK (CONCURRENTLY)`, `pg_plan_advice`, read-your-writes on standbys (`WAIT FOR LSN`), logical replication start without restart; latest 18.x minor is 18.7 (12 Nov) |
| MongoDB | [**9.0.9**](https://www.mongodb.com/docs/manual/release-notes/9.0/) (8 Dec) | Security/reliability fixes; 9.0 adds per-operation memory bounds, a multi-document transaction cap, and prefix/suffix/substring Queryable Encryption |
| Elasticsearch | [**9.6.0**](https://www.elastic.co/docs/release-notes/elasticsearch#elasticsearch-9.6.0-release-notes) (7 Dec) | ES\|QL `FIELD_EXTRACT`/`HIGHLIGHT`/`LIMIT BY` GA, S3 data federation (technical preview), kNN post-filtering; 9.5.8 patch also out (15 Dec) |
| RabbitMQ | [**4.4.2**](https://github.com/rabbitmq/rabbitmq-server/releases/tag/v4.4.2) (7 Dec per official release info) | Fixes stale metadata after concurrent auto-delete exchange/binding; 4.4 adds delayed/deferred quorum-queue messages, AZ-aware placement, native STOMP |
| Argo CD | [**3.6.7**](https://github.com/argoproj/argo-cd/releases/tag/v3.6.7) (15 Dec) | Fixes forwarding of client-supplied Argo CD headers and a `PodLogs` stack overflow on cyclic parent references |
| Terraform | [**1.17.3**](https://github.com/hashicorp/terraform/releases/tag/v1.17.3) (2 Dec) | 1.17 line added provider-requirement variables/locals, `-minimal-refresh` and Terraform Policy GA; current patch updates dependencies and Go |
| Prometheus | [**3.17.0**](https://github.com/prometheus/prometheus/releases/tag/v3.17.0) (10 Dec) | Fixes an open redirect in the `/graph` compatibility redirect and updates dependencies for security fixes; 3.13.x is maintained LTS |
| Grafana | [**13.4.0**](https://github.com/grafana/grafana/releases/tag/v13.4.0) (8 Dec) | Alerting threshold-expression fingerprint handling and a CVE-2026-88965 fix; see release notes for details |
| Grafana Loki | [**3.7.11**](https://github.com/grafana/loki/releases/tag/v3.7.11) (27 Nov) | Fixes a file-descriptor leak after partial compaction failure and frontend stream handling |
| OpenTelemetry Collector | [**0.167.0**](https://github.com/open-telemetry/opentelemetry-collector/releases/tag/v0.167.0) (9 Dec) | Adds an optional zPages support-bundle endpoint and HTTP client response-body size limits; Collector version is not the SDK version |
| Trivy | [**0.77.0**](https://github.com/aquasecurity/trivy/releases/tag/v0.77.0) (1 Dec) | Fixes Alpine fuzzy-version dependency preservation and adds Bun workspace dependency edges |
| SonarQube Community Build | [**26.12.0.136340**](https://community.sonarsource.com/t/sonarqube-community-build-26-12-0-136340-released/192653) (8 Dec) | Scanner CLI auto-configuration for Python, JS/TS, Maven and Gradle; `NOSONAR` in Dockerfiles and Terraform heredocs |

*Version snapshot checked 20 Dec 2026 against linked official release/download pages. “Latest” is not a compatibility recommendation: pin exact versions in production, follow each project’s support policy, validate plugins/operators/managed-service channels, and stage upgrades with rollback and schema compatibility in mind. GitHub Actions examples pin the verified releases `actions/checkout@v7.0.1` and `actions/setup-node@v7.2.0`; see [checkout releases](https://github.com/actions/checkout/releases) and [setup-node releases](https://github.com/actions/setup-node/releases) before updating.*

## Related System Design Documents

- [Code Deployment System (CI/CD)](system-design-code-deployment.md) — the pipeline these tools build
- [Serverless Platform (Lambda-style)](system-design-serverless.md) — deployment units and cold starts
- [Distributed Lock Manager](system-design-distributed-lock-manager.md) — leases and fencing tokens for safe rollouts
- [Alerting & Monitoring (Prometheus)](system-design-alerting.md) — SLOs, error budgets, and paging
- [Online Judge](system-design-online-judge.md) — sandboxed execution as a deployment pattern
- [Notification System](system-design-notification-system.md) — deploy and degrade notifications, on-call routing
- [Observability Pipeline](system-design-observability-pipeline.md) — the telemetry backbone behind every deploy gate and SLO
- [A/B Experimentation Platform](system-design-ab-testing.md) — release experiments gated by guardrails and auto-rollback

## 17. Production Tool Stack & Basic-to-Advanced Ladder

**Ladder — from container to production platform**

| Level | What you should be able to do | Start with |
| :--- | :--- | :--- |
| **Basic** | Run a container, write a Deployment and Service, set requests and limits, expose an app | §1–§2 |
| **Intermediate** | Add probes, ConfigMaps, Secrets, RBAC, Gateway API, CI/CD and GitOps | §3–§8 |
| **Advanced** | Add supply-chain gates, IaC reviews, observability, SLOs, autoscaling and progressive delivery | §9–§13 |
| **Production** | Run multi-env promotion, secret rotation, on-call, DR, cost controls and incident playbooks | §11–§12 |

**Production tool stack**

| Layer | Tools | Use it for |
| :--- | :--- | :--- |
| **Containers and runtime** | Docker/BuildKit, containerd, Podman | Reproducible images; keep images small and signed |
| **Kubernetes and delivery** | Kubernetes, Helm, Kustomize, ArgoCD/Flux, Argo Rollouts/Flagger, Gateway API, Envoy/Istio/Linkerd | Packaging, GitOps, canaries and traffic shifting |
| **Autoscaling and capacity** | HPA, VPA, KEDA, Karpenter/Cluster Autoscaler, Goldilocks, OpenCost/Kubecost | Scale on CPU, queue depth or events; right-size and control cost |
| **CI and security** | GitHub Actions, GitLab CI, Jenkins, SonarQube, Trivy/Grype, Syft, cosign, Checkov/tfsec, OPA/Kyverno | Test, scan, sign and admit trusted artifacts |
| **Config and secrets** | ConfigMaps, External Secrets Operator, Vault, cloud KMS/Secrets Manager, cert-manager, sealed-secrets | No secrets in git; rotate credentials and certificates |
| **IaC** | Terraform/OpenTofu, Terragrunt, Pulumi, Crossplane, Atlantis | Reviewable, locked remote state and repeatable environments |
| **Observability** | Prometheus, Grafana, Loki, Tempo/Jaeger, OpenTelemetry Collector, Cilium Hubble, Pyroscope/Parca, Alertmanager, PagerDuty | Metrics, logs, traces, profiles and alerts that route to an owner |
| **Reliability** | SLOs and error budgets, Chaos Mesh/Litmus, k6/Locust, Velero, postmortem templates | Load tests, failure drills, backups and recovery |
| **Platform and developer experience** | Backstage, Port, Cortex, Crossplane, golden-path templates | Service catalog and self-service environments |
| **Managed options** | EKS/GKE/AKS, Cloud Run/ECS, GitHub/GitLab managed runners | Less control-plane work |

**Production checks:** pinned image digests; requests set and HPA tested; PDB and revision history set; probes honest; secrets external and rotated; backup and restore tested; SLO alerts to a named owner; canary plus rollback tested; cost and capacity reviews; incident runbook and on-call rotation.

---

## 18. Hidden Tips & Tricks

**1. `revisionHistoryLimit: 0` deletes your panic button.** `kubectl rollout undo` works because old ReplicaSets exist. Zero-history "clean" clusters roll back by re-deploying old YAML from memory.

**2. Requests schedule; limits throttle.** A pod with tiny requests and huge limits still gets starved at node pressure — the scheduler only sees requests. Sizing limits high and requests low "to be safe" produces exactly the noisy-neighbor p99 you were avoiding.

**3. ConfigMap env-vars don't update — mounted files do (eventually).** Env-backed config requires a rollout to change; volume-mounted ConfigMaps refresh on kubelet sync (~1 min) *if the app re-reads the file*. "I updated the ConfigMap" is not "the pods changed".

**4. `:latest` + `IfNotPresent` = the node runs the old image forever.** The pull policy sees the tag cached and skips — "works on the new node, stale on the old one" is the classic ghost deploy. Immutable tags + digest pinning kill the whole class.

**5. HPA floors and PDB ceilings are real constraints.** HPA never scales below minReplicas (idle money, by design); the cluster autoscaler won't remove a node holding a PDB-protected pod — a mis-set PDB quietly pins dead capacity.

**6. `maxUnavailable: 0` costs 2× memory *during* every rollout.** Zero-downtime rolling updates surge one extra replica per deployment — 50 deployments rolling simultaneously after a CVE = capacity incident. Stage rollouts or budget surge capacity.

## 19. Do's & Don'ts

| ✅ Do | ❌ Don't |
| :--- | :--- |
| Set requests on every pod; right-size with VPA in staging | Don't ship BestEffort pods or requests=limits everywhere blindly |
| Pin immutable image tags (or digests) | Don't deploy `:latest` — ghost deploys are guaranteed |
| Keep `revisionHistoryLimit` ≥ 5 so `rollout undo` works | Don't zero the history for a "clean" cluster and lose the panic button |
| Probe readiness honestly (dependencies), liveness narrowly (wedged process) | Don't probe the database in liveness — a DB blip restarts the whole fleet |
| Gate deploys with canary analysis + quality gates (Sonar/Trivy) | Don't push straight to prod because "it worked on my machine" |
| Manage infra with Terraform plan reviews + remote state locking | Don't `terraform apply` from a laptop with local state at 2 a.m. |

---

<p align="right"><a href="#top">↑ Back to top</a></p>
