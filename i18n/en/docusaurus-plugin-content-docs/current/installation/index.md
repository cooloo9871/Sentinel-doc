---
id: index
title: Installation Overview
sidebar_position: 1
---

# Installation Overview

K8s Sentinel offers three installation methods. Choose the one that best fits your use case.

## Comparison

| Method | Use Case | Requirements | Advantages |
|---|---|---|---|
| **Kubernetes Job** | Production / CI pipelines | kubectl access | Automated, no manual steps |
| **Local Script (install.sh)** | Quick evaluation / development | bash + kubectl | Visible steps, easy to observe |
| **Offline Installation** | The cluster has no internet access | A private registry + kubectl | No Helm and no outbound access needed on the cluster side |

## Common Prerequisites

Regardless of installation method, confirm the following before starting:

- Kubernetes cluster is running (version 1.32+)
- `kubectl` is installed and configured with cluster-admin permissions
- Cilium is deployed with kube-proxy replacement and Hubble enabled (see [Installing and Configuring Cilium](./cilium-install.md))
- Tetragon is installed (see [Installing Tetragon](./tetragon-install.md))

Complete all checks in the [Prerequisites](../prerequisites.md) page before proceeding.

After installation:

- **For production, set up [Persistent Storage (PV / PVC)](./persistent-storage.md) first** - the default `emptyDir` wipes all accounts, rules and event data whenever the Pod restarts
- All three installation methods also install Trivy Operator; if you only apply `deploy/sentinel.yaml`, see [Installing Trivy Operator](./trivy-operator.md)
- If you plan to use the Admission Events feature, also complete [Wiring Up the API Server Audit Log](./audit-webhook.md)

## Recommendation

:::tip[Which method should I use?]
- **Production environments**: Use [Kubernetes Job Installation](./job-install.md). The Job runs inside the cluster, ensuring network consistency and making it easy to audit and integrate with automation.
- **Quick evaluation or development**: Use [Local Script Installation](./script-install.md). The script prints installation progress step by step, making it easy to observe and debug.
- **A cluster with no internet access**: Use [Offline Installation](./offline-install.md). Carry the images to a private registry first, then install from the offline bundle.
:::

## Upgrading to v0.94

Upgrading from v0.93 has no data migration, but `deploy/sentinel.yaml` has to be re-applied: since v0.94.2 the ClusterRole has two more read-only rules (`networks` of `config.openshift.io` and `servicecidrs` of `networking.k8s.io`). They let K8s Sentinel find the pod and Service address ranges on OpenShift and on a cluster that serves `ServiceCIDR` objects, so that `${PODCIDR}` and `${SVCCIDR}` fill in for a network policy. A cluster without those APIs is not affected. Upgrading from v0.94.2 or v0.94.3 to v0.94.4 needs only the new image.

- **The Network Topology can show the past**, see [Network Topology](../features/network-topology.md#looking-at-the-past). The history starts with the upgrade and is kept in `topology-history/` in the data directory: with the default `emptyDir` it is lost when the pod is replaced, every later upgrade included, so keeping days of it needs a [PersistentVolume](./persistent-storage.md)
- **Templates come in three kinds** (Tracing Policy, Admission Policy, Network Policy). The page is named Templates instead of Policy Templates and sits above Quarantine in the sidebar. Existing custom templates are filed by the `kind` of their YAML and need no change
- **A role's permission over Templates follows each kind of policy**: before, Templates went with Tracing Policy alone. After the upgrade, a role that views only Network Policy or Admission Policy sees the Templates page too, with the kinds it can view, see [Roles and Permissions](../features/roles.md)
- The search box of Vulnerabilities takes a vulnerability's ID
- **The Network Topology filters by direction and tells internal networks apart**: there is a new **Traffic** menu and a new **Settings → Internal Networks** page, see [Internal Networks](../features/internal-networks.md). The list is empty by default
- **The built-in DNS Visibility template** makes the Network Topology of a Cilium cluster show the names DNS lookups asked for, see [What a DNS Lookup Shows](../features/network-topology.md#what-a-dns-lookup-shows)
- **The past no longer draws every deleted pod by default**, only those a connection was refused to or from. `Show deleted pods` in the View menu draws the rest
- With the default `emptyDir`, an upgrade replaces the pod and resets accounts, events, the topology history and the Internal Networks list

After re-applying `deploy/sentinel.yaml`, restart K8s Sentinel. When upgrading from a release before v0.93, also make sure Tetragon, Cilium (Hubble Relay) and Trivy Operator are set up as the pages of this chapter describe. For the upgrade notes of another release, switch to that version's docs with the version menu at the top of the page.

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

:::caution[Re-applying deploy/sentinel.yaml puts back what the file says]
If you changed the Deployment or the Service **by editing that file** (a PVC in place of the `emptyDir`, `AUDIT_WEBHOOK_TOKEN`, a pinned image tag, a `NodePort`), carry those edits into the new file first, or apply your own copy.

Applied as it comes, the data volume goes back to `emptyDir`, which is an empty K8s Sentinel with only the `admin` / `admin` account, and an audit webhook token set in the file is dropped. Changes made with `kubectl set env` or `kubectl patch`, and a `clusterIP` you chose, are kept.
:::
