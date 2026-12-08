# Kubernetes manifests — SUTech Course Notice Board

Manifests for **deployment model 3 (Kubernetes on Minikube)**. The full step-by-step guide,
architecture and troubleshooting are in [`docs/03-kubernetes-deployment.md`](../docs/03-kubernetes-deployment.md).

## Layout

```
k8s/
├── kustomization.yaml        # kubectl apply -k k8s/   (everything except the Secret)
├── 00-namespace.yaml         # namespace "sutech"
├── 01-configmap.yaml         # non-secret settings (DB host, ports, seed e-mails, ...)
├── secret.example.yaml       # TEMPLATE ONLY - placeholders, not applied by kustomize
├── postgres/
│   ├── pvc.yaml              # 1Gi PersistentVolumeClaim (never delete)
│   ├── deployment.yaml       # 1 replica, strategy Recreate, pg_isready probes
│   └── service.yaml          # ClusterIP "sutech-postgres:5432" (internal only)
├── backend/
│   ├── deployment.yaml       # 2 replicas, startup/readiness/liveness probes, limits
│   └── service.yaml          # ClusterIP "sutech-backend:3000" (internal only)
└── frontend/
    ├── deployment.yaml       # 2 replicas, Nginx proxies /api -> sutech-backend
    └── service.yaml          # NodePort 30080 (entry point)
```

## Resource summary

| Object | Name | Notes |
|---|---|---|
| Namespace | `sutech` | All objects live here |
| ConfigMap | `sutech-config` | `DB_HOST=sutech-postgres`, `BACKEND_HOST=sutech-backend.sutech.svc.cluster.local`, retry budget, demo e-mails |
| Secret | `sutech-secrets` | `POSTGRES_PASSWORD`, `JWT_SECRET`, `SEED_INSTRUCTOR_PASSWORD`, `SEED_STUDENT_PASSWORD` — **created with kubectl, never committed** |
| PVC | `sutech-postgres-data` | 1Gi RWO, default StorageClass |
| Deployment | `sutech-postgres` | `postgres:16-alpine`, **1 replica** (stateful — not scaled) |
| Deployment | `sutech-backend` | `sutech-notice-board-backend:1.0.0`, **2 replicas**, scalable to 4 |
| Deployment | `sutech-frontend` | `sutech-notice-board-frontend:1.0.0`, **2 replicas** |
| Service | `sutech-postgres` | ClusterIP 5432 |
| Service | `sutech-backend` | ClusterIP 3000 |
| Service | `sutech-frontend` | NodePort 80 → 8080, nodePort **30080** |

Images are built **inside Minikube** and use `imagePullPolicy: Never`, so no registry is needed.

## Quick start

```bash
minikube start --driver=docker
minikube image build -t sutech-notice-board-backend:1.0.0  -f Dockerfile <absolute-path>/backend
minikube image build -t sutech-notice-board-frontend:1.0.0 -f Dockerfile <absolute-path>/frontend

kubectl apply -f k8s/00-namespace.yaml
kubectl create secret generic sutech-secrets -n sutech \
  --from-literal=POSTGRES_PASSWORD='<strong-password>' \
  --from-literal=JWT_SECRET='<32+ random characters>' \
  --from-literal=SEED_INSTRUCTOR_PASSWORD='<demo-password>' \
  --from-literal=SEED_STUDENT_PASSWORD='<demo-password>'
kubectl apply -k k8s/

kubectl get pods -n sutech -w
minikube service sutech-frontend -n sutech --url
```

## Scaling

```bash
kubectl scale deployment sutech-backend -n sutech --replicas=4
kubectl get pods -n sutech -l app.kubernetes.io/name=sutech-backend
kubectl scale deployment sutech-backend -n sutech --replicas=2
```

## Safety rules

- **Never** run `kubectl delete pvc sutech-postgres-data` or `kubectl delete namespace sutech`
  unless you intend to erase every announcement and account.
- Do not scale `sutech-postgres` above 1 replica — it is a single stateful database.
- Never commit a filled-in Secret. `k8s/secret.yaml` and `k8s/*.secret.yaml` are git-ignored.
