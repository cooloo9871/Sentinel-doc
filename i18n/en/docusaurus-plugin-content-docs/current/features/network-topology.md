---
id: network-topology
title: Viewing the Network Topology
sidebar_position: 10
---

# Viewing the Network Topology

This page shows how to look at the cluster's network connections on the "**Network Topology**" page: finding a pod, reading how a pod is reached from outside the cluster, reading a connection and the policy that denied it, filtering by direction, and looking at the past. For the legend, the fields and the rules, see the [Network Topology Reference](./network-topology-reference.md); for how the screen is designed, see [About Network Topology](./network-topology-concepts.md).

## See the Connections Now

Open "**Network Topology**". The connections observed in the last 15 minutes are drawn as a graph, refreshed every 60 seconds.

![Network Topology overview, pod nodes carrying the workload's name](/img/features/network-topology/overview.png)

Each pod is a node, carrying its namespace and the name of the workload the pod belongs to. Two replicas of one workload are two nodes with the same name.

## Find a Pod

In the search box of the toolbar, type part of any of these names:

- the pod's name
- the name of the workload the pod belongs to
- the name of a Service that selects the pod

The graph keeps the pods that match and their connections, and the number of matches is shown beside the search box.

![Searching by the Service name web-frontend finds the two pods of the workload web](/img/features/network-topology/search.png)

## Read How a Pod Is Reached from Outside the Cluster

1. Click the pod's node. The **Pod Detail** panel opens on the right.
2. Read the pod's full name under **Pod**, and the kind and name of its workload under **Workload**.
3. Under **Exposure**, read each card from top to bottom: the way in, the route objects, the Service, the workload.

![Pod Detail of the api pod: the Workload is Deployment api, and the Exposure card runs through the Ingress, the Service and the Deployment](/img/features/network-topology/pod-detail.png)

A card is one way in. When a pod has several, the heading reads `Exposure · N ways in` and each way in has a card of its own. For what the card of each kind holds, see [Exposure Cards](./network-topology-reference.md#exposure-cards).

## Read a Connection

Click the line between two nodes. The **Connection Detail** panel opens on the right, with the name and IP address of both ends, the count, and the count of each port.

![Connection Detail panel](/img/features/network-topology/connection-detail.png)

For the fields, see [Connection Detail Fields](./network-topology-reference.md#connection-detail-fields).

## See Which Policy Denied a Connection

1. Click the red dashed line.
2. Read the refused ports under **Blocked ports**, and the ports the same pair got through on under **Allowed ports**.
3. Read the name of the policy that denied the connection under **Blocked by policy**.

![A denied connection: Blocked ports, Allowed ports and the policy that denied it](/img/features/network-topology/blocked-allowed.png)

For when a red line goes away, see [Denied Connections](./network-topology-reference.md#denied-connections).

## Filter by Direction

Open the **Traffic** menu in the toolbar and choose the direction to keep.

![The Traffic menu](/img/features/network-topology/traffic.png)

For the connections each option keeps, see [Traffic Menu](./network-topology-reference.md#traffic-menu).

Once "**Settings → Internal Networks**" lists your organisation's own networks, an outside address in one of them is drawn in teal under that network's name, and the **Traffic** menu offers the internet and the internal networks apart. Click such a node and the panel shows the **Internal Network** field. For the steps, see [Setting the Internal Networks](./internal-networks.md).

![An outside address in the Office network](/img/features/network-topology/internal-network.png)

## Look at the Past

1. Open the first menu in the toolbar and choose `Last hour`, `Last 6 hours`, `Last 24 hours`, `Last 3 days` or `Last 7 days`.

   ![The time range menu](/img/features/network-topology/range.png)

2. Click a red dashed line and read when the connection was last seen under **Last seen**.

   ![The graph for Last hour: a deleted pod and a completed pod, a refused connection and its Last seen](/img/features/network-topology/history.png)

3. To draw every deleted and completed pod, open the **View** menu and select `Show deleted and completed pods`.

   ![On the past, the View menu gains Show deleted and completed pods](/img/features/network-topology/show-deleted.png)

The graph of the past is read again only when you click "**Refresh**". For how it differs from the live graph, see [The Past](./network-topology-reference.md#the-past).

## Show the Names of DNS Lookups

On a Cilium cluster, every pod's DNS lookups show their name once the built-in **DNS Visibility** template is applied:

1. Open the **Network Policy** tab of "**Policies → Templates**".
2. On the **DNS Visibility** card, click "**Use Template**".
3. In the YAML editor that opens, click "**Apply**".
4. Back on "**Network Topology**", click a line that leads to a DNS pod. The panel shows **Protocol DNS** and the name asked for.

![A DNS lookup after DNS Visibility is applied](/img/features/network-topology/dns-lookup.png)

The policy needs Cilium 1.16 or later. For what it holds and what each source of flows shows of a lookup, see [What a DNS Lookup Shows](./network-topology-reference.md#what-a-dns-lookup-shows).

## See the Pods with Critical Vulnerabilities

With Trivy Operator installed, a pod whose own images have Critical vulnerabilities carries a red bug icon in the top-left corner of its node. Click the pod and the panel shows the number of Critical vulnerabilities.

![A pod with the vulnerability mark and its detail panel](/img/features/network-topology/vulnerability-marker.png)

The full list of vulnerabilities is in [Workload Vulnerabilities](./vulnerabilities.md).

## Quarantine a Pod

Click the pod's node and, in the **Pod Detail** panel, click "**Quarantine this pod**". For the steps and the states that follow, see [Quarantine](./quarantine.md).
