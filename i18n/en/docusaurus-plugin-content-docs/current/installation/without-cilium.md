---
id: without-cilium
title: Clusters Without Cilium
sidebar_position: 6
---

# Clusters Without Cilium

## Overview

K8s Sentinel reads network flows from Hubble where the cluster runs Cilium. On a cluster **without Cilium** the installers apply `deploy/flow-agent.yaml` instead, and K8s Sentinel's own flow agents supply the flows, so the Network Topology, network denial events and Quarantine still work. A cluster with Cilium never gets the flow agents.

Tested environments:

| Environment | CNI |
|---|---|
| OpenShift 4.22 | OVN-Kubernetes |
| kind | OVN-Kubernetes |
| kind | Calico 3.30 (IP-in-IP and VXLAN), kube-proxy in iptables mode |
| kind | kindnet, kube-proxy in iptables mode and in nftables mode |
| kind | Flannel, kube-proxy in iptables mode |

For what each CNI can and cannot tell apart, see [How Connections a Policy Dropped Are Shown](#how-connections-a-policy-dropped-are-shown).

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

- **`agent`** is the [NetObserv eBPF agent](https://github.com/netobserv/netobserv-ebpf-agent), the one underneath Red Hat's Network Observability Operator. It watches the node's packets and reports connections, DNS lookups, dropped packets, and the address a Service's address was translated to. It **observes and blocks nothing**. It is privileged and on the host network, as every agent of this kind is. The translations are taken from the kernel's own address translation (`nf_nat`), which every node that runs kube-proxy or OVN-Kubernetes has. On a node without `nf_nat`, or where the agent cannot tell (it cannot read `/proc/kallsyms`), the agent runs without translations and says once in its log which case it is; connections from that node to the Service of the API server and of host network Pods are not recorded. The agent checks at its start only: when `nf_nat` is loaded later, restart the DaemonSet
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
| **Connections, external destinations, connections a network policy dropped** | Shown. A dropped connection is red with the policy named, and a Security Event is made for it. Only a drop the kernel reports as a policy's counts, see the next row. Packets a kernel drops for its own reasons are not drawn as denials |
| **Drops taken as a policy's** | `OVS_DROP_EXPLICIT` on OVN-Kubernetes. On Calico and other CNIs that drop packets with iptables or nftables, a drop by the packet filter (`NETFILTER_DROP`) of the packet that opens a connection, or of every packet of a UDP exchange. The kernel reports this cause for every rule of the packet filter, so it counts only when at least one end is a Pod |
| **Connections through a Service** | Recorded as connections to the Pod behind the Service, with the Pod's own port, whichever node the Pod is on. A connection to the API server, or to the Service of a host network Pod, is recorded as a connection to the node it ends at. With kube-proxy in IPVS mode these last two are not recorded |
| **NodePort** | Two connections: the client to the node and port it called, and the node to the Pod |
| **Connections kube-proxy rejects** | Not drawn, neither as allowed nor as blocked. These are the NodePort of a Service with no ready Pod, and the NodePort of a Service with `externalTrafficPolicy: Local` on a node that has none of its Pods. K8s Sentinel reads these ports every half minute, so for up to half a minute after a Service loses its last ready Pod, the connections kube-proxy rejects there are still drawn as they look: a rejected connection from a Pod as blocked, UDP as allowed |
| **Packet filter drops with neither end a Pod** | Not recorded. Policies govern Pods |
| **DNS lookups** | Shown with the result code. The name asked for is not always reported, and on some kernels not at all (it was missing on RHEL CoreOS 9.4 and on Ubuntu 6.8). A long name that is reported arrives cut short, see [What a DNS Lookup Shows](../features/network-topology-reference.md#what-a-dns-lookup-shows) |
| **HTTP detail** | None. Cilium sees requests because traffic passes its proxy |
| **A TCP connection nobody answered** | Not drawn, the same as on a Cilium cluster. What the agents report of it is the same as the first packet of a connection a policy then refuses, which is drawn as the denial where it was dropped. A connection that is answered is drawn as before |
| **UDP nobody answered** | Drawn as allowed traffic. UDP has no answer to wait for |
| **Traffic between two addresses outside the cluster** | Not drawn. An agent watches its node's interfaces, which also carry what other hosts on the same network segment say to each other and their broadcasts; traffic with neither end a pod or a node is not the cluster's |
| **What the count counts** | The Count of a connection's detail is in connections (in flows on a Cilium cluster), each counted once. A connection between two nodes is reported by the agent of each node, and only the report that comes first is counted |
| **Which side dropped a connection** | Not known, so the policies of the destination's ingress and of the source's egress are both named |
| **About 20 seconds after K8s Sentinel starts** | No flows are taken. Until every node has said how it numbers its drop causes, a dropped connection would look like an allowed one |
| **Node addresses on the pod network** | Named after the node on OVN-Kubernetes and Calico. One of them comes from OVN's join network (`100.64.0.0/16` by default); where the cluster changed it, those addresses appear as plain external addresses |

### How Connections a Policy Dropped Are Shown

A drop for which the kernel reports no cause cannot be told from no answer. UDP that a policy dropped where the agent does not see it is drawn as allowed traffic, or not drawn at all:

| CNI | Where the policy drops the connection | TCP | UDP |
|---|---|---|---|
| OVN-Kubernetes | Either node | Blocked | Blocked from the second packet on. With the first packet alone, **drawn as allowed** |
| Calico, VXLAN | The node that opens the connection | Blocked | Blocked |
| Calico, VXLAN | The node that receives the connection | Blocked | Blocked, and the sending node **also records it as allowed** |
| Calico, IP-in-IP | The node that opens the connection | Blocked | Blocked |
| Calico, IP-in-IP | The node that receives the connection, to the Pod's address | Not drawn | **Drawn as allowed** |
| Calico, IP-in-IP | The node that receives the connection, through a Service | Not drawn | Not drawn |
| kindnet | Either node | Not drawn | **Drawn as allowed** |

- When one pair of endpoints has both an allowed and a blocked record, the topology draws it as blocked
- Where the nodes are joined by IP-in-IP tunnels (the default of Calico), the agent cannot read what a node receives through the tunnel, so it does not see a policy drop a connection that comes from another node. With VXLAN or no encapsulation, both ends are seen
- Flannel enforces no policy
- A UDP connection in a row with bold text in the table is no proof that a policy let it through
- UDP from a Pod to a `Local` NodePort on another node may be dropped by kube-proxy and is drawn as allowed. A connection from a Pod to a node that another rule of the packet filter (a host firewall) drops is drawn as blocked
- The table is what was measured upstream on kind, whose nodes are containers that share one kernel. The row "the sending node also records it as allowed" is derived from the code and from replayed records, and was not measured on a cluster whose nodes each have their own kernel

### How Many Connections Each Node Can Record

The agent sends its data every 5 seconds and holds at most `CACHE_MAX_FLOWS` flows between two sends (`30000` in `deploy/flow-agent.yaml`); one connection is several flows. What does not fit is not recorded.

| `CACHE_MAX_FLOWS` | Measured upstream (short connections through a Service across two nodes) |
|---|---|
| `30000` (the value in `deploy/flow-agent.yaml`) | All of 975 connections a second recorded, the agent using about 120Mi (the limit is 800Mi) |
| `25000` | 99% recorded |
| `20000` | 91% recorded |
| `100000` | About 140Mi under the same load |

When a node has more than about 1000 new connections a second, raise `CACHE_MAX_FLOWS` in `deploy/flow-agent.yaml`.

**Quarantine** isolates the pod with an `AdminNetworkPolicy`, see [Quarantine](../features/quarantine.md).

**Network Policy** offers the Native kind only (Kubernetes NetworkPolicy), see [Network Policy](../features/network-policy.md#native).

:::note
A cluster that already runs the Network Observability Operator has its own copy of the same agent. The two together were not tested.
:::

---

## Order of an Upgrade

To upgrade a cluster without Cilium, apply `deploy/sentinel.yaml` first and `deploy/flow-agent.yaml` after it. When the new agent sends its data to the earlier K8s Sentinel, what it newly reports (the address translation of Services) is taken for allowed traffic.

---

## Related Settings

| Item | Description |
|---|---|
| Environment variable `CACHE_MAX_FLOWS` of the agent | `30000` in `deploy/flow-agent.yaml`, see [How Many Connections Each Node Can Record](#how-many-connections-each-node-can-record) |
| Environment variable `FLOW_COLLECTOR_ADDR` | `:9443` by default. Where K8s Sentinel listens for its own agents: the flow agents on a cluster without Cilium, and the audit forwarders on OpenShift. Closed until one of them is installed; the `sentinel-flows` Service and the agents' `TARGET_PORT` must agree with it |
| RBAC | `deploy/flow-agent.yaml` adds a Role in `sentinel-system` for the two Secrets above only: `get` on both, `update` on the agents', and `create`. These are the only Secrets K8s Sentinel can read |
