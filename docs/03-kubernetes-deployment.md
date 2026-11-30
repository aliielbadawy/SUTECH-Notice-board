# Deployment Model 3 — Kubernetes (Minikube)

**SUTech Course Notice Board · CET322 Introduction to Cloud Computing**

The same backend and frontend images used with Docker Compose run on a single-node Kubernetes
cluster (Minikube). Kubernetes adds **replicas, self-healing, rolling updates, health probes,
resource limits and horizontal scaling**. Only configuration differs — no application code
changes are required.

---

## 1. Architecture

```
 Windows host                                    Minikube node (Docker driver, 192.168.49.2)
 ─────────────                                   ─────────────────────────────────────────────────────────────
                                                 namespace: sutech
 Browser                                          ┌─────────────────────────────────────────────────────────┐
   │  minikube service … --url                    │  Service sutech-frontend (NodePort 30080 → 8080)          │
   │  or kubectl port-forward                     │          │ load-balanced                                 │
   └──────────────────────────────────────────────┼─▶ ┌─────────────────┐   ┌─────────────────┐              │
                                                  │   │ frontend pod 1  │   │ frontend pod 2  │  Nginx        │
                                                  │   │ / → React build │   │ /api → backend  │  (2 replicas) │
                                                  │   └────────┬────────┘   └────────┬────────┘              │
                                                  │            └──────────┬──────────┘                       │
                                                  │      sutech-backend.sutech.svc.cluster.local:3000        │
                                                  │  Service sutech-backend (ClusterIP)  ← kube-proxy LB     │
                                                  │   ┌──────────┐ ┌──────────┐ ┌ ─ ─ ─ ─ ┐ ┌ ─ ─ ─ ─ ┐     │
                                                  │   │backend 1 │ │backend 2 │  backend 3   backend 4      │
                                                  │   └────┬─────┘ └────┬─────┘ └ ─ ─ ─ ─ ┘ └ ─ ─ ─ ─ ┘     │
                                                  │        └─────┬──────┘   (2 replicas, scalable to 4)      │
                                                  │   Service sutech-postgres (ClusterIP :5432)              │
                                                  │   ┌───────────────────────────┐                          │
                                                  │   │ postgres pod (1 replica)  │──▶ PVC sutech-postgres-data│
                                                  │   └───────────────────────────┘    (1Gi, PV Retain)      │
                                                  │   ConfigMap sutech-config · Secret sutech-secrets        │
                                                  └─────────────────────────────────────────────────────────┘
```

| Component | Kind | Replicas | Exposure | Probes | Requests / limits |
|---|---|---|---|---|---|
| Frontend (Nginx) | Deployment + **NodePort** 30080 | 2 | Through Minikube | readiness + liveness `/healthz` | 50m/32Mi · 250m/128Mi |
| Backend (Express) | Deployment + ClusterIP 3000 | 2 → 4 | Internal only | startup `/api/health`, readiness `/api/health/db`, liveness `/api/health` | 100m/96Mi · 500m/256Mi |
| PostgreSQL 16 | Deployment (`Recreate`) + ClusterIP 5432 + PVC | **1** | Internal only | readiness + liveness `pg_isready` | 100m/256Mi · 1 CPU/512Mi |

How the pieces find each other — **Kubernetes DNS only, no IP addresses**:

- Backend → database: `DB_HOST=sutech-postgres` (ConfigMap).
- Frontend Nginx → backend: `BACKEND_HOST=sutech-backend.sutech.svc.cluster.local` (ConfigMap).
  The fully-qualified name is required because Nginx's runtime DNS resolver does not apply the
  pod's search domains. Nginx resolves it per request, so backend pods can come and go freely.
- Browser → application: the frontend Service (NodePort). The browser only ever calls
  relative `/api` URLs.

Design decisions:

- **Stateless backend** (JWT, no sessions) → any replica can serve any request; scaling needs no
  sticky sessions.
- **PostgreSQL is not scaled.** It is one stateful instance with a ReadWriteOnce volume;
  `strategy: Recreate` ensures the old pod releases the volume before a new one starts.
- **Readiness vs liveness.** Readiness (`/api/health/db`) removes a backend from the Service when
  it cannot reach the database; liveness (`/api/health`, tolerant ≈100 s) restarts only a hung
  process. A slow node therefore never causes restart storms.
- **Zero-downtime updates:** `maxUnavailable: 0`, `maxSurge: 1`, plus a 5 s `preStop` delay so
  kube-proxy stops routing to a pod before it begins its graceful SIGTERM shutdown.
- **Security:** non-root containers (backend uid 1000, Nginx uid 101), backend read-only root
  filesystem, all Linux capabilities dropped, no privilege escalation, secrets only in a Secret.
- **Local images:** built inside Minikube, `imagePullPolicy: Never` — no registry required.

## 2. Prerequisites and resources

| Tool | Version used in testing |
|---|---|
| Docker Desktop (WSL 2 backend) | 29.9.3 |
| Minikube | v1.39.0 (Docker driver, containerd runtime) |
| Kubernetes | v1.37.0 |
| kubectl | v1.36.1 |

Minikube profile used: **2 CPUs, 3 GiB RAM, 20 GB disk**. Docker Desktop must have more memory
than Minikube is given (here 3.49 GiB). On a machine with limited RAM, pause the Docker Compose
deployment while Minikube runs (`docker compose stop` — keeps containers and data).

Check resources:

```powershell
docker info | Select-String "CPUs|Total Memory"
minikube profile list
```

## 3. Start Minikube

```bash
minikube start --driver=docker           # first time: add  --cpus=2 --memory=3072
minikube status
kubectl get nodes
```

The default StorageClass (`standard`, hostPath provisioner) and the `storage-provisioner` addon
are enabled automatically.

## 4. Build the images inside Minikube

The runtime is **containerd**, so `minikube docker-env` cannot be used; build with Minikube's
own builder. On Windows pass an **absolute** context path (a relative path caused
`failed to read dockerfile` during testing):

```powershell
minikube image build -t sutech-notice-board-backend:1.0.0  -f Dockerfile (Resolve-Path .\backend).Path
minikube image build -t sutech-notice-board-frontend:1.0.0 -f Dockerfile (Resolve-Path .\frontend).Path
minikube image ls | Select-String sutech
```

Use a new tag (e.g. `1.0.1`) for every rebuild and update the image in the Deployment, so
Kubernetes rolls out the new version.

## 5. Create the Secret (never committed)

```powershell
kubectl apply -f k8s/00-namespace.yaml

kubectl create secret generic sutech-secrets -n sutech `
  --from-literal=POSTGRES_PASSWORD='<strong-random-password>' `
  --from-literal=JWT_SECRET='<at-least-32-random-characters>' `
  --from-literal=SEED_INSTRUCTOR_PASSWORD='<demo-instructor-password>' `
  --from-literal=SEED_STUDENT_PASSWORD='<demo-student-password>'
```

Generate random values with
`docker run --rm node:20-alpine node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
For the local course demo, the development-only demo passwords from `backend/README.md` may be
used for the two `SEED_*` keys. `k8s/secret.example.yaml` shows the structure; a filled-in copy
named `k8s/secret.yaml` is git-ignored.

## 6. Deploy

```bash
kubectl apply -k k8s/
kubectl rollout status deployment/sutech-postgres -n sutech
kubectl rollout status deployment/sutech-backend  -n sutech
kubectl rollout status deployment/sutech-frontend -n sutech
kubectl get all,pvc,configmap,secret -n sutech
```

Recommended once the PVC is bound — keep the database files even if the claim were deleted by
mistake:

```powershell
$pv = kubectl get pvc sutech-postgres-data -n sutech -o jsonpath="{.spec.volumeName}"
kubectl patch pv $pv -p '{\"spec\":{\"persistentVolumeReclaimPolicy\":\"Retain\"}}'
```

## 7. Access the website

With the Docker driver on Windows, the node IP (`192.168.49.2`) is not routable from the host.
Use one of:

```bash
# Option A - Minikube tunnel to the NodePort (keep this terminal open)
minikube service sutech-frontend -n sutech --url

# Option B - port-forward to the Service
kubectl port-forward -n sutech svc/sutech-frontend 8082:80
#   → http://localhost:8082
```

Health endpoints through the frontend: `/healthz`, `/api/health`, `/api/health/db`.

## 8. Scaling demonstration

```bash
kubectl scale deployment sutech-backend -n sutech --replicas=4
kubectl rollout status deployment/sutech-backend -n sutech
kubectl get pods -n sutech -l app.kubernetes.io/name=sutech-backend -o wide
```

Show that requests are spread across the replicas — every response of `/api/health` contains the
name of the pod that served it (`instance`):

```powershell
1..40 | ForEach-Object { (Invoke-RestMethod http://localhost:8082/api/health).instance } | Group-Object | Select-Object Count, Name
```

Scale back after the demonstration:

```bash
kubectl scale deployment sutech-backend -n sutech --replicas=2
```

## 9. Self-healing and persistence demonstrations

```bash
# A backend pod is deleted -> the Deployment creates a replacement; traffic continues on the other replica
kubectl delete pod -n sutech <sutech-backend-pod-name>
kubectl get pods -n sutech -w

# The backend process crashes -> kubelet restarts the container in place (RESTARTS increases)
kubectl exec -n sutech <sutech-backend-pod-name> -- kill 1

# The PostgreSQL pod is deleted -> a new pod mounts the SAME volume; all data is still there
kubectl delete pod -n sutech -l app.kubernetes.io/name=sutech-postgres
kubectl get pvc -n sutech
```

## 10. Logs and inspection

```bash
kubectl get pods -n sutech -o wide
kubectl describe pod -n sutech <pod>
kubectl logs -n sutech deploy/sutech-backend --tail=50
kubectl logs -n sutech -l app.kubernetes.io/name=sutech-backend --prefix --tail=20
kubectl get events -n sutech --sort-by=.lastTimestamp
kubectl exec -it -n sutech deploy/sutech-postgres -- psql -U sutech_app -d sutech_notice_board
```

## 11. Evidence checklist (for the course submission)

Capture a screenshot or terminal output of each item:

- [ ] `minikube status` and `kubectl get nodes`
- [ ] `minikube image ls | Select-String sutech` (local images)
- [ ] `kubectl get all,pvc,configmap,secret -n sutech` (all resources)
- [ ] `kubectl get pods -n sutech -o wide` with 2 backend + 2 frontend + 1 postgres Ready
- [ ] Website opened through `minikube service` / port-forward (login page, dashboards)
- [ ] Instructor creates and publishes an announcement; student reads it
- [ ] `kubectl scale … --replicas=4` and the four Ready backend pods
- [ ] `/api/health` instance distribution across the replicas
- [ ] Backend pod deleted → replacement pod created, site still working
- [ ] PostgreSQL pod deleted → new pod, same PVC, announcements still present
- [ ] `kubectl describe deployment sutech-backend -n sutech` (probes, limits, replicas)

## 12. Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `minikube image build`: `failed to read dockerfile` | Use an absolute context path and `-f Dockerfile` (Windows) |
| Pod status `ErrImageNeverPull` | Image not built inside Minikube or tag mismatch → `minikube image ls`, rebuild with the exact tag |
| Backend `CrashLoopBackOff`, log `database unreachable after N attempts` | PostgreSQL not ready yet (first volume provisioning / initdb). The ConfigMap allows 120 s; pods recover automatically. Check `kubectl get pods`, `kubectl logs deploy/sutech-postgres` |
| Pod `CreateContainerConfigError` | Secret `sutech-secrets` missing or key misspelled → section 5 |
| Postgres pod `Pending`, event `unbound PersistentVolumeClaim` | Storage provisioner still creating the volume; wait, or `minikube addons enable storage-provisioner` |
| Probe timeouts / restarts when the laptop is busy | Minikube node CPU-starved. Liveness is tolerant (≈100 s); give Minikube more CPU/RAM if possible |
| Website: "Unable to reach the server" (502) | No Ready backend → `kubectl get pods`, backend logs |
| Login fails with demo accounts | `SEED_DEMO_DATA` was false or passwords differ from the Secret used on first start (seeding never overwrites existing accounts) |

## 13. Stopping and cleanup (data-safe)

```bash
# Pause the whole cluster (all data kept):
minikube stop
minikube start --driver=docker

# Stop the application pods but keep the database volume:
kubectl scale deployment sutech-frontend sutech-backend sutech-postgres -n sutech --replicas=0

# ...and start them again later:
kubectl scale deployment sutech-postgres -n sutech --replicas=1
kubectl scale deployment sutech-backend sutech-frontend -n sutech --replicas=2

# Remove the application objects but KEEP the PVC, Secret and namespace:
kubectl delete -n sutech deployment/sutech-frontend deployment/sutech-backend deployment/sutech-postgres `
  service/sutech-frontend service/sutech-backend service/sutech-postgres
```

> ⚠️ **Data-destroying commands — only when you deliberately want to erase everything:**
> `kubectl delete pvc sutech-postgres-data -n sutech`, `kubectl delete namespace sutech`,
> `minikube delete`. With the PV set to `Retain`, the volume object survives a PVC deletion,
> but `minikube delete` removes the whole node including its disks.

## 14. Verification record

The results of the actual Minikube deployment test (resources, scaling, distribution,
resilience and persistence) are recorded in the Phase 4 report.
