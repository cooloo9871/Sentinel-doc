---
id: admission-events
title: Admission Events
sidebar_position: 12
---

# Admission Events

## About This Feature

The Admission Events page records and displays violation events from Kubernetes **ValidatingAdmissionPolicy**. Events come from two sources:

- **Kubernetes Warning Events** (default): works without any setup, but only covers violations that raise a Warning Event
- **Audit Webhook**: pointing the kube-apiserver audit webhook at K8s Sentinel covers every violation, including requests rejected straight from `kubectl apply`. It is required for a complete record of violations. The audit webhook takes only requests that carry its token; a request without it is refused and nothing of it is stored. On OpenShift, the audit forwarders the installers add read the audit log

The **Source** filter on the page shows which pipeline each event came from.

---

## Viewing Admission Events

Navigate to **"Admission Events"** to see the list of captured admission violation events.

![Admission Events page](/img/features/admission-events/list.png)

**Page elements:**

| Element | Description |
|---|---|
| **Event counters** | Summary banner showing total events, Warning count, and Critical count. When an audit request was not read in full, a line at the right of the same row says so, see [Audit requests not read in full](#audit-requests-not-read-in-full) |
| **Search box** | Filter by resource name or policy name keyword |
| **Namespace dropdown** | Filter events by a specific Namespace |
| **Event type dropdown** | Show all events or a specific event type |
| **Source dropdown** | Toggle between event sources (Audit Log) |

---

## Event Severity

Severity follows the binding's **validation action**:

| Severity | Description |
|---|---|
| **Critical** | Validation action `Deny`: the request was **actually blocked** by the API Server |
| **Warning** | Validation action `Audit`: the request was allowed, but the violation was recorded |

Events are deduplicated over a 30-second window and persisted (a request refused and the same request let through with a warning within 30 seconds are two events); the default retention is 500 Warning events and 500 Critical events with a 30-day TTL, set under [Event Retention](./event-retention.md). The two severities are counted separately: when one is full, only the oldest event of that severity is removed, so a flood of warnings does not push a critical event out.

A policy's message is kept up to 5120 bytes and the other texts up to 1024 bytes. A longer text is cut and ends in `… [truncated]`.

---

## Audit requests not read in full

When an audit request was not read in full, a line at the right of the counts row says so:

```text
Not read in full since 2026/12/29 22:56:20: 1 audit request
```

![The Admission Events page, with Not read in full since 2026/12/29 22:56:20: 1 audit request at the right of the counts row](/img/v0.99/features/admission-events/not-read-in-full.png)

| Item | Content |
|---|---|
| What is counted | Requests, not events. What was in the part not read, and how many events, is not known |
| Requests that count | A request with an event over 4 MiB in it, and a request that could not be read to its end as audit events. The other events of the request are recorded as usual |
| Counted since | The start of K8s Sentinel. After a restart it begins at zero, and the line is not there when nothing was lost |
| Accounts that see it | Only accounts with access to the whole cluster. The namespace of what was not read is not known |

For the limits on what is taken, see [Audit Webhook Reference](../installation/audit-webhook-reference.md#limits-on-what-is-taken).

---

## Configuring Kubernetes Audit Log

Complete violation coverage (including requests rejected straight from `kubectl apply`) requires configuring the kube-apiserver's Audit Policy and Webhook on every control plane node, with the token in the URL of the webhook. For the steps, see [Wiring Up the API Server Audit Log](../installation/audit-webhook.md).

Whether the audit log arrives is shown in the **Audit log** block under "**Cluster → Event Sources**": **Receiving**, **Refused**, **Stopped** or **Nothing Received**. When this page keeps showing no events from the `audit log` source, follow [Troubleshooting an Audit Log That Does Not Arrive](../installation/audit-webhook-troubleshooting.md).

---

:::info
Admission Events retention settings (the maximum number of Warning and of Critical events, and the TTL) can be configured in **Settings → Event Retention** in the "Admission Events" card.
:::
