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

![Network Topology overview](/img/features/network-topology/overview.png)

**Nodes and legend** (the legend lists only the kinds actually on the canvas):

| Item | Description |
|---|---|
| **Pod node** | A Pod in the cluster, showing its namespace and Pod name; **a quarantined Pod carries a red border and a lock icon**; **a Pod whose own images have Critical vulnerabilities carries a red bug icon in its top-left corner** |
| **Node node** | A Kubernetes node (blue), showing its name and IP address |
| **Link-local node** | Link-local addresses such as `169.254.0.0/16` (slate), e.g. a sidecar probing cloud metadata (`169.254.169.254`), kept distinct from external traffic |
| **External node** | A connection source or destination outside the cluster (amber); external traffic SNATed through a node is labelled "world via node" |
| **Red dashed edge** | A connection **denied** by a Network Policy; click it to see which policy blocked it (a default-deny drop with no rule to attribute says so rather than inventing one) |
| **Exposed edge** | An edge marked Exposed represents a path where a Pod / Node is directly reachable from outside. Detection sources cover Services (NodePort / LoadBalancer / externalIPs), Kubernetes Ingress, OpenShift Route, Gateway API (HTTPRoute / GRPCRoute / TCPRoute / TLSRoute / UDPRoute), Istio VirtualService / Gateway, Traefik IngressRoute variants, Contour HTTPProxy and hostNetwork / hostPort; CRDs that are not installed are skipped silently |
| **×N label** | Connections are aggregated per source/destination pair; the number is the connection count, with the per-port breakdown in the detail panel |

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

## Looking at the Past

The live graph keeps the last 15 minutes, and a denial nobody was watching for is gone with it. K8s Sentinel also keeps every connection by the hour, allowed and denied alike, and the first control in the toolbar chooses between **Live** and a stretch of the past: `Last hour`, `Last 6 hours`, `Last 24 hours`, `Last 3 days`, `Last 7 days`.

![The time range menu](/img/features/network-topology/range.png)

The past differs from the live graph in a few ways:

- **A pod that no longer exists is still drawn**, with a dashed border and faded text, and the address it had. The legend gains **Deleted**. Such a pod's detail panel has no Quarantine button
- **A pair that was denied at any time in the period is drawn as denied**, with the policy that denied it as it was worked out at the time. Finding a refusal nobody was watching for is what looking back is for
- **It is not refreshed on its own**, only when you click **Refresh**. A connection's detail gains **Last seen**
- When the period holds no connections, the page says `No connections were recorded in this period.`

![The graph for Last hour: deleted scan pods and a connection's Last seen](/img/features/network-topology/history.png)

| Item | Description |
|---|---|
| **Periods are whole hours** | `Last hour` reaches back to the start of the hour before, so it covers between one and two hours |
| **Days kept** | Set under **Settings → Event Retention → Network Topology**: 7 by default and at most, 1 at least, see [Event Retention](./event-retention.md#network-topology-retention) |
| **Where it is stored** | `topology-history/` in K8s Sentinel's data directory, one compressed file an hour. With the default `emptyDir` it is lost when the pod is replaced, an upgrade included, so keeping days of it needs a [PersistentVolume](../installation/persistent-storage.md) |
| **Size** | Tens of kilobytes an hour on a small cluster; it grows with the number of pods that talk to each other, and with pods that come and go. An hour records at most 50,000 pairs and takes no new ones past that |

:::note
Upstream read the history for the last hour only; a week of it on a large cluster has not been timed.
:::

---

## Pod Detail and Quarantine

Click any pod node to open the **Pod Detail** panel on the right, with the pod's name, namespace, IP and the ways in from outside the cluster. An Admin can quarantine the pod straight from this panel with **Quarantine this pod**; see [Quarantine](./quarantine.md).

---

## Connection Detail

Click any edge to open the **Connection Detail** panel:

![Connection Detail panel](/img/features/network-topology/connection-detail.png)

| Field | Description |
|---|---|
| **Source / Destination** | Pod names and IP addresses of both ends |
| **Connections** | Cumulative connection count |
| **Ports** | Destination ports used, with a count per port |

---

## Vulnerability Marks

If Trivy Operator is installed, a red bug icon appears in the **top-left corner** of a node when the Pod's own images have Critical vulnerabilities, alongside the network state mark in the other corner. Click the Pod and the detail panel shows the number of Critical vulnerabilities, and notes it specifically when the Pod is also reachable from outside the cluster.

The mark follows **the image each Pod is itself running**: a Pod still running an old, unscanned image is not marked on the strength of the scan results of the new image. For the full list of vulnerabilities, see [Workload Vulnerabilities](./vulnerabilities.md).

![A Pod with the vulnerability mark and its detail panel](/img/features/network-topology/vulnerability-marker.png)

When such a Pod is on screen, the legend gains a "Critical CVEs" entry.

---

## Filters and View Options

The toolbar at the top offers:

| Element | Description |
|---|---|
| **Live** | The time range: the live graph, or a stretch of the past, see [Looking at the Past](#looking-at-the-past) |
| **All namespaces** | Show only connections involving a specific namespace. The list can be searched and shows each name whole (the same on every page's namespace filter) |
| **Pod name...** | Search box to quickly locate a node by name |
| **View menu** | View options: `Hide kube-system` (on by default; a workload's DNS lookups are kept, see the note below), `Hide health probes` (on by default), `Exposed only` (show only externally exposed connections), `Auto refresh` (on by default; it applies to Live only) |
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
Let your workloads run under normal traffic for a while to accumulate observations, then base your Network Policy whitelist rules on the connections actually shown in the graph (source, destination and ports). This avoids missing a required connection and breaking a service.
:::
