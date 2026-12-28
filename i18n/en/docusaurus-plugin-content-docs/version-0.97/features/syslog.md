---
id: syslog
title: Setting Up Syslog Forwarding
sidebar_position: 15
---

# Setting Up Syslog Forwarding

This page shows how to create, test, edit, disable and delete syslog configs under "**Settings → Syslog**", which forward Security Events, Admission Events and the Audit Log to an external syslog server (rsyslog, syslog-ng). The list columns, form fields and protocols are in the [Syslog Reference](./syslog-reference.md).

The steps below take Manage on Notifications. A config that has `Audit Log` ticked takes View on System as well.

![The Syslog page with three configs in a table, the Event type column listing what each forwards, and one Status cell showing Audit Log behind since and a time](/img/features/syslog/overview.png)

## Creating a Syslog Config

1. Open "**Settings → Syslog**" and click "**+ New Config**" at the top right.
2. Fill in **Name**.
3. In **Host**, enter the IP address or host name of the syslog server, for example `syslog.example.com`.
4. In **Port**, enter the port of the syslog service.
5. Under **Protocol**, choose `UDP` or `TCP`.
6. Under **Event type**, tick `Security Events`, `Admission Events`, `Audit Log`, at least one. What ticking `Audit Log` requires is under [Forwarding the Audit Log](#forwarding-the-audit-log).
7. When `Security Events` or `Admission Events` is ticked, tick `Warning`, `Critical` under **Severity**, at least one.
8. To forward the events of some namespaces only, enter their names in **Namespaces (comma-separated)**, separated by commas. While empty the field shows `All namespaces`, which means every namespace.
9. To forward the events of some policies only, enter their names in **Policies (comma-separated)**, separated by commas. While empty the field shows `All policies`, which means every policy.
10. Click "**Save**" at the bottom right of the form.

With only `Audit Log` ticked, the form has no **Severity**, **Namespaces** and **Policies** fields.

![The New Syslog Config form, with Security Events, Admission Events and Audit Log under Event type](/img/features/syslog/new-config.png)

When the config is saved the page shows `Syslog config created.` and returns to the list. When the server refuses the config, the page shows the reason and the form stays open.

## Forwarding the Audit Log

:::danger[The config's Host has to be the syslog receiver itself]
Every entry is guaranteed to arrive only when K8s Sentinel's TCP connection ends at the syslog receiver itself. Through a proxy or load balancer that ends the TCP connection (HAProxy `mode tcp`, nginx `stream`) nothing is guaranteed and nothing is shown on the page: entries sent while the receiver is stopped or stuck are lost. RELP is not supported in this release. See the [Audit Log Syslog Forwarding Reference](./audit-log-syslog-reference.md).
:::

1. Make sure the account you are signed in with has Manage on Notifications and View on System.
2. Set the maximum message size of the syslog receiver to 128 KiB. For rsyslog, add this to its configuration before the input module is loaded:

   ```text
   $MaxMessageSize 128k
   ```

3. Create a config as in [Creating a Syslog Config](#creating-a-syslog-config), or open an existing one as in [Editing a Syslog Config](#editing-a-syslog-config):
   - In **Host**, enter the address of the syslog receiver itself
   - Under **Protocol**, choose `TCP`
   - Under **Event type**, tick `Audit Log`
4. Click "**Save**".
5. On the syslog receiver, check that messages with the app-name `sentinel-audit` arrive. The first one is the entry of the change made in step 4, with the `action` `Create syslog config` or `Update syslog config`.
6. On the receiver, remove duplicates by the `id` in the message. The same entry can arrive more than once.

Entries written before the tick are not sent.

When the **Status** column of the config list shows **Audit Log behind since**, see [Troubleshooting](../troubleshooting.md#a-syslog-config-shows-audit-log-behind-since).

## Testing a Syslog Config

Click "**Test**" on the config's row in the list. K8s Sentinel sends a test message to the config's server at once and the page shows the result. With UDP the test cannot notice a server that does not exist, see [Protocols](./syslog-reference.md#protocols).

## Editing a Syslog Config

1. Click "**Edit**" on the config's row in the list.
2. Change the fields.
3. Click "**Save**".

When the config is saved the page shows `Syslog config updated.`

## Disabling and Enabling a Syslog Config

Click "**Disable**" on the config's row in the list. The **Status** column reads `Disabled` and the config forwards no more events. Click "**Enable**" to turn it back on.

A config that has `Audit Log` ticked receives, once it is enabled, every entry written while it was disabled.

## Deleting a Syslog Config

1. Click "**Delete**" on the config's row in the list.
2. Click "**Delete**" in the confirmation dialog.

When a config that has `Audit Log` ticked is deleted, or `Audit Log` is unticked, the config's place in the log is not kept, see [Disabling, Unticking and Deleting](./audit-log-syslog-reference.md#disabling-unticking-and-deleting).
