---
id: syslog
title: Setting Up Syslog Forwarding
sidebar_position: 15
---

# Setting Up Syslog Forwarding

This page shows how to create, test, edit, disable and delete syslog configs under "**Settings → Syslog**", which forward Security Events and Admission Events to an external syslog server (rsyslog, syslog-ng). The list columns, form fields and protocols are in the [Syslog Reference](./syslog-reference.md).

The steps below take Manage on Notifications.

![The Syslog page, configs in a table with Test, Edit, Disable and Delete on each row](/img/v0.96/features/syslog/overview.png)

## Creating a Syslog Config

1. Open "**Settings → Syslog**" and click "**+ New Config**" at the top right.
2. Fill in **Name**.
3. In **Host**, enter the IP address or host name of the syslog server, for example `syslog.example.com`.
4. In **Port**, enter the port of the syslog service.
5. Under **Protocol**, choose `UDP` or `TCP`.
6. Under **Event type**, tick `Security Events`, `Admission Events`, at least one.
7. Under **Severity**, tick `Warning`, `Critical`, at least one.
8. To forward the events of some namespaces only, enter their names in **Namespaces (comma-separated)**, separated by commas. While empty the field shows `All namespaces`, which means every namespace.
9. To forward the events of some policies only, enter their names in **Policies (comma-separated)**, separated by commas. While empty the field shows `All policies`, which means every policy.
10. Click "**Save**" at the bottom right of the form.

![The New Syslog Config form](/img/v0.96/features/syslog/new-config.png)

When the config is saved the page shows `Syslog config created.` and returns to the list. When the server refuses the config, the page shows the reason and the form stays open.

## Testing a Syslog Config

Click "**Test**" on the config's row in the list. K8s Sentinel sends a test message to the config's server at once and the page shows the result. With UDP the test cannot notice a server that does not exist, see [Protocols](./syslog-reference.md#protocols).

## Editing a Syslog Config

1. Click "**Edit**" on the config's row in the list.
2. Change the fields.
3. Click "**Save**".

When the config is saved the page shows `Syslog config updated.`

## Disabling and Enabling a Syslog Config

Click "**Disable**" on the config's row in the list. The **Status** column reads `Disabled` and the config forwards no more events. Click "**Enable**" to turn it back on.

## Deleting a Syslog Config

1. Click "**Delete**" on the config's row in the list.
2. Click "**Delete**" in the confirmation dialog.
