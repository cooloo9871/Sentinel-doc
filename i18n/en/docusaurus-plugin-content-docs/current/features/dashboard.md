---
id: dashboard
title: Dashboard Overview
sidebar_position: 1
---

# Dashboard Overview

## About This Page

The Dashboard is the home page after logging in to K8s Sentinel. It provides a real-time overview of cluster security monitoring status, including whether the event sources are delivering, security event counts, and how many policies are in Protect - letting you assess the security posture of your entire cluster at a glance. It also previews the latest Tracing Policies, Admission Policies, Network Policies, the current Quarantine state, and a vulnerability scan summary.

---

## Statistics Cards

After logging in, the top of the Dashboard displays four statistics cards providing a real-time snapshot of cluster status.

![Dashboard statistics cards](/img/features/dashboard/overview.png)

| Card | Description |
|---|---|
| **Event Sources** | How many of the cluster's event sources are delivering, out of how many (for example `3 / 3`), each kind counted once: Tetragon, the flow stream (Hubble or the flow agents), the API server (its audit log) and Trivy Operator. A flow stream or a Trivy Operator the cluster does not have is not counted; the API server is counted on every cluster. Shown in red when any source is not delivering, and in grey with `No API server events` only when the API server sent no batch in the last 24 hours. A red banner appears as well when a stream (Tetragon or the flow stream) has failed, the audit log is refused or has stopped, an API server is not sending its audit log, or Hubble Relay cannot reach a node. The state of each source is on the "Cluster → Event Sources" page |
| **Security Events** | Total number of security events (kprobe violations) recorded so far; includes both Warning and Critical events |
| **Admission Events** | Total number of Kubernetes admission control violations recorded by ValidatingAdmissionPolicy (VAP) |
| **Policies in Protect** | How many Tracing Policies are in Protect, out of how many (for example `2 / 4`); shown in red while any policy is in Protect |

How the Event Sources card decides that a source is delivering:

| Source | Counted as delivering when |
|---|---|
| **Tetragon** | Every node's agent is ready, its event stream is connected, and it lost no events within the last five minutes. Otherwise the card names the nodes where it is not |
| **Flow stream** | The stream from Hubble Relay or the flow agents is connected, lost no flows within the last five minutes, and Hubble Relay reaches every node. When it does not, the card names the nodes |
| **API Server** | The batches of the API server are arriving. Where the API servers are listed one by one, the batches of every one are arriving. On a cluster with audit forwarders (OpenShift), every node's forwarder is reporting and gave up no events within the last five minutes |
| **Trivy Operator** | Its reports can be read and a new one has been written within the last 7 days |

What the card shows when the API server is not delivering:

| The card shows | Colour | Meaning |
|---|---|---|
| `API Server refused` | Red | Requests are refused for their token and no batch is taken |
| `API Server stopped` | Red | Batches were arriving and have stopped |
| `API Server on <node>` | Red | The batches of some API servers arrive, and the API servers on the named nodes are not sending. On a cluster with audit forwarders, the forwarders on the named nodes are not reporting |
| `No API server events` | Grey | No batch was sent in the last 24 hours. Admission Events is then incomplete |

A request that is refused while batches arrive does not turn the card red.

![The Dashboard with the red banner, the Event Sources card showing API Server refused](/img/features/dashboard/api-server-refused.png)

The red banner names an agent only once its stream has failed. An agent Pod that has not started since K8s Sentinel did is named on the Event Sources card and on the Event Sources page, not in the banner.

For what to do in each state, see [Troubleshooting an Audit Log That Does Not Arrive](../installation/audit-webhook-troubleshooting.md).

How many events each source lost, and when, is on the Event Sources page, see [Lost Events](./namespace-view.md#lost-events).

The Dashboard shows only the cards and lists the account's [role](./roles.md) can view.

---

## Vulnerabilities Card

![Vulnerabilities card on the Dashboard](/img/features/dashboard/vulnerabilities-card.png)

The Dashboard shows a **Vulnerabilities** card, with data from Trivy Operator's scan reports (see [Workload Vulnerabilities](./vulnerabilities.md)):

- **Critical and High vulnerability totals**
- The number of workloads that have a Critical finding and are also **externally exposed** (shown in red when greater than 0)
- The number of workloads that are **not fully scanned**
- The **5 workloads** to fix first, with the columns `Workload`, `Namespace`, `Critical`, `High` and `Fixable`; exposed ones carry an `Exposed` badge

This card is **always shown**: when there is no scanner it states "Scanning is not enabled" instead of presenting an empty table that could be mistaken for "the cluster is clean". Click the button in the card's top-right corner to jump to the Vulnerabilities page.

---

## Tracing Policy Overview

The Dashboard shows the most recently created TracingPolicies (up to 4), including Name, Scope, Mode, Namespace, and creation time. Click **"View all →"** in the top-right corner to navigate to the full TracingPolicy list.

If no TracingPolicies have been created yet, this section displays a **"Create your first policy"** guide button.

![Create your first policy button](/img/features/dashboard/create-first-policy.png)

---

## Admission Policy Overview

The Dashboard shows an Admission Policy summary (Policy count and Binding count). If none exist, it shows a "No admission policies" prompt. Click **"View all →"** to navigate to the Admission Policy page.

---

## Network Policy Overview

Shows a summary of the Cilium Network Policies in the cluster. If none exist, it shows a "No network policies" prompt. Click **"View all →"** to navigate to the [Network Policy](./network-policy.md) page.

---

## Quarantine Status

Shows the Pods currently under quarantine. While a quarantine is not in force yet, the card says `N pods quarantined, M still on the network`, see [Quarantine Status](./quarantine.md#quarantine-status). When nothing is quarantined, it shows "Nothing is quarantined". Click **"View all →"** to navigate to the [Quarantine](./quarantine.md) page.

---

## How Data Updates

Dashboard statistics are retrieved by the backend querying the Kubernetes API Server and the internal event database. To get the latest data, click the **"Refresh"** button in the top-right corner of the page to trigger an immediate live query, ensuring all cards reflect the current cluster state.
