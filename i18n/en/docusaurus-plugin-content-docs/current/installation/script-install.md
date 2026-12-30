---
id: script-install
title: Local Script Installation
sidebar_position: 3
---

# Local Script Installation

`deploy/install.sh` runs on your machine and installs K8s Sentinel, Tetragon and Trivy Operator into the cluster with the local `kubectl` and Helm. It installs the manifests in your clone, so it is the method for a pinned version or a modified manifest.

:::note[Prerequisites]
- `bash`, `git` and `kubectl` on your machine, with cluster-admin permissions for `kubectl`
- Internet access from both your machine and the cluster (for a cluster without it, use the [Offline Installation](./offline-install.md))
:::

---

## Step 1: Get the Source

```bash
git clone https://github.com/cooloo9871/K8s_Sentinel.git
cd K8s_Sentinel
git checkout <version>
```

`<version>` is the release tag to install, for example `v0.100.0`.

---

## Step 2: Pin the Image Version

The image tag in `deploy/sentinel.yaml` is `latest`. Change it to the same release tag, so that what is deployed does not change when a new release is published:

```bash
sed -i 's|ghcr.io/cooloo9871/sentinel:latest|ghcr.io/cooloo9871/sentinel:<version>|' deploy/sentinel.yaml
grep 'image:' deploy/sentinel.yaml
```

---

## Step 3: Run the Installation Script

```bash
bash deploy/install.sh
```

The script runs the following flow:

1. **Prepare Helm** - When Helm is needed to install Tetragon or Trivy Operator and `helm` is not found locally, the script downloads the latest stable release into a temp directory for its own use (nothing is installed system-wide; cleaned up when the script exits)
2. **kubectl apply the K8s Sentinel manifest** - Creates the required Namespace, ServiceAccount, ClusterRole, ClusterRoleBinding, Deployment, and Service resources. It comes before Tetragon, which is installed into the namespace it makes
3. **Deploy Tetragon** - Skipped when a Tetragon DaemonSet already exists in any namespace; otherwise installed from the official Cilium Helm Chart into `sentinel-system` as a Helm release with `hostNetwork=false` and `tetragon.grpc.address=0.0.0.0:54321`. Whether or not Tetragon was installed just now, the script applies `tetragon-grpc-policy.yaml` so that only K8s Sentinel can reach the gRPC port (see [Installing Tetragon](./tetragon-install.md) for the reason)
4. **Deploy Trivy Operator** - Skipped when a Trivy Operator Deployment already exists in any namespace of the cluster; otherwise installed into `sentinel-system` with `helm install`, using `deploy/trivy-operator-values.yaml` (see [Installing Trivy Operator](./trivy-operator.md)). When the existing Trivy Operator is in `sentinel-system` and has no Trivy config file, the installer writes only the setting that switches off the version check and usage data and leaves everything else as it is, see [What Trivy Contacts Reference](./trivy-network.md)

The script also makes the token of the audit webhook and stores it in the Secret `sentinel-audit-webhook`. For the steps that send the API server's audit log to K8s Sentinel, see [Wiring Up the API Server Audit Log](./audit-webhook.md).

On a cluster without Cilium there is one more step: `deploy/flow-agent.yaml` is applied to install the flow agents (skipped where Cilium is found), see [Clusters Without Cilium](./without-cilium.md).

The script prints progress messages for each phase:

| Output Phase | Description |
|---|---|
| `[helm] not found, downloading to temp dir...` | Helm is not installed locally, so it is downloaded to a temp directory (only appears when needed) |
| `[tetragon] already installed, skipping` | Tetragon already exists in the cluster, skipped |
| `[tetragon] not found, installing latest version...` | Deploying Tetragon and waiting for the DaemonSet to become ready; prints `[tetragon] ready` when done |
| `[sentinel] applying manifests...` | Applying K8s Sentinel Kubernetes resources and waiting for the Deployment to become ready |
| `[trivy-operator] already installed, skipping` | Trivy Operator already exists in the cluster, skipped |
| `[trivy-operator] not found, installing latest version...` | Installing Trivy Operator and waiting for the Deployment to become ready; prints `[trivy-operator] ready` when done |
| `Done. Access via:` | All steps completed |

---

## Step 4: Verify Deployment Status

```bash
kubectl get all -n sentinel-system
```

**Expected result:**

- Pod status is `Running`
- Service type is `ClusterIP` with an internal IP assigned

```
NAME                                     READY   STATUS    RESTARTS   AGE
pod/sentinel-7d9f8b6c4-xxxxx            1/1     Running   0          2m

NAME                   TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)    AGE
service/sentinel       ClusterIP   10.96.123.45    <none>        80/TCP     2m

NAME                        READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/sentinel    1/1     1            1           2m
```

If the Pod does not reach `Running` state, check for detailed error messages:

```bash
kubectl describe pod -n sentinel-system
kubectl logs -n sentinel-system deployment/sentinel
```

---

:::info[Persistent storage]
The bundled deployment uses `emptyDir`, so accounts, rules and event data reset when the Pod restarts. Continue with [Persistent Storage (PV / PVC)](./persistent-storage.md).
:::
