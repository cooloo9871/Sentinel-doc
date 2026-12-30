---
id: syslog-reference
title: Syslog Reference
---

# Syslog Reference

The list, the form and the protocols of the "**Settings → Syslog**" page. For the steps, see [Setting Up Syslog Forwarding](./syslog.md). The message format of the Audit Log, where its delivery is guaranteed and the known limits are in the [Audit Log Syslog Forwarding Reference](./audit-log-syslog-reference.md).

Viewing the page takes View on Notifications, which the built-in Viewer does not have, see [Roles and Permissions Reference](./roles.md). "**+ New Config**" and the **Actions** column take Manage on Notifications. Creating, changing or deleting a config that has `Audit Log` ticked, and ticking `Audit Log` on a config, take View on System as well; without it the request is refused with HTTP `403`. An account limited to namespaces does not see this page.

## Config List

Each config is a row of the table. A disabled config is shown fainter. With no configs the page shows `No syslog configs.`

| Column | Content |
|---|---|
| **Name** | The config's name |
| **Host** | The syslog server as `<host>:<port>`, followed by the protocol, `UDP` or `TCP` |
| **Event type** | What is forwarded: `Security Events`, `Admission Events`, `Audit Log` |
| **Severity** | The severities forwarded: `Warning`, `Critical`. Empty for a config that forwards the Audit Log only |
| **Namespaces** | The namespaces forwarded. `All` when none is named. Empty for a config that forwards the Audit Log only |
| **Policies** | The policies forwarded. `All` when none is named. Empty for a config that forwards the Audit Log only |
| **Status** | `Enabled` or `Disabled`, the delivery state and the behind state of the Audit Log, see below |
| **Actions** | **Test**, **Edit**, **Disable** (**Enable** on a disabled config), **Delete** |

### Delivery State

A config with messages that were not delivered since K8s Sentinel started is marked **N not delivered** in the **Status** column, N being the count. Hovering shows the last error and its time, for example a syslog server that refused the connection.

| Colour | Meaning |
|---|---|
| Red | The latest attempt failed too |
| Amber | A message has been delivered since the failure |

Entries of the Audit Log are not counted in this mark. Their state is the behind state below.

### Behind State of the Audit Log

While a config that has `Audit Log` ticked has not received the Audit Log up to its latest entry, the **Status** column shows **Audit Log behind since** and a time in red, for example `Audit Log behind since 2026/12/24 10:07:56`.

| Item | Content |
|---|---|
| The time | The time of the oldest entry the config has not received |
| Hovering | The last error, for example a refused connection |
| Appears | When a batch of entries has been out for more than 5 seconds without being delivered |
| Goes away | When the config has received the log up to its latest entry |

When the log is forwarded through a proxy or load balancer that ends the TCP connection, the mark does not appear even while the receiver is stopped or stuck, see the [Audit Log Syslog Forwarding Reference](./audit-log-syslog-reference.md).

## Config Form

The form opened by "**+ New Config**" and by "**Edit**" has an address of its own. When editing, the page is titled `Edit <config name>`.

| Field | Required | Description |
|---|---|---|
| **Name** | Yes | The config's name |
| **Host** | Yes | The IP address or host name of the syslog server |
| **Port** | Yes | The port of the syslog service, 1 to 65535. The default is `514` |
| **Protocol** | Yes | `UDP` or `TCP`, see [Protocols](#protocols) |
| **Event type** | Yes | `Security Events` (Tetragon security events), `Admission Events` (Admission Policy violations), `Audit Log` (every entry of the [Audit Log](./audit-log.md)). At least one is ticked |
| **Severity** | Yes | `Warning`, `Critical`. At least one is ticked. Applies to Security Events and Admission Events only |
| **Namespaces (comma-separated)** | No | Namespace names. While empty the field shows `All namespaces` and the events of every namespace are forwarded. Applies to Security Events and Admission Events only |
| **Policies (comma-separated)** | No | Policy names. While empty the field shows `All policies` and the events of every policy are forwarded. Applies to Security Events and Admission Events only |

With only `Audit Log` ticked under **Event type**, the form does not show **Severity**, **Namespaces** and **Policies**. The Audit Log is forwarded whole and these three fields do not filter it.

In **Namespaces** and **Policies**, commas, spaces, semicolons and line breaks all separate names. On leaving the field it shows the list separated by commas, which is what is saved.

"**Save**" cannot be clicked while **Name** or **Host** is empty, while nothing is ticked under **Event type**, or while `Security Events` or `Admission Events` is ticked and nothing is ticked under **Severity**. The server checks the config as well; when it refuses, the page shows the reason.

A config saved earlier that does not meet these conditions has to be edited and completed before it can be enabled or disabled.

## Protocols

Messages for Security Events and Admission Events:

| Protocol | Behaviour |
|---|---|
| **UDP** | No connection is made and delivery is not guaranteed. Nothing is answered on success or on failure, so a syslog server that does not exist goes unnoticed |
| **TCP** | A connection is made before sending. A server that refuses the connection is recorded as not delivered |

Each syslog config has a queue of its own, at most 4 MiB, and Security Events and Admission Events are sent in the order they came:

| Case | Behaviour |
|---|---|
| The receiver is slow or does not answer | Holds up this config only, no other config and never the event lists |
| Queue full | The oldest waiting Warnings are given up before any Critical. What was given up is counted in the K8s Sentinel log |
| The config is deleted or disabled while events wait | Nothing more of what waited is sent |
| The config is changed while events wait | When its turn comes, each waiting event is judged again by the config's Severity, Namespaces, Policies and Event type as they are then, and goes to the address the config has then |

Messages for the Audit Log:

| Protocol | Behaviour |
|---|---|
| **UDP** | No connection is made, a message counts as delivered once it is sent, and nothing tells whether it arrived. An entry longer than 2048 bytes is cut and marked `"truncated":true` |
| **TCP** | Each batch of entries goes to a connection of its own and counts as delivered only when the receiver has read it and closed the connection; otherwise the whole batch is sent again. Delivery is guaranteed only when the connection ends at the syslog receiver itself |

The full behaviour is in the [Audit Log Syslog Forwarding Reference](./audit-log-syslog-reference.md#protocols).
