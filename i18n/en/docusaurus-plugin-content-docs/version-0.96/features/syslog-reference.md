---
id: syslog-reference
title: Syslog Reference
---

# Syslog Reference

The list, the form and the protocols of the "**Settings → Syslog**" page. For the steps, see [Setting Up Syslog Forwarding](./syslog.md).

Viewing the page takes View on Notifications, which the built-in Viewer does not have, see [Roles and Permissions Reference](./roles.md). "**+ New Config**" and the **Actions** column take Manage on Notifications. An account limited to namespaces does not see this page.

## Config List

Each config is a row of the table. A disabled config is shown fainter. With no configs the page shows `No syslog configs.`

| Column | Content |
|---|---|
| **Name** | The config's name |
| **Host** | The syslog server as `<host>:<port>`, followed by the protocol, `UDP` or `TCP` |
| **Severity** | The severities forwarded: `Warning`, `Critical` |
| **Namespaces** | The namespaces forwarded. `All` when none is named |
| **Policies** | The policies forwarded. `All` when none is named |
| **Status** | `Enabled` or `Disabled`, and the delivery state, see below |
| **Actions** | **Test**, **Edit**, **Disable** (**Enable** on a disabled config), **Delete** |

### Delivery State

A config with messages that were not delivered since K8s Sentinel started is marked **N not delivered** in the **Status** column, N being the count. Hovering shows the last error and its time, for example a syslog server that refused the connection.

| Colour | Meaning |
|---|---|
| Red | The latest attempt failed too |
| Amber | A message has been delivered since the failure |

## Config Form

The form opened by "**+ New Config**" and by "**Edit**" has an address of its own. When editing, the page is titled `Edit <config name>`.

| Field | Required | Description |
|---|---|---|
| **Name** | Yes | The config's name |
| **Host** | Yes | The IP address or host name of the syslog server |
| **Port** | Yes | The port of the syslog service, 1 to 65535. The default is `514` |
| **Protocol** | Yes | `UDP` or `TCP`, see [Protocols](#protocols) |
| **Event type** | Yes | `Security Events` (Tetragon security events), `Admission Events` (Admission Policy violations). At least one is ticked |
| **Severity** | Yes | `Warning`, `Critical`. At least one is ticked |
| **Namespaces (comma-separated)** | No | Namespace names. While empty the field shows `All namespaces` and the events of every namespace are forwarded |
| **Policies (comma-separated)** | No | Policy names. While empty the field shows `All policies` and the events of every policy are forwarded |

In **Namespaces** and **Policies**, commas, spaces, semicolons and line breaks all separate names. On leaving the field it shows the list separated by commas, which is what is saved.

"**Save**" cannot be clicked while **Name** or **Host** is empty, or while nothing is ticked under **Event type** or **Severity**. The server checks the config as well; when it refuses, the page shows the reason.

A config saved earlier that does not meet these conditions has to be edited and completed before it can be enabled or disabled.

## Protocols

| Protocol | Behaviour |
|---|---|
| **UDP** | No connection is made and delivery is not guaranteed. Nothing is answered on success or on failure, so a syslog server that does not exist goes unnoticed |
| **TCP** | A connection is made before sending. A server that refuses the connection is recorded as not delivered |
