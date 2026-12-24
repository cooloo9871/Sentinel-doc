---
id: without-cilium
title: Clusters Without Cilium
sidebar_position: 6
---

# Clusters Without Cilium

## Overview

K8s Sentinel reads network flows from Hubble where the cluster runs Cilium. On a cluster **without Cilium** the installers apply `deploy/flow-agent.yaml` instead, and K8s Sentinel's own flow agents supply the flows, so the Network Topology, network denial events and Quarantine still work. A cluster with Cilium never gets the flow agents.

Tested on OpenShift 4.22 with OVN-Kubernetes; other CNIs are not tested yet.

[Kubernetes Job Installation](./job-install.md), [Local Script Installation](./script-install.md) and [Offline Installation](./offline-install.md) decide this and apply it by themselves. For a manual install, add it yourself:

```bash
kubectl apply -f deploy/flow-agent.yaml
```

---

## What It Adds

All in `sentinel-system`:

| Object | Description |
|---|---|
| **DaemonSet `sentinel-flow-agent`** | One pod on every node with two containers (below) |
| **Service `sentinel-flows`** | Port 9443, where the agents send. K8s Sentinel opens the port only when it finds the DaemonSet and no Cilium |
| **Secrets `sentinel-flow-tls`, `sentinel-flow-agent-tls`** | Certificates K8s Sentinel makes on first use (below) |

**The two containers of the DaemonSet:**

- **`agent`** is the [NetObserv eBPF agent](https://github.com/netobserv/netobserv-ebpf-agent), the one underneath Red Hat's Network Observability Operator. It watches the node's packets and reports connections, DNS lookups and dropped packets. It **observes and blocks nothing**. It is privileged and on the host network, as every agent of this kind is
- **`drop-causes`** is K8s Sentinel's own image, unprivileged. The agent reports why a packet was dropped as a number, and each kernel numbers its causes as it was built. This container reads the node's own numbering from `/sys/kernel/btf` and tells K8s Sentinel, so that a connection a network policy dropped can be told from one that merely closed

**Certificates:** port 9443 takes a caller only with a certificate K8s Sentinel issues itself. `sentinel-flow-tls` holds the authority and the port's certificate; `sentinel-flow-agent-tls` holds the certificate the agents present, which is the one they mount. An agent on the host network cannot be singled out by a NetworkPolicy, so without this any pod in the cluster could send flows that never happened. The certificates last ten years and are not rotated; to have new ones made, delete both Secrets and restart K8s Sentinel, and the agents pick theirs up within five minutes.

:::caution[sentinel-system enforces the privileged Pod Security level]
Tetragon and the flow agents cannot run under a stricter level, so `sentinel-system` enforces `privileged` on **every cluster**. K8s Sentinel's own pod and Trivy Operator's still run as non-root with every capability dropped, by their own settings.
:::

---

## What Differs From a Cluster With Cilium

**Network Topology:**

| Item | Description |
|---|---|
| **Connections, external destinations, connections a network policy dropped** | Shown. A dropped connection is red with the policy named, and a Security Event is made for it. Only a drop the kernel reports as a policy's counts (`OVS_DROP_EXPLICIT` on OVN-Kubernetes); packets a kernel drops for its own reasons are not drawn as denials |
| **DNS lookups** | Shown with the result code. The name asked for is not always reported, and on some kernels not at all (it was missing on RHEL CoreOS 9.4 and on Ubuntu 6.8). A long name that is reported arrives cut short, see [What a DNS Lookup Shows](../features/network-topology-reference.md#what-a-dns-lookup-shows) |
| **HTTP detail** | None. Cilium sees requests because traffic passes its proxy |
| **A connection nobody answered** | Not drawn, the same as on a Cilium cluster. What the agents report of it is the same as the first packet of a connection a policy then refuses, which is drawn as the denial where it was dropped. A connection that is answered is drawn as before |
| **Traffic between two addresses outside the cluster** | Not drawn. An agent watches its node's interfaces, which also carry what other hosts on the same network segment say to each other and their broadcasts; traffic with neither end a pod or a node is not the cluster's |
| **What the count counts** | The Count of a connection's detail is in connections (in flows on a Cilium cluster), each counted once. A connection between pods on two nodes is reported by the agent of each node, and only the one on the node of the pod that opened it is counted |
| **Which side dropped a connection** | Not known, so the policies of the destination's ingress and of the source's egress are both named |
| **About 20 seconds after K8s Sentinel starts** | No flows are taken. Until every node has said how it numbers its drop causes, a dropped connection would look like an allowed one |
| **Node addresses on OVN-Kubernetes** | A node's own addresses on the pod network are named after the node. One of them comes from OVN's join network (`100.64.0.0/16` by default); where the cluster changed it, those addresses appear as plain external addresses |

**Quarantine** isolates the pod with an `AdminNetworkPolicy`, see [Quarantine](../features/quarantine.md).

**Network Policy** offers the Native kind only (Kubernetes NetworkPolicy), see [Network Policy](../features/network-policy.md#native).

:::note
A cluster that already runs the Network Observability Operator has its own copy of the same agent. The two together were not tested.
:::

---

## Related Settings

| Item | Description |
|---|---|
| Environment variable `FLOW_COLLECTOR_ADDR` | `:9443` by default. Where K8s Sentinel listens for its own agents: the flow agents on a cluster without Cilium, and the audit forwarders on OpenShift. Closed until one of them is installed; the `sentinel-flows` Service and the agents' `TARGET_PORT` must agree with it |
| RBAC | `deploy/flow-agent.yaml` adds a Role in `sentinel-system` for the two Secrets above only: `get` on both, `update` on the agents', and `create`. These are the only Secrets K8s Sentinel can read |
