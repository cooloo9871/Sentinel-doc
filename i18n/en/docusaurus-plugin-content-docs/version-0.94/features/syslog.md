---
id: syslog
title: Syslog
sidebar_position: 15
---

# Syslog

## About This Feature

The Syslog page lets you configure forwarding of Security Events and Admission Events to external **syslog servers** (rsyslog / syslog-ng), supporting both UDP and TCP transport. Syslog integration feeds K8s Sentinel security events into your existing enterprise logging infrastructure (e.g., a SIEM), enabling centralized security event management and long-term archiving.

---

## Viewing Syslog Configurations

Navigate to **"Settings → Syslog"** to see all configured syslog forwarding rules.

![Syslog page](/img/v0.94/features/syslog/overview.png)

A config whose messages did not reach their destination since K8s Sentinel started is marked **N not delivered** (N is the count), with the last error and its time on hover, for example a syslog server that refused the connection. The mark is red while the last message sent failed too, and amber once one has got through since.

Over UDP a syslog server that is not there is not noticed: nothing answers either way.

---

## Creating a New Syslog Config

Click **"+ New Config"** in the top-right corner to open the configuration page.

![New syslog config form](/img/v0.94/features/syslog/new-config.png)

**Form fields:**

| Field | Required | Description |
|---|---|---|
| **Name** | ✅ | Display name for this syslog configuration |
| **Host** | ✅ | IP address or hostname of the syslog server |
| **Port** | ✅ | Port the syslog service listens on, 1 to 65535 - default is `514` |
| **Protocol** | ✅ | Transport protocol: `udp` (low latency, no delivery guarantee) or `tcp` (reliable delivery) |
| **Event Type** | ✅ | Check at least one event type to forward: `Security` (Tetragon kprobe events), `Admission` (Admission Policy violations) |
| **Severity** | ✅ | Check at least one severity level to forward: `warning`, `critical` |
| **Namespaces** | - | Comma-separated Namespace names; leave empty to forward events from all Namespaces |
| **Policies** | - | Comma-separated Policy names; leave empty to forward events from all Policies |

Click **"Save"** to activate the configuration. It stays disabled while a required field is empty. The server checks the configuration as well, and the page shows the reason when it is refused.

A configuration saved earlier that does not meet these conditions has to be edited before it can be switched on or off.

---

## Protocols

| Protocol | When to use |
|---|---|
| **UDP** | Stable LAN environment, syslog server on the same network, latency-sensitive - fast but delivery not guaranteed |
| **TCP** | Reliable delivery required, cross-segment or WAN environments - slight overhead for connection maintenance, but no message loss |
