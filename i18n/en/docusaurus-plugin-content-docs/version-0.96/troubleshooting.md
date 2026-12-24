---
id: troubleshooting
title: Troubleshooting
sidebar_position: 18
---

## Quick Diagnosis Flow

```mermaid
flowchart TD
    A[UI not loading] --> B{Is port-forward\nrunning?}
    B -- No --> C[Re-run\nkubectl port-forward]
    B -- Yes --> D{Check Pod status\nkubectl get pods}
    D -- Abnormal --> E{Check Service\nkubectl get svc}
    E --> F[Check RBAC and\nServiceAccount config]
    F --> Z1[Resolved]
    D -- Normal --> Z1

    G[Login failed] --> H{Are credentials\ncorrect?}
    H -- Forgotten --> I[Reset users.json\nsee steps below]
    I --> Z2[Resolved]
    H -- Confirmed correct --> Z2

    J[Policy not taking effect] --> K{Is Tetragon Agent\nrunning normally?}
    K -- No --> L[Fix Tetragon\nDaemonSet]
    K -- Yes --> M{Is mode set to\nProtect?}
    M -- Monitoring --> N[Switch the policy's\nMode to Protect]
    N --> O{Verify Policy\nformat is correct}
    O --> Z3[Resolved]
    M -- Already Protect --> O
    L --> Z3
```

## Common Issues

| Symptom | Possible Cause | Solution |
|----------|----------|----------|
| UI not loading (connection refused) | `port-forward` not running or interrupted | Re-run `kubectl port-forward -n sentinel-system svc/sentinel 8080:80` |
| Login failed (wrong credentials) | Default account has been changed or forgotten | Reset `users.json` (see steps below) |
| An Active Directory account cannot sign in, or Test under "Settings → Active Directory" shows an error | Depends on the message | See [Troubleshooting Active Directory Sign-In](./features/active-directory-troubleshooting.md) |
| Policy has no effect after applying | Mode is Monitoring (not Protect) | Switch the policy's Mode to Protect on the Tracing Policy list (Protect is turned on one policy at a time, see [Execution Mode](./features/execution-mode.md)) |
| A policy in the Tracing Policy list is marked **Not active** | Tetragon did not load it, most often because the cluster is past the limit of 127 Tracing Policies | Hover over the mark for the reason. Past the limit, delete the policies you do not need, then **delete that policy and create it again**, see [Not active](./features/tracing-policy.md#not-active) |
| No data in Behavior Discovery | Tetragon Agent not running normally | Check `tetragon` DaemonSet status (see steps below) |
| Network Topology is missing connections of pods on some nodes, and the Dashboard, Event Sources or Network Topology says `Hubble Relay cannot reach <node>` | The Cilium agent on that node is not running, or the node firewall does not open TCP 4244, so Hubble Relay cannot read that node's flows | Open 4244 on every node, see [Open the Ports Between the Nodes](./installation/cilium-install.md#open-the-ports-between-the-nodes) |
| A quarantined pod can still be reached from the node it runs on | Expected: quarantine lets that one node through so the kubelet's probes arrive | Test from another node, another pod or outside the cluster, see [The Pod's Own Node Still Reaches It](./features/quarantine.md#the-pods-own-node-still-reaches-it) |
| The Quarantine Status says **Not isolated** | Cilium did not apply the quarantine within a minute, or the pod is on the host network | Check the Cilium agent on the pod's node, see [Quarantine Status](./features/quarantine.md#quarantine-status) |
| Security Events page is empty | No TracingPolicy created, or a Tetragon event stream is down | Check "Cluster → Event Sources" first: every node should show Ingestion `Connected` (on `Stream Down`, check the Tetragon gRPC bind and network), then confirm a TracingPolicy exists |
| The Vulnerabilities page shows `Trivy Operator was not found in this cluster.` | Trivy Operator is not installed yet (applying only `deploy/sentinel.yaml` does not install it) | Install it by following [Installing Trivy Operator](./installation/trivy-operator.md) |
| The Vulnerabilities page shows `Sentinel is not permitted to read vulnerability reports.` | The ClusterRole lacks the `vulnerabilityreports` read rule | Re-apply `deploy/sentinel.yaml` |
| Workloads stay at `partial` or `Not scanned` | Trivy Operator was installed with older values and has no shared Trivy server, so the scan containers compete for the cache lock (`cache may be in use by another process`); or the scan timed out | Run `helm upgrade` with the current `deploy/trivy-operator-values.yaml`, then `rollout restart deployment/trivy-operator` (see [Installing Trivy Operator](./installation/trivy-operator.md)) |
| Results of a scan that just finished do not appear | The scan report summaries are cached for 5 minutes | Click **Refresh** on the Vulnerabilities page |
| Registry scans fail with a permission error | The Role `sentinel-registry-scan` in `sentinel-system` is missing | Re-apply `deploy/sentinel.yaml` |
| A change is refused and the console says the data volume is full (HTTP `507`) | Less than 64 MiB is free on the data volume, or the volume is read-only | See [Changes Are Refused (HTTP 507)](#changes-are-refused-http-507) below |
| A change is refused (HTTP `429`) and the Audit Log page shows a warning | The amount written to the Audit Log has reached its limit | Wait a few minutes, see [Limits on What Is Written](./features/audit-log.md#limits-on-what-is-written) |
| "**Export CSV**" shows a message and downloads no file | No export place is free: 1 at a time for each account, 4 for all accounts together | Click it again once the running export has finished |
| Pod startup failed (CrashLoopBackOff) | ServiceAccount cannot connect to cluster or RBAC misconfiguration | Verify ServiceAccount and ClusterRoleBinding are configured correctly |

## Changes Are Refused (HTTP 507)

With less than 64 MiB free on the data volume, K8s Sentinel refuses changes until space is freed. Signing in, every read and the Audit Log page are not affected, see [The Data Volume Is Full](./limits-reference.md#the-data-volume-is-full).

1. At the top right of "**Settings → Audit Log**", check how much the log takes and how much of the data volume is free.
2. Expand the PVC. The StorageClass has to allow expansion (`allowVolumeExpansion: true`); replace `<size>` with the new size:

   ```bash
   kubectl -n sentinel-system patch pvc sentinel-data \
     -p '{"spec":{"resources":{"requests":{"storage":"<size>"}}}}'
   ```

3. Send the refused change again. Once space is freed K8s Sentinel resumes by itself, without a restart.

When the StorageClass does not allow expansion, free space with these operations, which stay allowed while the data volume is full:

| Operation | Where |
|---|---|
| Lower the event caps and retention days | "Settings → Event Retention", see [Setting Event Retention](./features/event-retention.md) |
| Delete a registry and its scan results | "Vulnerabilities → Registries", see [Registry Scanning](./features/registry-scanning.md) |
| Clear the Behavior Discovery results | "Behavior Discovery", see [Behavior Discovery](./features/behavior-discovery.md) |
| Move the Audit Log files of closed days out of `audit/` | Where the data volume is stored, see [Archiving](./features/audit-log.md#archiving) |

## Reset Admin Password

If the admin password is forgotten, the fix depends on how storage is deployed:

**Without persistent storage (the default `emptyDir`)**: account data lives and dies with the Pod, so a restart recreates the default account:

```bash
kubectl -n sentinel-system rollout restart deployment sentinel
```

**With a PV / PVC mounted**: delete `users.json` from the volume, then restart. The K8s Sentinel container is a minimal single-binary image running with a read-only root filesystem, so `kubectl exec` may not be available; the reliable way is a temporary Pod mounting the same PVC to remove the file:

```bash
kubectl -n sentinel-system run cleanup --rm -it --restart=Never --image=busybox \
  --overrides='{"spec":{"containers":[{"name":"cleanup","image":"busybox","command":["rm","/data/users.json"],"volumeMounts":[{"name":"data","mountPath":"/data"}]}],"volumes":[{"name":"data","persistentVolumeClaim":{"claimName":"sentinel-data"}}]}}'

kubectl -n sentinel-system rollout restart deployment sentinel
```

Deleting `users.json` removes every account and the Session Timeout setting, the Active Directory accounts given access included. The Active Directory connection settings and group access in `directory.json` are not affected.

After the restart, sign in with the default `admin` / `admin`; the first-login flow will **force you to set a new password** (see [Sign In to K8s Sentinel](./login.md)).

## Check Tetragon Agent Status

```bash
kubectl get pods -n sentinel-system -l app.kubernetes.io/name=tetragon
kubectl logs -n sentinel-system -l app.kubernetes.io/name=tetragon --tail=50
```

Confirm all Tetragon Pods are in `Running` state and there are no `ERROR` or `FATAL` messages in the logs. If the DaemonSet Pod count is insufficient (not covering all nodes), check node taints and tolerations.

## View K8s Sentinel Logs

```bash
# View the last 100 lines of logs
kubectl logs -n sentinel-system deployment/sentinel --tail=100

# Follow logs in real time
kubectl logs -n sentinel-system deployment/sentinel -f
```

Logs contain API request records, JWT authentication errors, TracingPolicy operation results, and other information helpful for quickly pinpointing issues.

:::tip
When troubleshooting, first run the following command to check the overall status of all resources in the `sentinel-system` namespace:

```bash
kubectl get all -n sentinel-system
```

After confirming that the Deployment, ReplicaSet, Pod, and Service are all in a normal state, drill down into individual components as needed.
:::
