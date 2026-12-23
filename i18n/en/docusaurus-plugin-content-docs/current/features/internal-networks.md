---
id: internal-networks
title: Setting the Internal Networks
sidebar_position: 20
---

# Setting the Internal Networks

This page shows how to list, under "**Settings → Internal Networks**", the address ranges that lie outside the cluster but belong to your organisation, such as an office, a data centre or a VPN, so that [Network Topology](./network-topology-reference.md#internal-networks) shows those addresses apart from the internet. The field rules, the cases that are refused and what the list is used for are in the [Internal Networks Reference](./internal-networks-reference.md).

Changing the list takes Manage on System.

![The Internal Networks page, one name and one address range on each row, Save at the bottom right](/img/features/internal-networks/list.png)

## Setting the Internal Networks

1. Open "**Settings → Internal Networks**".
2. Click "**+ Add Network**" to add a row.
3. Fill in **Name** and **Address range (CIDR)**, for example `Office` and `172.20.0.0/16`.
4. For more networks, repeat steps 2 and 3.
5. Click "**Save**" at the bottom right.

When the list is saved the page shows `Internal networks updated.` Rows that were added, changed or removed do not take effect until "**Save**" is clicked.

## Removing an Internal Network

1. Click the bin icon at the right of the row.
2. Click "**Save**".

## Checking the Result

1. Open "**Network Topology**".
2. Find an external address inside a range you set. The node is teal and shows the network's name.
3. Open the **Traffic** menu. It has four more options, `Inbound from internal networks` among them.

After the list is changed, past time ranges are shown by the new list as well; there is no need to wait for new traffic.
