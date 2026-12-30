---
id: namespace-view
title: Event Sources
sidebar_position: 9
---

# Event Sources

## Overview

The Event Sources page answers the most important question for a security console: **is K8s Sentinel actually receiving events right now?** It shows the live state of the event sources: the Tetragon agent on every node, Hubble Relay, and the audit log of the API server. It also lists the status of the vulnerability scanner, **Trivy Operator**.

A source that is connected can still be dropping events, so the page also shows how many events each source **lost** since K8s Sentinel started, see [Lost Events](#lost-events).

A Pod's Kubernetes readiness only says the agent is up - **not that the event stream is connected**. A blocking NetworkPolicy, a wrong gRPC address, or a TLS mismatch all leave the agent looking healthy while not a single event arrives. This page shows the **real state of the streams**, avoiding the worst failure mode: looking like it is monitoring while it is blind.

---

## Viewing Event Sources

Open "**Cluster → Event Sources**":

![Event Sources page](/img/v0.99/features/namespace/event-sources.png)

### Tetragon agents section

**Summary cards**: `Healthy` / `Unhealthy` / `Total Agents` (Tetragon is a DaemonSet, so the total usually equals the node count).

**Per-node card fields**:

| Field | Description |
|---|---|
| **Node name** | The node the agent runs on, with a health badge (`Healthy` / `Unhealthy` / `Stream Down` / `Losing Events`) |
| **Pod** | The Tetragon Pod on that node |
| **Restarts** | Pod restart count; shown in orange when non-zero |
| **Ingestion** | **The event stream state**: `Connected` means K8s Sentinel's gRPC stream to this agent is live; `Stream Down` (red) means the Pod is Ready but the stream is broken, with the consecutive-failure count and the last error |
| **Last event** | When an event last actually arrived (informational only: health is **connection liveness, not event volume**, so a calm cluster is never mistaken for a broken one) |
| **Started** | The Pod's last start time |
| **Events lost** / **Last loss** | Only when events were lost: how many, and when the last loss was |

### Hubble section

A standing **Hubble Relay** status card: connection state, last flow time, consecutive failures, and last error. This is the data source for Network Topology. When Hubble sends a lost-events notice, the card shows **Flows lost** and **Last loss**, and the badge is `Losing Flows` while the last loss is within five minutes.

**Nodes** is how many of the nodes Hubble Relay reaches, out of how many (for example `2 of 2`); Relay is asked every 30 seconds. When Relay cannot reach a node its stream stays connected, only without that node's flows. The badge is then `Nodes Missing` and the card names the nodes, and the Dashboard and Network Topology show the same message. Check that the Cilium agent is running on that node and that TCP 4244 is open between the nodes, see [Open the Ports Between the Nodes](../installation/cilium-install.md#open-the-ports-between-the-nodes).

On a cluster without Cilium, this section reads as a muted "Not detected": that is a configuration fact, not a broken stream, so it is not shown as a red alarm.

### Audit log section

Every cluster has an **API server** card, which shows whether the audit log of kube-apiserver reaches the [audit webhook](../installation/audit-webhook.md):

![The Audit log block of the Event Sources page, the API server card showing Receiving and Last batch](/img/features/namespace/audit-log-receiving.png)

| Status | Description |
|---|---|
| **Receiving** | Batches with the token are arriving |
| **Refused** | Requests arrive with a wrong token or without one, and no batch is taken |
| **Stopped** | Batches were arriving and have stopped |
| **Nothing Received** | No batch in the last 24 hours, or none ever |

The card also shows `Last batch` (the time of the last batch that was taken) and `Last refused` (the time of the last request that was refused). When the state is **Refused**, the last line gives the reason.

For what to do in each state, see [Troubleshooting an Audit Log That Does Not Arrive](../installation/audit-webhook-troubleshooting.md). For how the states are decided, see [States of the audit log](../installation/audit-webhook-reference.md#states-of-the-audit-log).

A cluster with [audit forwarders](../installation/audit-webhook-reference.md#the-audit-forwarder-on-openshift) (OpenShift) also shows one card per control-plane node:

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
| **Audit log** | Events a forwarder gave up beyond the 5000 it keeps while K8s Sentinel cannot be reached |

A lost event is in no list and cannot be recovered. The count says the lists are incomplete for that node and that time.

---

## Behavior When a Stream Fails

- **A red banner appears on the Dashboard the moment any stream has failed, or the audit log is Refused or Stopped**, and the Tetragon stat card reflects streams rather than plain Pod readiness
- One unreachable Tetragon agent **does not interrupt event collection from the other nodes**, and nodes that join later are connected to automatically; scaled-down nodes are pruned automatically
- A recovered source clears its failure streak
- Programmatic access: `GET /api/ingestion/health` returns every source's status

:::warning
When a node shows `Stream Down` or `Unhealthy`, security events from every Pod on that node are **not being detected**, and TracingPolicy Protect mode is **ineffective** there: a real protection gap. Check first: the Tetragon gRPC address (`0.0.0.0:54321`, see [Installing Tetragon](../installation/tetragon-install.md)), NetworkPolicies blocking K8s Sentinel's connection to the node, and TLS settings.
:::
