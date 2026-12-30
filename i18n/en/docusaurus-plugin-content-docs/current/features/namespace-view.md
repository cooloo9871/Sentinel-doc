---
id: namespace-view
title: Event Sources
sidebar_position: 9
---

# Event Sources

## Overview

The Event Sources page answers the most important question for a security console: **is K8s Sentinel actually receiving events right now?** It shows the live state of the event sources: the Tetragon agent on every node, Hubble Relay, and the API server (its audit log). It also lists the status of the vulnerability scanner, **Trivy Operator**.

A source that is connected can still be dropping events, so the page also shows how many events each source **lost** since K8s Sentinel started, see [Lost Events](#lost-events).

A Pod's Kubernetes readiness only says the agent is up - **not that the event stream is connected**. A blocking NetworkPolicy, a wrong gRPC address, or a TLS mismatch all leave the agent looking healthy while not a single event arrives. This page shows the **real state of the streams**, avoiding the worst failure mode: looking like it is monitoring while it is blind.

---

## Viewing Event Sources

Open "**Cluster → Event Sources**":

![Event Sources page](/img/features/namespace/event-sources.png)

### Tetragon agents section

**Summary cards**: `Healthy` / `Unhealthy` / `Total Agents` (Tetragon is a DaemonSet, so the total usually equals the node count).

**Per-node card fields**:

| Field | Description |
|---|---|
| **Node name** | The node the agent runs on, with a badge: `Healthy`, `Reconnecting`, `Losing Events`, `Not Ready`, or the Pod's phase when the Pod is not Running |
| **Pod** | The Tetragon Pod on that node |
| **Restarts** | Pod restart count; shown in orange when non-zero |
| **Ingestion** | **The event stream state**: `Connected` means K8s Sentinel's gRPC stream to this agent is live; `Reconnecting` (amber) means the Pod is Ready but the stream is broken and K8s Sentinel is connecting again; the card then also shows **Consecutive failures** and the last error |
| **Last event** | When an event last actually arrived (informational only: health is **connection liveness, not event volume**, so a calm cluster is never mistaken for a broken one) |
| **Started** | The Pod's last start time |
| **Events lost** / **Last loss** | Only when events were lost: how many, and when the last loss was |
| **Not recorded** | The node's last period that was not recorded, for example `2026/12/30 08:36:02 – 08:36:07`. A period that still lasts has its start only and is amber. The row is absent on a node without such a period, see [Time that was not recorded](#time-that-was-not-recorded) |

![A Tetragon agent card showing Reconnecting, Consecutive failures and Not recorded](/img/features/namespace/agent-reconnecting.png)

#### Time that was not recorded

The time in which K8s Sentinel has no stream to a node's agent is a period of that node that was not recorded. What a policy stopped or recorded on that node in that time is in no list and cannot be filled in: the agent's stream has no replay.

| Item | Detail |
|---|---|
| Connecting again | K8s Sentinel watches the agent Pods. A new, replaced or restarted agent is connected to as soon as it is Running, and a stream that ends is connected again at once |
| A connection that died without being closed (a node that lost power, a network that drops the packets) | Found within about 25 seconds and connected again |
| An agent whose process is stopped while its node still answers | Found after about 6 minutes |
| **Not recorded** on the card | The node's last period |
| Where each period is shown | The [Security Events](./notifications.md#time-that-was-not-recorded) page has a row for each period of a second or more, where it happened in time |

For what makes a period, how long periods are kept and the known limits, see [Time that was not recorded on Security Events](./notifications.md#time-that-was-not-recorded).
### Hubble section

A standing **Hubble Relay** status card: connection state, last flow time, consecutive failures, and last error. This is the data source for Network Topology. When Hubble sends a lost-events notice, the card shows **Flows lost** and **Last loss**, and the badge is `Losing Flows` while the last loss is within five minutes.

**Nodes** is how many of the nodes Hubble Relay reaches, out of how many (for example `2 of 2`); Relay is asked every 30 seconds. When Relay cannot reach a node its stream stays connected, only without that node's flows. The badge is then `Nodes Missing` and the card names the nodes, and the Dashboard and Network Topology show the same message. Check that the Cilium agent is running on that node and that TCP 4244 is open between the nodes, see [Open the Ports Between the Nodes](../installation/cilium-install.md#open-the-ports-between-the-nodes).

On a cluster without Cilium, this section reads as a muted "Not detected": that is a configuration fact, not a broken stream, so it is not shown as a red alarm.

### API Server section

The **API Server** section shows whether the audit log of kube-apiserver reaches the [audit webhook](../installation/audit-webhook.md). The Admission Events whose source is `API Server` come from here.

On a cluster whose API servers can be told apart, each API server has a card under the name of its node:

![The API Server section of the Event Sources page, one card for each of three control-plane nodes, all showing Receiving](/img/features/namespace/api-server-receiving.png)

| Status | Colour | Description |
|---|---|---|
| **Receiving** | Green | This API server's batches arrive: one of its own came in the last 2 minutes |
| **Stopped** | Red | Its batches were arriving and none has come for 2 minutes, while other API servers' do |
| **Nothing Received** | Red | None of its batches has ever arrived, or none for a day, while other API servers' do |
| **Nothing Received** | Grey | Not heard yet, and still within its 2 minutes: K8s Sentinel has just started, or this API server has |

The card also shows `Last batch` (the time of its last batch) and `Last refused` (the time a request was refused for its token after this API server's last batch). A red and a grey **Nothing Received** differ by colour only.

On a cluster whose API servers cannot be told apart, and while no batch gets in at all, the section has the single **API server** card, which stands for the audit log of the whole cluster:

| Status | Description |
|---|---|
| **Receiving** | Batches with the token are arriving |
| **Refused** | Requests arrive with a wrong token or without one, and no batch is taken |
| **Stopped** | Batches were arriving and have stopped |
| **Nothing Received** | No batch in the last 24 hours, or none ever |

This card also shows `Last batch` (the time of the last batch that was taken) and `Last refused` (the time of the last request that was refused). When the state is **Refused**, the last line gives the reason.

For which clusters list the API servers one by one and which keep the single card, see [A card for each API server](../installation/audit-webhook-reference.md#a-card-for-each-api-server). For what to do in each state, see [Troubleshooting an Audit Log That Does Not Arrive](../installation/audit-webhook-troubleshooting.md). For how the states are decided, see [States of the audit log](../installation/audit-webhook-reference.md#states-of-the-audit-log).

A cluster with [audit forwarders](../installation/audit-webhook-reference.md#the-audit-forwarder-on-openshift) (OpenShift) shows one forwarder card per control-plane node, and no cards of single API servers:

| Status | Description |
|---|---|
| **Reporting** | The forwarder is reporting |
| **Losing Events** | Within the last five minutes the forwarder gave up events because it could not reach K8s Sentinel |
| **Not Reporting** | The forwarder has not reported for 90 seconds |

The card of a forwarder also shows `Last heard` (when the forwarder last reported), and **Events lost** and **Last loss** when events were lost.

### Vulnerability scanner section

The **Vulnerability scanner** section at the bottom of the page shows the status of the vulnerability scanner in a **Trivy Operator** card (the data source is the `VulnerabilityReport` resources):

| Status | Description |
|---|---|
| **Reporting** | Trivy Operator is producing reports normally |
| **Not detected** | Trivy Operator was not found in the cluster (not being installed is a configuration fact, not a fault) |
| **No reports yet** | Installed, but no report has been written yet |
| **Not permitted** | K8s Sentinel's ClusterRole lacks the rule to read reports; re-apply `deploy/sentinel.yaml` |
| **Error** | An error occurred while reading the reports |
| **Stale** | No new report has been written for 7 days; with the operator's default daily rescan, this means it has stopped working |

The card also shows `Reports` (the number of reports), `Newest report` (the time of the newest report) and `Workloads not fully scanned` (the number of workloads not fully scanned). For installation and troubleshooting, see [Installing Trivy Operator](../installation/trivy-operator.md).

---

## Lost Events

A connected source has not necessarily delivered every event. When a source lost events since K8s Sentinel started, its card shows how many and when the last loss was. A source that lost events within the last five minutes is marked `Losing Events` (`Losing Flows` for Hubble), and the Event Sources card on the Dashboard turns red and names it.

| Source | What is counted |
|---|---|
| **Tetragon** | Each agent's own drop counters: the kernel buffer or the agent's queue filled, or K8s Sentinel read too slowly. They are read from the agent's metrics port (2112, or the environment variable `TETRAGON_METRICS_PORT`). An agent whose metrics cannot be read shows no count |
| **Hubble** | The lost-events notices Hubble sends |
| **K8s Sentinel itself** | Events given up when more than 16 MiB of events were waiting for the Security Events list. The Security Events page also shows what was lost in one line, see [Lost events](./notifications.md#lost-events) |
| **API Server** | Events a forwarder gave up beyond the 5000 it keeps while K8s Sentinel cannot be reached |

A lost event is in no list and cannot be recovered. The count says the lists are incomplete for that node and that time.

---

## Behavior When a Stream Fails

- A red banner appears on the Dashboard the moment any of these is the case: the Tetragon stream or the flow stream has failed, the **API server** card is Refused or Stopped, an API server is not sending its audit log, or Hubble Relay cannot reach a node
- The Tetragon stat card reflects streams rather than plain Pod readiness
- One unreachable Tetragon agent **does not interrupt event collection from the other nodes**, and nodes that join later are connected to automatically; scaled-down nodes are pruned automatically
- A recovered source clears its failure streak
- Programmatic access: `GET /api/ingestion/health` returns every source's status. Where the API servers are listed one by one, each is a source of kind `audit-apiserver`, in place of the single `audit-webhook` source

:::warning
While a node's card shows `Reconnecting`, K8s Sentinel receives no events from that node and that time is not recorded. While the agent's Pod is not running, the Tracing Policies are not in effect on that node. Check in this order: that the node's Tetragon Pod is running, the Tetragon gRPC address (`0.0.0.0:54321`, see [Installing Tetragon](../installation/tetragon-install.md)), NetworkPolicies blocking K8s Sentinel's connection to the node, and TLS settings.
:::
