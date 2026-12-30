---
id: openshift
title: Installing on OpenShift
sidebar_position: 5
---

# Installing on OpenShift

## What Is Supported

K8s Sentinel installs on OpenShift with the same commands as on any other cluster: [Kubernetes Job Installation](./job-install.md), [Local Script Installation](./script-install.md) and [Offline Installation](./offline-install.md) all work.

| Item | Description |
|---|---|
| **Tested on** | OpenShift 4.22 (Kubernetes 1.35) with OVN-Kubernetes |
| **Minimum** | OpenShift 4.19, the first release on Kubernetes 1.32 |
| **Not supported** | OpenShift 4.18: its Kubernetes 1.31 refuses the Tetragon 1.8.0 the installers bring |

---

## What Differs From Other Clusters

Two things differ, and the installers take care of both:

### Tetragon runs privileged

When the cluster serves the OpenShift API, the installers install Tetragon with `tetragon.securityContext.privileged=true`, and `deploy/sentinel.yaml` gives its ServiceAccount the `privileged` security context constraint in `sentinel-system`. Unprivileged, SELinux keeps the agent from the directories it holds on the node and it never becomes ready. The offline bundle carries a second Tetragon manifest for OpenShift (`tetragon-openshift.yaml`), which `install.sh` picks by itself.

For a Tetragon that was installed before K8s Sentinel, set the value yourself with the version of the chart that is installed:

```bash
helm -n sentinel-system upgrade tetragon cilium/tetragon --version <installed version> --reuse-values \
  --set tetragon.securityContext.privileged=true
```

### Pods in `sentinel-system` name their own user ID

OpenShift gives each namespace a range of user IDs and refuses a pod that asks for one outside it. `deploy/sentinel.yaml` holds a RoleBinding, **`sentinel-openshift-nonroot`**, that gives the namespace's ServiceAccounts the `nonroot-v2` security context constraint: a pod may name its ID as long as it is not root, and gains nothing else. K8s Sentinel and Trivy Operator both run under it.

On a cluster that is not OpenShift the binding names a ClusterRole that does not exist and has no effect.

---

## Network Features

OpenShift has no Cilium, and the network features are supplied as follows:

| Feature | Description |
|---|---|
| **Network Topology, network denial events** | Come from the flow agents the installers add where there is no Cilium, see [Clusters Without Cilium](./without-cilium.md). The flow agents run under the `privileged` security context constraint, granted to their ServiceAccount alone by a RoleBinding in `deploy/flow-agent.yaml` |
| **Quarantine** | Isolates the pod with an `AdminNetworkPolicy`, which OVN-Kubernetes serves; see [Quarantine](../features/quarantine.md) for how it differs from Cilium's |
| **Network Policy** | Offers the Native kind only (Kubernetes NetworkPolicy), see [Network Policy](../features/network-policy.md#native) |
| **Route** | A pod reached through a Route is marked as exposed in the Network Topology, see [Network Topology](../features/network-topology-reference.md#openshift-route) |
| **HTTP detail in the topology** | None: that is Cilium's |

**Admission Events** need the API server's audit log, and on OpenShift the API server's settings belong to the platform: it cannot be pointed at K8s Sentinel. The installers add audit forwarders instead, a DaemonSet on the control-plane nodes that reads the audit log the API server writes there and sends K8s Sentinel the requests an admission policy refused or warned about, see [The audit forwarder on OpenShift](./audit-webhook-reference.md#the-audit-forwarder-on-openshift).

**Vulnerabilities** lists every workload, the platform's own included, and those start as Not scanned: their images are pulled with the cluster's pull secret, which the scan jobs do not have. See [Images Only the Nodes Can Pull](./trivy-operator.md#images-only-the-nodes-can-pull) for how to scan them.

---

## Reaching the UI From Outside the Cluster

Create a Route:

```bash
oc -n sentinel-system create route edge sentinel --service=sentinel --insecure-policy=Redirect
```

Get the Route's host name:

```bash
oc -n sentinel-system get route sentinel -o jsonpath='{.spec.host}'
```

Open K8s Sentinel with `https://` and that host name, for example `https://sentinel-sentinel-system.apps.example.com`.

An edge Route serves HTTPS only. `--insecure-policy=Redirect` makes the router send a request for `http://` on to `https://`; without it, opening the Route with `http://` is answered with `503`.
