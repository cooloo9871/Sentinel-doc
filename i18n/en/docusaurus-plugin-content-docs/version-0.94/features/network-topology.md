---
id: network-topology
title: Network Topology
sidebar_position: 10
---

# Network Topology

## Overview

Network Topology visualizes the actual network connections between Pods in the cluster as an interactive graph. The data comes from network traffic observed by **Cilium**, including L7 application-layer information (the page badge shows "Cilium · L7"). Operators can grasp real traffic flows at a glance - no raw event logs to decipher - making it easy to spot anomalous connections and to design [Network Policies](./network-policy.md) from observed behavior.

On a cluster without Cilium the flows come from K8s Sentinel's own flow agents, with some differences (no HTTP detail, for one): see [Clusters Without Cilium](../installation/without-cilium.md).

---

## Viewing the Topology Graph

Open the "**Network Topology**" page and the observed connections render automatically as a node graph. The graph shows live traffic within a **15-minute window**: a connection that stops falls off, and one that resumes reappears. With Auto refresh on, it updates silently every 60 seconds (no flicker, no camera reset).

![Network Topology overview](/img/v0.94/features/network-topology/overview.png)

**Nodes and legend** (the legend lists only the kinds actually on the canvas):

| Item | Description |
|---|---|
| **Pod node** | A Pod in the cluster, showing its namespace and Pod name; **a quarantined Pod carries a red border and a lock icon**, the lock amber until the quarantine is in force, see [Quarantine Status](./quarantine.md#quarantine-status); **a Pod whose own images have Critical vulnerabilities carries a red bug icon in its top-left corner** |
| **Node node** | A Kubernetes node (blue), showing its name and IP address |
| **Link-local node** | Link-local addresses such as `169.254.0.0/16` (slate), e.g. a sidecar probing cloud metadata (`169.254.169.254`), kept distinct from external traffic |
| **External node** | A connection source or destination outside the cluster (amber); external traffic SNATed through a node is labelled "world via node" |
| **Internal network node** | An address outside the cluster that is in one of the [internal networks](./internal-networks.md) (teal). The node carries the network's name instead of External |
| **Red dashed edge** | A connection **denied** by a Network Policy; click it to see which policy blocked it (a default-deny drop with no rule to attribute says so rather than inventing one). A pair is drawn once, and red when any port was refused, see [Denied connections](#denied-connections) |
| **Exposed edge** | An edge marked Exposed represents a path where a Pod / Node is directly reachable from outside. Detection sources cover Services (NodePort / LoadBalancer / externalIPs), Kubernetes Ingress, OpenShift Route, Gateway API (HTTPRoute / GRPCRoute / TCPRoute / TLSRoute / UDPRoute), Istio VirtualService / Gateway, Traefik IngressRoute variants, Contour HTTPProxy and hostNetwork / hostPort; CRDs that are not installed are skipped silently |
| **×N label** | Connections are aggregated per source/destination pair; the number is the count, with the per-port breakdown in the detail panel |

The following traffic is not drawn:

| Traffic | Description |
|---|---|
| **The network's own chatter** | Flows to or from an unspecified, multicast, broadcast or IPv6 link-local address, such as neighbour discovery and router advertisements |
| **A connection nobody answered** | A request to a closed port, to a host that is not there, or to anything that does not reply leaves no edge and no port in a connection's detail. No policy refused it, and drawn it would read as a connection that works. On a Cilium cluster, Hubble reports such a request as forwarded; K8s Sentinel keeps it back for up to 15 seconds and draws it when the answer is seen |
| **Traffic between two addresses outside the cluster** | Only on a cluster with the flow agents: an agent watches its node's interfaces, which also carry what other hosts on the same network segment say to each other and their broadcasts. Traffic with neither end a pod or a node is not the cluster's |
| **The second report of a pod's connection out of the cluster** | On the way out the node puts its own address in place of the pod's, and Hubble reports the packet again with that address. The connection is drawn once, from the pod; a connection the node itself opens is still drawn from the node |

When Hubble Relay cannot reach a node, a yellow message above the graph names it: connections only that node sees are not on the graph. See [Open the Ports Between the Nodes](../installation/cilium-install.md#open-the-ports-between-the-nodes).

### OpenShift Route

On OpenShift, a pod reached through a `Route` is marked as exposed, with the path from the outside to the pod: the host and path the router serves, how TLS ends (edge, passthrough or reencrypt), the Route, and the Service behind it.

- Every Service a Route sends to is followed, the `alternateBackends` among them; a backend with weight 0 is left out
- A Route no router has admitted is not shown: one that lost its host to another Route is served by nothing
- A Route OpenShift made from an Ingress is shown as the Ingress, once

This needs the ClusterRole in `deploy/sentinel.yaml` to grant `routes` in `route.openshift.io` (`get`, `list`). On a cluster that is not OpenShift nothing changes.

### Pods on the Host Network

A pod on the host network shares the node's IP with the kubelet, the API server and every other host network pod there, and a flow carries only that address. K8s Sentinel tells such a pod's traffic from the node's in two ways, and what neither settles stays the node's:

| Direction | How it is told |
|---|---|
| **What arrives at the node** | On a port exactly one host network pod declares, it is drawn to that pod. A port no pod declares, or more than one does, stays the node's |
| **What the pod sends** | Drawn from the pod where Tetragon saw the pod's process open the connection |

This is how an ingress router on the host network (OpenShift's, on bare metal) shows up, with the traffic from outside landing on it and its connections to the pods behind each Route.

For what a pod sends, K8s Sentinel keeps a tracing policy of its own, **`sentinel-host-connections`**, which reports the TCP connections pods open from the host network:

- It is **not in the Tracing Policy list**, and its events are not security events
- Deleted, it is put back within a minute
- `uninstall.sh` removes it

Limits: a connection opened before K8s Sentinel started is the node's until it is opened again, and UDP is not followed. Tested on OpenShift 4.22 with OVN-Kubernetes; not yet run on a Cilium cluster, where a flow can arrive before the event that names it and is then drawn as the node's.

---

## Filtering by Direction

The **Traffic** menu in the toolbar keeps the connections that cross the cluster's edge one way. It works together with the other filters, on the live graph and on the past.

![The Traffic menu](/img/v0.94/features/network-topology/traffic.png)

| Option | Connections kept |
|---|---|
| **All traffic** | All of them (the default) |
| **Inbound** | From an address outside the cluster to a pod |
| **Outbound** | From the cluster to an address outside |
| **Within the cluster** | Both ends are in the cluster |
| **Inbound from internet**, **Inbound from internal networks** | Connections coming in, split by whether the source is the internet or an internal network |
| **Outbound to internet**, **Outbound to internal networks** | Connections going out, split by whether the destination is the internet or an internal network |

The four options that tell the internet from the internal networks are offered only when an address on the graph is in an internal network.

### Internal Networks

A connection from the office comes from outside the cluster, but not from the internet. Once **Settings → Internal Networks** lists your organisation's own networks (names and address ranges), an outside address in one of them is drawn in teal under that network's name. To set the list, see [Internal Networks](./internal-networks.md).

![An outside address in the Office network](/img/v0.94/features/network-topology/internal-network.png)

- The detail panel of such a node gains an **Internal Network** field
- The legend gains **Internal network** and **to Internal network**
- A pod with no declared exposure path that receives traffic from an internal network is still flagged, with the message `Receiving traffic from an internal network without any declared exposure path`

K8s Sentinel knows the address a connection had when it reached the cluster, which sets two limits:

| Case | Result |
|---|---|
| The connection came through a NodePort or load balancer that replaced the client's address | It is drawn as **world via** *node* and cannot be placed in any network |
| The connection came through an ingress controller or an OpenShift router | The client's address is on the hop to the router, not on the hop from the router to the pod |

---

## Looking at the Past

The live graph keeps the last 15 minutes, and a denial nobody was watching for is gone with it. K8s Sentinel also keeps every connection by the hour, allowed and denied alike, and the first control in the toolbar chooses between **Live** and a stretch of the past: `Last hour`, `Last 6 hours`, `Last 24 hours`, `Last 3 days`, `Last 7 days`. Only the stretches the retention covers are offered: with 2 days kept, `Last 3 days` and `Last 7 days` are not in the list.

![The time range menu](/img/v0.94/features/network-topology/range.png)

The past differs from the live graph in a few ways:

- **A pod that no longer exists is still drawn**, with a dashed border and faded text, and the address it had. The legend gains **Deleted**. Such a pod's detail panel has no Quarantine button
- **A pod that ran to an end and has not been deleted** (a Job's pod, for example) is drawn with a solid border and faded text. The legend gains **Completed**
- **By default, only deleted and completed pods that a connection was refused to or from are drawn.** Every run of a Job leaves a pod of its own, and a week of them is more than a graph can show. To draw them all, select `Show deleted and completed pods` in the **View** menu
- **A pair that was denied at any time in the period is drawn as denied**, with the policy that denied it as it was worked out at the time. Finding a refusal nobody was watching for is what looking back is for
- **It is not refreshed on its own**, only when you click **Refresh**. A connection's detail gains **Last seen**
- When the period holds no connections, the page says `No connections were recorded in this period.`

![The graph for Last hour: a deleted pod and a completed pod, a refused connection and its Last seen](/img/v0.94/features/network-topology/history.png)

![On the past, the View menu gains Show deleted and completed pods](/img/v0.94/features/network-topology/show-deleted.png)

| Item | Description |
|---|---|
| **Periods and counts** | A connection last seen before the period began is not drawn. Counts are kept by the whole hour, so the count of a connection that is drawn includes what it did earlier in the hour the period begins in |
| **Days kept** | Set under **Settings → Event Retention → Network Topology**: 7 by default and at most, 1 at least, see [Event Retention](./event-retention.md#network-topology-retention) |
| **Where it is stored** | `topology-history/` in K8s Sentinel's data directory, one compressed file an hour. With the default `emptyDir` it is lost when the pod is replaced, an upgrade included, so keeping days of it needs a [PersistentVolume](../installation/persistent-storage.md) |
| **Size** | Tens of kilobytes an hour on a small cluster; it grows with the number of pods that talk to each other, and with pods that come and go. An hour records at most 50,000 pairs and takes no new ones past that |

:::note
Upstream read the history for the last hour only; a week of it on a large cluster has not been timed.
:::

---

## Pod Detail and Quarantine

Click any pod node to open the **Pod Detail** panel, with the pod's name, namespace, IP and the ways in from outside the cluster. An Admin can quarantine the pod straight from this panel with **Quarantine this pod**; see [Quarantine](./quarantine.md).

---

## Connection Detail

Click any edge to open the **Connection Detail** panel:

![Connection Detail panel](/img/v0.94/features/network-topology/connection-detail.png)

| Field | Description |
|---|---|
| **From / To** | Names and IP addresses of both ends |
| **Count** | The count. On a Cilium cluster the unit is **flows**: Hubble reports each packet it traces, so one HTTP request is several flows. On a cluster with the flow agents the unit is **connections**, each counted once: a connection between pods on two nodes is reported by the agent of each node, and only the one on the node of the pod that opened it is counted |
| **Counted since** | On the live graph only: when the count began. It runs from when the pair was first seen, not from the start of the 15-minute window |
| **Last seen** | On the past only: when the connection was last seen |
| **Ports** | Destination ports with their protocol, each with its own count. The same number on two protocols is listed apart, for example `53/UDP` and `53/TCP`. A history recorded before v0.94.12 has the port number alone |
| **Blocked ports** / **Allowed ports** | On a denied connection only, see [Denied connections](#denied-connections) |
| **Protocol** | L7 information such as the name of a DNS lookup, see [What a DNS Lookup Shows](#what-a-dns-lookup-shows) |

### Denied Connections

A pair is drawn once, and red when any port was refused. The detail panel lists the refused ports under **Blocked ports** and the ports the same pair got through on under **Allowed ports**, so one refused port does not read as nothing getting through. A port that was refused is not also listed as allowed.

![A denied connection: Blocked ports, Allowed ports and the policy that denied it](/img/v0.94/features/network-topology/blocked-allowed.png)

On the live graph, when a denied connection goes away depends on what follows:

| Case | Result |
|---|---|
| The destination answers a TCP handshake on the same port (after a pod is released from quarantine or a policy is changed, for example) | The red edge goes at once |
| No such answer | It stays red for 2 minutes after the last drop |
| A refused L7 request, UDP | It stays red for 2 minutes |
| The policy that denied the connection is deleted, and no other policy governs the pod in its place | The red edge goes within half a minute |
| A denial with no policy to attribute (a default-deny drop, for example) | Deleting a policy does not end it early, since nothing says its cause is over. It goes by the rules in the rows before |

The past does not follow these rules: a pair that was denied at any time in the period is drawn as denied.

### What a DNS Lookup Shows

How much a DNS lookup shows depends on where the flows come from:

| Source of flows | What is shown |
|---|---|
| **Flow agents** (a cluster without Cilium) | DNS is read off the wire, so every lookup carries **Protocol DNS**. The agent carries about the first 30 characters of a name and drops the label that does not fit, so a longer name arrives cut short at a dot. When the lookup resolved and the name begins with a Service that exists in the cluster, K8s Sentinel gives it its end back: `web.shop.svc.cluster` is shown as `web.shop.svc.cluster.local`. Any other long name stays as it arrived. For the other limits, see [Clusters Without Cilium](../installation/without-cilium.md) |
| **Cilium (Hubble)** | The name is known only where Cilium's DNS proxy handled the lookup, and the proxy handles it only for pods that a policy with a DNS rule selects. For any other pod the lookup is a connection to port 53 and nothing more |

To show the name for every pod's lookups on a Cilium cluster, apply the built-in **DNS Visibility** template:

1. Open the **Network Policy** tab of **Policies → Templates**
2. On the **DNS Visibility** card, click **Use Template**
3. In the YAML editor that opens, click **Apply**

The detail of a connection to a DNS pod then shows **Protocol DNS** and the name asked for:

![A DNS lookup after DNS Visibility is applied](/img/v0.94/features/network-topology/dns-lookup.png)

The policy is a `CiliumClusterwideNetworkPolicy` that selects every pod and sets `enableDefaultDeny.egress: false`, so it blocks nothing that was allowed before. Before you use it:

- It needs Cilium 1.16 or later
- Every DNS lookup then goes through Cilium's DNS proxy, which adds a little latency
- The template is listed only on a cluster that has Cilium

---

## Vulnerability Marks

If Trivy Operator is installed, a red bug icon appears in the **top-left corner** of a node when the Pod's own images have Critical vulnerabilities, alongside the network state mark in the other corner. Click the Pod and the detail panel shows the number of Critical vulnerabilities, and notes it specifically when the Pod is also reachable from outside the cluster.

The mark follows **the image each Pod is itself running**: a Pod still running an old, unscanned image is not marked on the strength of the scan results of the new image. For the full list of vulnerabilities, see [Workload Vulnerabilities](./vulnerabilities.md).

![A Pod with the vulnerability mark and its detail panel](/img/v0.94/features/network-topology/vulnerability-marker.png)

When such a Pod is on screen, the legend gains a "Critical CVEs" entry.

---

## Filters and View Options

The toolbar at the top offers:

| Element | Description |
|---|---|
| **Live** | The time range: the live graph, or a stretch of the past, see [Looking at the Past](#looking-at-the-past) |
| **All traffic** | The direction of traffic, see [Filtering by Direction](#filtering-by-direction) |
| **All namespaces** | Show only connections involving a specific namespace. The list can be searched and shows each name whole (the same on every page's namespace filter) |
| **Pod name...** | Search box to quickly locate a node by name |
| **View menu** | View options: `Hide kube-system` (on by default; a workload's DNS lookups are kept, see the note below), `Hide health probes` (on by default), `Exposed only` (show only externally exposed connections), `Auto refresh` (on by default; it applies to Live only), `Show deleted and completed pods` (on the past only; off by default) |
| **Auto Layout** | Re-run the automatic layout of all nodes |
| **Refresh** | Re-query the latest connection data immediately |

:::note[Hide kube-system keeps DNS lookups]
With `Hide kube-system` on, a workload's DNS lookups stay on the graph, drawn to the DNS pod they went to; a lookup a policy denied is shown too. Nothing else of that DNS pod is shown, and a DNS pod that answered only kube-system's own lookups stays hidden. On OpenShift the DNS pods are in `openshift-dns`, a namespace that is not hidden at all.
:::

---

## Graph Interactions

| Action | Description |
|---|---|
| **Drag a node** | Freely reposition nodes to adjust the layout |
| **Mouse wheel** | Zoom the whole graph in and out |
| **Zoom In / Out** | Precise zoom via the +/- buttons |
| **Fit View** | Scale the graph to fit the window |
| **Toggle Interactivity** | Lock/unlock graph interaction |
| **Mini Map** | Thumbnail in the corner showing your position in the overall topology |

---

## How It Works

Cilium, as the cluster CNI, observes all Pod traffic in the data plane, including L7 protocol information; every node's flows are aggregated behind one gRPC endpoint by **Hubble Relay**. The K8s Sentinel backend reads the cluster-wide traffic from Relay's `GetFlows` stream, aggregates it by Pod, node and external endpoint, and serves the latest connection graph to the frontend. With `Auto refresh` enabled, the topology updates automatically as new traffic is observed.

This feature therefore requires Cilium with both `hubble.enabled=true` (flow observation) **and** `hubble.relay.enabled=true` (the `hubble-relay` service K8s Sentinel reads) - see [Installing and Configuring Cilium](../installation/cilium-install.md).

:::tip
Before writing Network Policy whitelist rules, let your workloads run under normal traffic to accumulate observations, then write the rules from the connections the graph shows (source, destination and ports). A connection the rules leave out is blocked once the policy is applied.
:::
