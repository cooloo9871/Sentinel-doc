---
id: job-install
title: Kubernetes Job Installation
sidebar_position: 2
---

# Kubernetes Job Installation

## How It Works

A Kubernetes Job (`sentinel-installer`, in **`sentinel-system`**) performs the installation inside the cluster: no git, helm or anything else needed locally, only `kubectl`. The Job runs three steps in order:

1. **K8s Sentinel**: applies `deploy/sentinel.yaml` straight from GitHub (Namespace, RBAC, Deployment and Service in one file, no Kustomize), waiting for the Deployment to become ready. It comes first, since Tetragon is installed into the namespace it makes
2. **Tetragon**: skipped if a Tetragon DaemonSet already exists in any namespace; otherwise installed via Helm into `sentinel-system` with `tetragon.grpc.address=0.0.0.0:54321` (required for K8s Sentinel's event collection) and `tetragon.exportFilename=`, `export.mode=` (the agent's own event log switched off), waiting for the DaemonSet to become ready
   It also sets `hostNetwork=false` and applies `deploy/tetragon-grpc-policy.yaml`, so that only K8s Sentinel can reach the Tetragon gRPC port (see [Installing Tetragon](./tetragon-install.md) for the reason); this has no effect on a Tetragon that was already installed on the host network
3. **Trivy Operator**: skipped if a Trivy Operator Deployment already exists in any namespace of the cluster; otherwise installed via Helm into `sentinel-system` (release name `trivy-operator`) with `deploy/trivy-operator-values.yaml`. This step comes last, so even if it fails K8s Sentinel itself is already installed (see [Installing Trivy Operator](./trivy-operator.md)). When the existing Trivy Operator is in `sentinel-system` and has no Trivy config file, the installer writes only the setting that switches off the version check and usage data and leaves everything else as it is, see [What Trivy Contacts Reference](./trivy-network.md)

On a cluster without Cilium there is one more step: `deploy/flow-agent.yaml` is applied to install the flow agents (skipped where Cilium is found), see [Clusters Without Cilium](./without-cilium.md).

The whole procedure runs inside the cluster with no dependency on the local machine.

:::note[Prerequisites]
- The Job runs in-cluster and needs egress to `helm.cilium.io`, `raw.githubusercontent.com`, `aquasecurity.github.io` and `github.com`
- The installer runs with `cluster-admin` (needed to create the Namespace and ClusterRole); its ServiceAccount lives in `sentinel-system`
:::

---

## Step 1: Apply install-job.yaml

**Action**: create the installer Job straight from the source URL, no clone required

```bash
kubectl create namespace sentinel-system --save-config
kubectl apply -f https://raw.githubusercontent.com/cooloo9871/K8s_Sentinel/main/deploy/install-job.yaml
```

The Job runs in `sentinel-system`, which is why the namespace is made first. The namespace is deliberately not in the Job's file: `kubectl delete -f deploy/install-job.yaml` is how a failed Job is cleaned up, and with the namespace in the file it would delete K8s Sentinel and Tetragon with it.

The Job also makes the token of the audit webhook and stores it in the Secret `sentinel-audit-webhook`. For the steps that send the API server's audit log to K8s Sentinel, see [Wiring Up the API Server Audit Log](./audit-webhook.md).

The Job's pod runs as a non-root user with every capability dropped, no privilege escalation and the default seccomp profile. It needs nothing of the node: it talks to the API server and downloads charts.

**How it works**: this creates three resources, all in **`sentinel-system`**: the `sentinel-installer` ServiceAccount, a ClusterRoleBinding to `cluster-admin`, and the `sentinel-installer` Job. The Job starts a Pod that installs from inside the cluster, so the network environment is consistent and unaffected by local firewalls or proxies.

---

## Step 2: Follow the Progress and Confirm Completion

```bash
# Follow the installer log live
kubectl logs -n sentinel-system job/sentinel-installer -f

# Confirm the Job completed
kubectl get jobs -n sentinel-system
```

**How it works**: `COMPLETIONS` shows `1/1` once the Job succeeds. The log prints the three phases in order: `[1/3] Deploying K8s Sentinel`, `[2/3] Tetragon` and `[3/3] Trivy Operator`.

Expected output:

```
NAME                 COMPLETIONS   DURATION   AGE
sentinel-installer   1/1           45s        2m
```

:::note
The Job's Pod carries `ttlSecondsAfterFinished: 600`, so it is deleted automatically 10 minutes after completion and the log is no longer viewable after that. This is expected.
:::

---

## Step 3: Confirm K8s Sentinel Is Ready

K8s Sentinel itself and the installer Job are both in the **`sentinel-system`** namespace:

```bash
kubectl get pods -n sentinel-system
kubectl get svc -n sentinel-system
```

**Expected output**:

- The `sentinel-XXXX` Pod is `Running`
- When the installer Job installed Trivy Operator, you will also see the `trivy-operator` and `trivy-server` Pods; the batch of `scan-vulnerabilityreport-*` Pods that appears right after installation is the first scan pass, and they are removed automatically as they finish
- Service `sentinel` is created, showing a ClusterIP

```
NAME                        READY   STATUS    RESTARTS   AGE
sentinel-7d9f8b6c4-xxxxx    1/1     Running   0          3m

NAME            TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)    AGE
sentinel        ClusterIP   10.96.123.45    <none>        80/TCP     3m
```

If the Pod is `Pending` or `CrashLoopBackOff`, use `kubectl describe pod <pod-name> -n sentinel-system` to inspect the events.

---

:::note[The Job always installs what is on the main branch]
The Job fetches `deploy/sentinel.yaml` and `deploy/trivy-operator-values.yaml` from GitHub and does not read your local clone. To install a pinned version or edited manifests, use the [local script installation](./script-install.md) or apply the manifest directly.
:::

---

## Cleaning Up a Failed Installer Job

The installer Job **removes** its `cluster-admin` ClusterRoleBinding itself as its last step, so no ServiceAccount is left holding cluster-admin in `sentinel-system`; the Job itself is deleted ten minutes after it finishes. **A Job that failed keeps the binding so that it can retry**. When you are not going to retry, remove the binding and the ServiceAccount with the following command (this does not affect the installed K8s Sentinel):

```bash
kubectl delete -f https://raw.githubusercontent.com/cooloo9871/K8s_Sentinel/main/deploy/install-job.yaml
```

---

:::info[Persistent storage]
The bundled deployment uses `emptyDir`, so accounts, rules and event data reset when the Pod restarts. Continue with [Persistent Storage (PV / PVC)](./persistent-storage.md).
:::
