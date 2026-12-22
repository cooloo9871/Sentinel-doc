---
id: internal-networks
title: Internal Networks
sidebar_position: 20
---

# Internal Networks

## Overview

**Settings → Internal Networks** lists the address ranges outside the cluster that are your organisation's own: an office, a data centre, a VPN. The [Network Topology](./network-topology.md#internal-networks) uses the list to tell two kinds of outside address apart:

- An address in one of the ranges is drawn in teal under that network's name
- Any other outside address stays External (amber) and is taken for the internet

With the list in place, the **Traffic** menu of the Network Topology offers the internet and the internal networks apart.

The list is empty by default, and K8s Sentinel assumes no private range to be internal: the pod and Service ranges are usually private too, and what counts as internal differs from one organisation to the next.

![The Internal Networks page](/img/v0.94/features/internal-networks/list.png)

---

## Setting the Internal Networks

You need Manage on **System**. A role with View can read the list but not change it.

1. Open **Settings → Internal Networks**
2. Click **+ Add Network** to add a row
3. Enter the **Name** and the **Address range (CIDR)**
4. For more networks, repeat steps 2 and 3. To remove a row, click its trash icon
5. Click **Save**

On success the page says `Internal networks updated.`. Rows you add, change or remove take effect only when you click **Save**.

| Field | Rule |
|---|---|
| **Name** | 1 to 63 characters |
| **Address range (CIDR)** | An address range such as `172.20.0.0/16`. A single address is taken as a range of one |

These are refused, and none of the list is saved:

| Case | Message |
|---|---|
| More than 200 networks | `invalid networks: at most 200` |
| No name, or a name longer than 63 characters | `invalid networks: a name of 1 to 63 characters is required for "<CIDR>"` |
| The range cannot be parsed | `invalid networks: "<what you entered>" is not an address range` |
| The range is every address (`0.0.0.0/0`, for example) | `invalid networks: <CIDR> is every address there is` |
| The same range twice | `invalid networks: <CIDR> is listed twice` |

---

## Checking the Result

1. Open **Network Topology**
2. Find an outside address in a range you set: the node is teal and carries the network's name
3. Open the **Traffic** menu: it offers four more options, such as `Inbound from internal networks`

The list is read when the graph is drawn, not when a connection is recorded. A change to it therefore re-reads the past as well, with no need to wait for new traffic.

---

## Storage

The list is kept in `internal-networks.json` in the data directory. Like the other settings, it needs [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.
