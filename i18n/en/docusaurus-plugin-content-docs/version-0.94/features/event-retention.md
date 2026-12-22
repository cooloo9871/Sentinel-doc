---
id: event-retention
title: Event Retention
sidebar_position: 16
---

# Event Retention

## About This Feature

The Event Retention page lets administrators configure data retention policies for Security Events and Admission Events. You can set the maximum number of events stored (by count) and the automatic cleanup period (TTL in days) to balance storage usage against audit requirements. How many days of Network Topology history are kept is set here too.

---

## Settings Page

Navigate to **"Settings → Event Retention"** to access the retention configuration, which is divided into three tabs: **Security Events**, **Admission Events** and **Network Topology**.

![Event Retention settings page](/img/v0.94/features/retention/overview.png)

---

## Security Events Retention

In the **"Security Events"** tab, configure the retention policy for Tetragon kprobe security events:

| Setting | Description | Default | Range |
|---|---|---|---|
| **Max Warning Events** | Maximum number of Warning-severity events to retain; oldest events are removed when this limit is exceeded | 500 | 1 – 5,000 |
| **Max Critical Events** | Maximum number of Critical-severity events to retain | 300 | 1 – 2,000 |
| **TTL (days)** | Maximum age of events in days; events older than this are removed regardless of count | 7 | 1 – 90 days |

Click **"Save"** to apply the settings. The page shows a **Total capacity** summary reflecting the configured maximums.

---

## Admission Events Retention

Switch to the **"Admission Events"** tab to configure retention for ValidatingAdmissionPolicy violation events. Unlike Security Events, this is a **single event cap** (not split by severity, default 500) plus a TTL, and the TTL range is **1 to 365 days** (default 30).

---

## Network Topology Retention

The **Network Topology** tab sets how many days of [Network Topology history](./network-topology.md#looking-at-the-past) are kept.

![Network Topology Retention](/img/v0.94/features/retention/topology.png)

| Setting | Description | Default | Range |
|---|---|---|---|
| **TTL (days)** | How many days of connection history are kept; hourly files past it are removed | 7 | 1 – 7 days |

Click **Save** to store it; a value above 7 days is refused. The time range menu of Network Topology offers only the stretches this covers. The history is in `topology-history/` in the data directory and needs [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.

---

## How Cleanup Works

The K8s Sentinel backend triggers automatic cleanup on two independent conditions:

1. **Count exceeded** - when the number of events at a given severity exceeds the configured maximum, the oldest events are deleted first
2. **TTL expired** - the backend periodically scans the database and removes all events older than the configured TTL

Both conditions operate independently - an event is removed if either applies.

:::warning
Reducing the maximum event count or shortening the TTL does not immediately delete existing events that exceed the new limits. Cleanup happens on the next scheduled background sweep. Events past the retention limits are deleted; events that must be kept longer have to be forwarded to an external logging system with [Syslog](./syslog.md).
:::
