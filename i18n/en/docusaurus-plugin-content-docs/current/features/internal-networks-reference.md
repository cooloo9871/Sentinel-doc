---
id: internal-networks-reference
title: Internal Networks Reference
---

# Internal Networks Reference

The list, the field rules and the messages of the "**Settings → Internal Networks**" page. For the steps, see [Setting the Internal Networks](./internal-networks.md).

Viewing the page takes View on System, changing it takes Manage on System.

## What the List Is Used For

The list holds address ranges that lie outside the cluster but belong to the organisation. [Network Topology](./network-topology-reference.md#internal-networks) uses it to tell two kinds of external address apart:

| Address | Shown as |
|---|---|
| Inside a range of the list | Teal, with the name of the network |
| Any other external address | External (amber), counted as the internet |

When an address on the graph belongs to an internal network, the **Traffic** menu of Network Topology lists the internet and internal networks separately.

The list is empty by default and the page shows `No internal networks.` K8s Sentinel treats no private address range as an internal network.

The list is read when the graph is drawn, not when a connection is recorded. After the list is changed, past time ranges are read by the new list as well.

## Fields

Each row is one network. "**+ Add Network**" adds a row, the bin icon removes the row, and "**Save**" stores the whole list.

| Field | Rule |
|---|---|
| **Name** | 1 to 63 characters |
| **Address range (CIDR)** | An address range, for example `172.20.0.0/16`. A single address counts as a range of one address |

## Messages

| Message | Meaning |
|---|---|
| `Internal networks updated.` | The list is saved |

The following are refused, and nothing of the list is saved:

| Case | Message |
|---|---|
| More than 200 networks | `invalid networks: at most 200` |
| No name, or a name longer than 63 characters | `invalid networks: a name of 1 to 63 characters is required for "<CIDR>"` |
| A range that cannot be parsed | `invalid networks: "<value entered>" is not an address range` |
| A range that covers every address (for example `0.0.0.0/0`) | `invalid networks: <CIDR> is every address there is` |
| The same range twice | `invalid networks: <CIDR> is listed twice` |

## Storage

The list is kept in `internal-networks.json` in the data directory and needs [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.
