---
id: network-topology-reference
title: Network Topology Reference
---

# Network Topology Reference

The toolbar, the legend and the panel fields of the "**Network Topology**" page, and the rules that decide what the screen shows. For the steps, see [Viewing the Network Topology](./network-topology.md); for how the screen is designed, see [About Network Topology](./network-topology-concepts.md).

## Where the Flows Come From

| Cluster | Source of flows | Badge at the top right of the page |
|---|---|---|
| With Cilium | Hubble Relay, including L7 application-layer information | `Cilium · L7` |
| Without Cilium | K8s Sentinel's own flow agents, see [Clusters Without Cilium](../installation/without-cilium.md) | - |

On a Cilium cluster the feature needs `hubble.enabled=true` and `hubble.relay.enabled=true`, see [Installing and Configuring Cilium](../installation/cilium-install.md).

When Hubble Relay cannot reach a node, a yellow message above the graph names it: connections only that node sees are not on the graph. See [Open the Ports Between the Nodes](../installation/cilium-install.md#open-the-ports-between-the-nodes).

## Toolbar

| Element | Description |
|---|---|
| **Time range menu** | `Live` is the live graph of the last 15 minutes: a connection that stops falls off, and one that resumes reappears. The other options are stretches of the past, see [The Past](#the-past) |
| **Traffic menu** | The direction of traffic, see [Traffic Menu](#traffic-menu) |
| **All namespaces** | Shows only the connections that involve the chosen namespaces. The list can be searched and shows each name whole |
| **Search box** | Its placeholder is `Pod, workload, Service...`, see [Search](#search) |
| **View menu** | View options, see [View Menu](#view-menu) |
| **Auto Layout** | Lays all the nodes out again |
| **Refresh** | Reads the connections again at once |

### Search

The search box matches these names. A pod matches when any of them contains the text typed, whatever the case:

| Name matched | Description |
|---|---|
| The pod's name | The pod's full name |
| The workload's name | The name shown under **Workload** in Pod Detail |
| A Service's name | Every Service that selects the pod, a ClusterIP one included |

The graph keeps the pods that match and their connections, and `N matches` is shown beside the search box.

### Traffic Menu

The menu keeps the connections that cross the cluster's edge one way. It works together with the other filters, on the live graph and on the past.

| Option | Connections kept |
|---|---|
| **All traffic** | All of them (the default) |
| **Inbound** | From an address outside the cluster to a pod |
| **Outbound** | From the cluster to an address outside |
| **Within the cluster** | Both ends are in the cluster |
| **Inbound from internet**, **Inbound from internal networks** | Connections coming in, split by whether the source is the internet or an internal network |
| **Outbound to internet**, **Outbound to internal networks** | Connections going out, split by whether the destination is the internet or an internal network |

The four options that tell the internet from the internal networks are offered only when an address on the graph is in an [internal network](#internal-networks).

### View Menu

| Option | Default | Description |
|---|---|---|
| `Hide kube-system` | On | Hides kube-system. A workload's DNS lookups stay on the graph, drawn to the DNS pod they went to, and a lookup a policy denied is shown too. Nothing else of that DNS pod is shown, and a DNS pod that answered only kube-system's own lookups stays hidden. On OpenShift the DNS pods are in `openshift-dns`, a namespace that is not hidden |
| `Hide health probes` | On | Hides the kubelet's health probes |
| `Exposed only` | Off | Shows only the connections that are exposed to the outside |
| `Auto refresh` | On | Refreshes every 60 seconds, with no flicker and no camera reset. It applies to `Live` only |
| `Show deleted and completed pods` | Off | Offered on the past only, see [The Past](#the-past) |

A dot on the **View** button says that one of the options is hiding something.

## Legend and Nodes

The legend lists only the kinds that are on the canvas.

| Item | Description |
|---|---|
| **Pod node** | A pod in the cluster, one node per pod, see [The Name on a Pod Node](#the-name-on-a-pod-node) |
| **Node node** | A Kubernetes node (blue), with its name and IP address |
| **Link-local node** | A link-local address such as `169.254.0.0/16` (slate), kept apart from outside traffic. `169.254.169.254` is shown as `cloud metadata` |
| **External node** | A source or destination outside the cluster (amber). Outside traffic SNATed through a node is labelled "world via *node*" |
| **Internal network node** | An address outside the cluster that is in one of the [internal networks](#internal-networks) (teal). The node carries the network's name |
| **Exposed** | A globe icon in the top-right corner of a pod node: the pod has at least one way in from outside the cluster, see [Exposure Cards](#exposure-cards) |
| **Quarantined** | A quarantined pod carries a red border and a lock icon. The lock is amber until the quarantine is in force, see [Quarantine Status](./quarantine.md#quarantine-status) |
| **Critical CVEs** | A red bug icon in the top-left corner of a pod node, see [Vulnerability Marks](#vulnerability-marks) |
| **Deleted**, **Completed** | On the past only, see [The Past](#the-past) |
| **Blocked** | A red dashed line: a connection a Network Policy denied, see [Denied Connections](#denied-connections) |
| **×N label** | The connections of one source and destination pair are drawn as one line; the number is the count |

### The Name on a Pod Node

A pod node carries its namespace and one name:

| Pod | Name on the node |
|---|---|
| Belongs to a workload | The workload's name, such as `nginx`. Three replicas are three nodes named `nginx` |
| Nothing owns it | The pod's own name |
| On the past, a pod that no longer exists | The pod's own name |

The pod's full name is in the **Pod** field of the Pod Detail panel.

### Traffic That Is Not Drawn

| Traffic | Description |
|---|---|
| **The network's own chatter** | Flows to or from an unspecified, multicast, broadcast or IPv6 link-local address, such as neighbour discovery and router advertisements |
| **A connection nobody answered** | A request to a closed port, to a host that is not there, or to anything that does not reply leaves no line and no port in a connection's detail. On a Cilium cluster, Hubble reports such a request as forwarded; K8s Sentinel keeps it back for up to 15 seconds and draws it when the answer is seen |
| **Traffic between two addresses outside the cluster** | Only on a cluster with the flow agents: an agent watches its node's interfaces, which also carry what other hosts on the same network segment say to each other and their broadcasts |
| **The second report of a pod's connection out of the cluster** | On the way out the node puts its own address in place of the pod's, and Hubble reports the packet again with that address. The connection is drawn once, from the pod; a connection the node itself opens is still drawn from the node |
| **A Service's ClusterIP** | Not drawn as a node. The connection is drawn to the pod itself |

## Pod Detail Fields

Opened by clicking a pod node.

| Field | Description |
|---|---|
| **Type** | `Pod` |
| **Pod** | The pod's full name |
| **Workload** | The kind and name of the workload the pod belongs to, such as `Deployment nginx`, see [Workload](#workload) |
| **Namespace** | The pod's namespace |
| **IP** | The pod's IP address |
| **Exposure** | The ways into this pod from outside the cluster, one card each. With several, the heading reads `Exposure · N ways in`. A pod with no way in has no such section, see [Exposure Cards](#exposure-cards) |
| **Quarantine this pod** | Quarantines the pod, see [Quarantine](./quarantine.md). On the past, a pod that no longer exists has no such button |
| **Vulnerability note** | The number of Critical vulnerabilities in the pod's own images, see [Vulnerability Marks](#vulnerability-marks) |
| **Undeclared exposure note** | A pod with no way in that receives traffic from outside the cluster shows `Receiving external traffic without any declared exposure path`. When the source is in an internal network it reads `Receiving traffic from an internal network without any declared exposure path` |

### Workload

**Workload** is found by following the pod's owners upwards:

| The pod's owner | Workload shown |
|---|---|
| A Deployment's ReplicaSet | `Deployment <name>` |
| An Argo Rollout's ReplicaSet | `Rollout <name>` |
| A CronJob's Job | `CronJob <name>` |
| A Job no CronJob owns | `Job <name>` |
| A ReplicaSet that neither a Deployment nor a Rollout owns | `ReplicaSet <name>` |
| A StatefulSet, a DaemonSet | `StatefulSet <name>`, `DaemonSet <name>` |
| A custom resource | The kind and name of the owner as the pod names it |
| No owner | No **Workload** row |
| A Node (a static pod) | No **Workload** row |

Limits:

- Owners are followed through a ReplicaSet and a Job only. A custom resource that is itself owned by another object is shown as the pod names it, not as the object at the top
- The workload is read from the pod as it is now. On the past, a pod that no longer exists has no **Workload** row
- The owners are read with three lists for the whole cluster (pods, ReplicaSets, Jobs), at most every 30 seconds and only while the graph is open. This takes no additional permission

## Exposure Cards

Each card is one path into the pod from outside the cluster. From top to bottom it holds:

1. **The way in**: the kind tag at the top of the card, the address, and the protocol and port
2. **The route objects**: listed where there are any, such as an Ingress, or a Gateway and an HTTPRoute
3. **The Service**: namespace, name and port, such as `shop/web-frontend:80`
4. **The workload**: its kind and name, the same as **Workload** in Pod Detail

A layer that does not exist is not listed. The layers are joined by `↓`. The ways in are read from the cluster's configuration, not from traffic.

Example: a pod published through Gateway API.

```
GATEWAY
www.example.com
HTTPS · 443
↓
Gateway
infra/public-gw
↓
HTTPRoute
shop/web-route
↓
Service
shop/web-frontend:80
↓
Deployment
web
```

### Kinds of Way In That Are Detected

There are eleven. A CRD that is not installed is skipped.

| Kind tag | Read from | The layers after the way in |
|---|---|---|
| `NODEPORT` | A Service of type NodePort | Service, workload |
| `LOADBALANCER` | A Service of type LoadBalancer | Service, workload |
| `EXTERNALIP` | A Service's `spec.externalIPs` | Service, workload |
| `INGRESS` | The rules and the default backend of a Kubernetes Ingress | Ingress, Service, workload |
| `GATEWAY` | Gateway API HTTPRoute, GRPCRoute, TCPRoute, TLSRoute and UDPRoute, cross-namespace `backendRefs` included | Gateway, Route, Service, workload |
| `ISTIO` | An Istio VirtualService and the Gateway it is attached to | Gateway, VirtualService, Service, workload |
| `TRAEFIK` | Traefik IngressRoute, IngressRouteTCP and IngressRouteUDP | IngressRoute, Service, workload |
| `CONTOUR` | A Contour HTTPProxy | HTTPProxy, Service, workload |
| `ROUTE` | An OpenShift Route, see [OpenShift Route](#openshift-route) | Route, Service, workload |
| `HOSTPORT` | A container's `hostPort` | Container, workload |
| `HOSTNETWORK` | A pod's `hostNetwork: true` | workload |

How each case is shown:

| Case | What is shown |
|---|---|
| Nothing owns the pod | The card's last layer is the Service. `HOSTPORT` ends at the Container, and `HOSTNETWORK` has the way in alone |
| One Service selects the pods of two workloads | Each pod's card names that pod's own workload |
| A pod has several ways in | One card for each |
| A Service of type ClusterIP | Not a way in, and has no card |

### Ways In That Are Not Detected

These ways in produce no card:

- The node port that a Service of type LoadBalancer also opens
- TCP and UDP services published through an ingress controller's ConfigMap
- Route objects of controllers other than Traefik and Contour, such as NGINX `VirtualServer`, Emissary `Mapping`, Gloo `VirtualService`, APISIX `ApisixRoute` and `CiliumEnvoyConfig`

These are shown in part:

- An Ingress backend that names its port shows no port number on the card
- A delegated Contour `HTTPProxy` shows `*` for its host

An ingress controller or gateway pod is not linked to the workloads behind it:

- A pod behind an Ingress, a Gateway or a Route names that object in its card, not the controller's pods that serve it
- The controller's pod shows how it is itself published, not which workloads it routes to
- The only link between the two is the connection drawn between them on the graph

### OpenShift Route

On OpenShift, a pod served through a `Route` carries a `ROUTE` card: the host and path the router serves, how TLS ends (edge, passthrough or reencrypt), the Route, the Service and the workload.

- Every Service a Route sends to is followed, the `alternateBackends` among them. A backend with weight 0 is left out
- A Route no router has admitted is not shown: one that lost its host to another Route is served by nothing
- A Route OpenShift made from an Ingress is shown as the Ingress, once

This needs the ClusterRole in `deploy/sentinel.yaml` to grant `routes` in `route.openshift.io` (`get`, `list`). On a cluster that is not OpenShift nothing changes.

## Pods on the Host Network

A pod on the host network shares the node's IP with the kubelet, the API server and every other host network pod there, and a flow carries only that address. K8s Sentinel tells such a pod's traffic from the node's in two ways, and what neither settles is the node's:

| Direction | How it is told |
|---|---|
| **What arrives at the node** | On a port exactly one host network pod declares, it is drawn to that pod. A port no pod declares, or more than one does, is the node's |
| **What the pod sends** | Drawn from the pod where Tetragon saw the pod's process open the connection |

This is how an ingress router on the host network (OpenShift's, on bare metal) shows up, with the traffic from outside landing on it and its connections to the pods behind each Route.

For what a pod sends, K8s Sentinel keeps a tracing policy of its own, **`sentinel-host-connections`**, which reports the TCP connections pods open from the host network:

- It is not in the Tracing Policy list, and its events are not Security Events
- Deleted, it is put back within a minute
- `uninstall.sh` removes it

Limits: a connection opened before K8s Sentinel started is the node's until it is opened again. UDP is not followed. Tested on OpenShift 4.22 with OVN-Kubernetes; not yet run on a Cilium cluster, where a flow can arrive before the event that names it and is then drawn as the node's.

## Internal Networks

An address outside the cluster that is in the list under "**Settings → Internal Networks**" is drawn in teal under the network's name. For the rules of the list, see the [Internal Networks Reference](./internal-networks-reference.md).

- The panel of such a node has an **Internal Network** field
- The legend gains **Internal network** and **to Internal network**
- The **Traffic** menu gains the four options that tell the internet from the internal networks

K8s Sentinel knows the address a connection had when it reached the cluster:

| Case | Result |
|---|---|
| The connection came through a NodePort or load balancer that replaced the client's address | It is drawn as **world via** *node* and cannot be placed in any network |
| The connection came through an ingress controller or an OpenShift router | The client's address is on the hop to the router, not on the hop from the router to the pod |

## Connection Detail Fields

Opened by clicking any line.

| Field | Description |
|---|---|
| **From / To** | The name and IP address of both ends. A pod is shown by its full name |
| **Count** | The count. On a Cilium cluster the unit is **flows**: Hubble reports each packet it traces, so one HTTP request is several flows. On a cluster with the flow agents the unit is **connections**, each counted once: a connection between pods on two nodes is reported by the agent of each node, and only the one on the node of the pod that opened it is counted |
| **Counted since** | On the live graph only: when the count began. It runs from when the pair was first seen, not from the start of the 15-minute window |
| **Last seen** | On the past only: when the connection was last seen |
| **Ports** | Destination ports with their protocol, each with its own count. The same number on two protocols is listed apart, for example `53/UDP` and `53/TCP`. A history recorded before v0.94.12 has the port number alone |
| **Blocked ports**, **Allowed ports** | On a denied connection only, see [Denied Connections](#denied-connections) |
| **Blocked by policy** | On a denied connection only: the policy that denied it. Where a default-deny drop has no rule to attribute, the panel says so and names no policy |
| **Protocol** | L7 information such as the name of a DNS lookup, see [What a DNS Lookup Shows](#what-a-dns-lookup-shows) |

### Denied Connections

A pair is drawn once, and red when any port was refused. **Blocked ports** lists the refused ports and **Allowed ports** the ports the same pair got through on. A port that was refused is not also listed under **Allowed ports**.

On the live graph, when a denied connection goes away depends on what follows:

| Case | Result |
|---|---|
| The destination answers a TCP handshake on the same port (after a pod is released from quarantine or a policy is changed, for example) | The red line goes at once |
| No such answer | It stays red for 2 minutes after the last drop |
| A refused L7 request, UDP | It stays red for 2 minutes |
| The policy that denied the connection is deleted, and no other policy governs the pod in its place | The red line goes within half a minute |
| A denial with no policy to attribute (a default-deny drop, for example) | Deleting a policy does not end it early. It goes by the rules in the rows before |

The past does not follow these rules: a pair that was denied at any time in the period is drawn as denied.

### What a DNS Lookup Shows

How much a DNS lookup shows depends on where the flows come from:

| Source of flows | What is shown |
|---|---|
| **Flow agents** (a cluster without Cilium) | DNS is read off the wire, so every lookup carries **Protocol DNS**. The agent carries about the first 30 characters of a name and drops the label that does not fit, so a longer name arrives cut short at a dot. When the lookup resolved and the name begins with a Service that exists in the cluster, K8s Sentinel gives it its end back: `web.shop.svc.cluster` is shown as `web.shop.svc.cluster.local`. Any other long name stays as it arrived. For the other limits, see [Clusters Without Cilium](../installation/without-cilium.md) |
| **Cilium (Hubble)** | The name is known only where Cilium's DNS proxy handled the lookup, and the proxy handles it only for pods that a policy with a DNS rule selects. For any other pod the lookup is a connection to port 53 and nothing more |

The built-in **DNS Visibility** template sends every pod's lookups on a Cilium cluster through the DNS proxy. For the steps, see [Show the Names of DNS Lookups](./network-topology.md#show-the-names-of-dns-lookups):

- It is a `CiliumClusterwideNetworkPolicy` that selects every pod and sets `enableDefaultDeny.egress: false`, so it blocks nothing that was allowed before
- It needs Cilium 1.16 or later
- Every DNS lookup goes through Cilium's DNS proxy, which adds a little latency
- The template is listed only on a cluster that has Cilium

## The Past

K8s Sentinel keeps every connection by the hour, allowed and denied alike. The options of the time range menu are `Last hour`, `Last 6 hours`, `Last 24 hours`, `Last 3 days` and `Last 7 days`; only the stretches the retention covers are offered: with 2 days kept, `Last 3 days` and `Last 7 days` are not in the list.

The graph of the past differs from the live graph as follows:

| Item | On the past |
|---|---|
| **A pod that no longer exists** | Still drawn, with a dashed border and faded text, the address it had, and its own name on the node. The legend gains **Deleted**. Its panel has no **Workload** row and no Quarantine button |
| **A pod that ran to an end and has not been deleted** | A Job's pod, for example: drawn with a solid border and faded text. The legend gains **Completed** |
| **Which deleted and completed pods are drawn** | By default only those a connection was refused to or from. With `Show deleted and completed pods` selected in the **View** menu, all of them |
| **Denied connections** | A pair that was denied at any time in the period is drawn as denied, with the policy that denied it as it was worked out at the time |
| **Refreshing** | Not refreshed on its own, only when "**Refresh**" is clicked |
| **Connection Detail** | Gains **Last seen** |
| **No connections** | The page says `No connections were recorded in this period.` |

| Item | Description |
|---|---|
| **Periods and counts** | A connection last seen before the period began is not drawn. Counts are kept by the whole hour, so the count of a connection that is drawn includes what it did earlier in the hour the period begins in |
| **Days kept** | Set in the **Network Topology** card under "**Settings → Event Retention**": 7 by default and at most, 1 at least, see [Event Retention Reference](./event-retention-reference.md#network-topology) |
| **Where it is stored** | `topology-history/` in K8s Sentinel's data directory, one compressed file an hour. With the default `emptyDir` it is lost when the pod is replaced, an upgrade included, so keeping days of it needs a [PersistentVolume](../installation/persistent-storage.md) |
| **Size** | Tens of kilobytes an hour on a small cluster; it grows with the number of pods that talk to each other, and with pods that come and go. An hour records at most 50,000 pairs and takes no new ones past that |
| **What was tested** | Upstream read the history for the last hour only. A week of it on a large cluster has not been timed |

## Vulnerability Marks

With Trivy Operator installed, a red bug icon appears in the top-left corner of a node when the pod's own images have Critical vulnerabilities, and the legend gains **Critical CVEs**. The Pod Detail panel shows the number of Critical vulnerabilities, and says so when the pod is also reachable from outside the cluster.

The mark follows the image each pod is itself running: a pod still running an old, unscanned image is not marked on the strength of the scan results of the new image.

## Graph Interactions

| Action | Description |
|---|---|
| **Drag a node** | Moves the node |
| **Mouse wheel** | Zooms the whole graph in and out |
| **Zoom In / Out** | The +/- buttons at the bottom left |
| **Fit View** | Scales the graph to fit the window |
| **Toggle Interactivity** | Locks or unlocks the graph |
| **Mini Map** | The thumbnail at the bottom right, showing where the view is |
| **Pointer on a node** | Only that node's connections show their count labels, and the other connections fade |
