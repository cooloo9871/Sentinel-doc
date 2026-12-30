---
id: notifications
title: Security Events
sidebar_position: 8
---

# Security Events

## About This Feature

The Security Events page shows a real-time stream of two kinds of security events: **events detected by Tetragon** (TracingPolicy violations, covering every hook kind a policy can attach to: kprobes, tracepoints, uprobes and LSM hooks) and **Cilium Network Policy denials**. Whether events are recorded in Monitoring mode or blocked in Protect mode, they all appear here in real time, and events are persisted across restarts.

Events are **deduplicated by content over a 30-second window** (the client-side port is ignored for the comparison), so a pod retrying a denied connection accumulates a count on the existing row instead of filling the list. **Alerts and Syslog fire from this list**: each fires once when an event is first recorded, and a repeat folded into an existing row notifies nobody.

---

## Real-Time Streaming

The K8s Sentinel backend collects runtime events from each node's Tetragon Agent over its **gRPC `GetEvents` stream** (which is why Tetragon must bind its gRPC to the pod network - see [Installing Tetragon](../installation/tetragon-install.md)), then uses **Server-Sent Events (SSE)** to establish a persistent one-way connection from the server to the browser, continuously pushing new events to the frontend - no polling required, ensuring events appear with minimal latency.

---

## Viewing Security Events

Navigate to the **"Security Events"** page. Events are listed in reverse chronological order with the most recent at the top.

![Security Events page](/img/features/notifications/list.png)

**Toolbar elements:**

| Element | Description |
|---|---|
| **Live / Disconnected indicator** | `Live` means the SSE connection is active and events are being received in real time; `Disconnected` means the stream dropped - wait a moment or reload the page to reconnect |
| **⏸ Pause** | Click to pause the event stream; the page freezes the current list for easier review. Click again to resume |
| **Export CSV** | Export the currently displayed event list as a CSV file for offline analysis or archiving |

**Event statistics row:** Shows the total event count in the database, broken down by Warning and Critical. When events were lost, a line at the right of the same row says so, see [Lost events](#lost-events).

The list also has rows marked `not recorded`, each for a period in which a node was not recorded, see [Time that was not recorded](#time-that-was-not-recorded).

A repeated event **keeps its place in the list** and takes its new count and time. Tetragon appending to its own export log (`/var/log/tetragon/`) is not reported as a security event.

---

## Lost events

Every event K8s Sentinel receives is stored. Events wait for the list in the order they came, and storing one costs the same whatever the size of the list.

What waits is at most 16 MiB, tens of thousands of events. Beyond that K8s Sentinel gives up the oldest waiting Warnings first, and a Critical only when nothing but Criticals is waiting.

When events were lost, a line at the right of the counts row says so:

```text
Lost since 2026/12/29 10:02:39: 1,922 critical, 12 warning
```

| Item | Content |
|---|---|
| What is counted | The events lost since K8s Sentinel started, by severity |
| When nothing was lost | The line is not there |
| An account limited to some namespaces | Is shown what was lost in those namespaces only, as it is shown the events of those |
| The K8s Sentinel log | One line for a burst of losses, not one for each event |

**The line does not show events lost when the process was killed.** The count of what was lost is kept in memory and goes with the process; after a restart it begins at zero:

| Case | Events |
|---|---|
| K8s Sentinel is stopped or restarted in the ordinary way | The events it had received are stored and written to the data directory before it exits |
| The process is killed, or runs out of memory (`OOMKilled`) | The events still waiting, and up to a second of the list's last changes, are lost. No line on the page says so |

Whether the process was killed is shown by the restart count and the last state of the Pod:

```bash
kubectl -n sentinel-system get pod
kubectl -n sentinel-system describe pod -l app=sentinel
```

When the restart count has gone up and the reason under `Last State` is `OOMKilled` or `Error`, the process was killed. When it was killed for its memory, raise the memory limit as described in [Resources of K8s Sentinel](../prerequisites.md#resources-of-k8s-sentinel).

The events each source lost are shown on the [Event Sources](./namespace-view.md#lost-events) page.

---

## Time that was not recorded

Each period in which K8s Sentinel did not read a node's Tetragon agent is a row of the list, where it happened in time:

```text
demo-worker · not recorded · 2026/12/30 08:36:02 – 08:36:07 · 5 s
```

![Rows marked not recorded in the Security Events list, the period that still lasts as the first row](/img/features/notifications/not-recorded.png)

What a policy stopped or recorded on that node in that time is in no list and cannot be filled in.

| Item | Detail |
|---|---|
| What a row holds | The node's name, `not recorded`, when the period began and ended, and how long it was |
| Which periods are rows | Each period of a second or more. A shorter one is not a row |
| A period that still lasts | Is the first row and has its start only |
| Nodes whose periods begin and end in the same second | Share a row. A row of more than three nodes counts them, and names them when clicked |
| Filters | The rows are shown whatever the filters are |
| Who sees them | Every account that can view Security Events, also one limited to some namespaces |
| How long they are kept | For as many days as security events, counted from the end of the period |
| Whose clock | K8s Sentinel's own. An event's time is that of its node |

The rows are not events:

- They are not counted in the numbers at the top of the page, nor on the Dashboard
- They take no room in the limits of [Event Retention](./event-retention.md)
- They raise no alert and are not sent to syslog
- They are not in the file "**Export CSV**" writes

### What makes a period

| Case | Where the period begins and ends |
|---|---|
| An agent's stream ends (the agent restarts, is replaced, or the connection breaks) | From the last message of that stream, or from its end when it carried none, to the opening of the next stream |
| An agent runs and K8s Sentinel has never read it | From when K8s Sentinel found the agent. For the agents that are there when K8s Sentinel starts, from when their Pod was made and no earlier than K8s Sentinel last ran |
| K8s Sentinel itself restarts or is upgraded, with its data on [persistent storage](../installation/persistent-storage.md) | One period on every node, from the time K8s Sentinel last wrote before it stopped. An ordinary update leaves less than a second, and a period of under a second is not a row, so there is no `not recorded` row after an update |
| A node leaves the cluster | The node's period ends then |
| A node is in the cluster without an agent | The node's period stays open |
| A stream opens and ends within 10 seconds without a message | The period stays open |

The Event Sources page shows the last period of each node as **Not recorded** on the node's card, and **Reconnecting** while the stream is down, see [Event Sources](./namespace-view.md#time-that-was-not-recorded).

`GET /api/security-events/unrecorded` returns the periods, each with `node`, `from` and `to`. A period that still lasts has no `to`.

### Known limits

- A node keeps 100 periods. Past that the two closest to each other are joined, and the time between them is then shown as not recorded although it was. This can be much more than was missed: in the upstream test, 300 periods of 10 seconds, 5 minutes apart, on one node showed 17 h 30 min where 50 min were not recorded
- An agent that answers but sends nothing cannot be told from a quiet node: it is not connected to again and no period is shown. **Last event** on its Event Sources card is what is known
- Without the state file K8s Sentinel keeps (the first start after an upgrade from v0.99.0, or a damaged file), agents that were replaced while K8s Sentinel was away leave some seconds unshown: their period begins when the new agent Pod was made, not when K8s Sentinel stopped. In the upstream test this was 11 to 12 seconds a node
- With the default `emptyDir`, a K8s Sentinel Pod that is replaced leaves no period: nothing says when the old one stopped
- After a downgrade to v0.99.0, the restart of v0.99.0 itself is in no period, and a period that was open stays open until v0.100 runs again
- The rows are not on the Dashboard, in the CSV export, in alerts or in syslog

---

## Filtering Events

Three filters at the top of the page can be applied simultaneously (AND logic):

| Filter | Description |
|---|---|
| **Search pod name...** | Enter a Pod name keyword to instantly filter matching events |
| **All namespaces** | Select a specific Namespace from the dropdown to show only events from that Namespace |
| **Filter** | Opens a filter panel with **Severity** checkboxes (`Warning` / `Critical`) and **Rule** type checkboxes (`Process` / `File` / `Network` / `Kernel`) |

---

## Event Table Columns

| Column | Description |
|---|---|
| **Severity** | Severity level: `Warning` or `Critical` |
| **Rule / Detail** | The rule type that triggered the event (Process Rule / File Rule / Network Rule) and a summary - e.g., the binary name executed or the connection destination IP |
| **Namespace** | The Namespace of the Pod that triggered the event |
| **Pod / Container** | The Pod name and Container name that triggered the event |
| **Policy** | The TracingPolicy name that matched this event |
| **Time** | When the event occurred (relative time, e.g., "just now", "5m ago") |

**Click any event row** to expand an inline detail panel:

![Event detail panel](/img/features/notifications/detail.png)

The panel shows the raw event data: **Binary** (full executable path and arguments), **Parent** (full parent process command line), **User** (user and uid), **Namespace**, **Pod / Container**, **Policy**, **Function** (the kernel function that fired, e.g. `__x64_sys_execve`), **Hook** (hook type, e.g. kprobe), **Node**, and **Time**.

A binary, its arguments, its parent and a file path are kept up to 4096 bytes each, and the other texts up to 1024 bytes. A longer text is cut and ends in `… [truncated]`.

Events from LSM hooks also show what the call actually touched - e.g. `file_open` shows `File (open): /etc/shadow`, and `socket_connect` shows `Destination: 10.0.0.5:443`.

The bottom-right of the panel has a "**Quarantine this pod**" button to network-isolate the Pod that triggered the event - see [Pod Quarantine](./quarantine.md).

---

## Event Severity Levels

| Level | Description |
|---|---|
| **Warning** | Violations recorded in Monitoring mode - e.g., executing an unexpected program, accessing an unexpected file path, or initiating an unusual network connection. Requires further review |
| **Critical** | **Behavior actively blocked in Protect mode** (the process was terminated by Tetragon's Signal / NotifyEnforcer actions) - reported as Critical on every hook kind. Requires immediate review |

---

:::info
The number of retained events and retention period can be configured under **Settings → Event Retention**. The default is up to 500 Warning events, 300 Critical events, and a TTL of 7 days.
:::
