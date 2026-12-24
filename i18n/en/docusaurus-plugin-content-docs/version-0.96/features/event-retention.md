---
id: event-retention
title: Setting Event Retention
sidebar_position: 16
---

# Setting Event Retention

This page shows how to change, under "**Settings → Event Retention**", how long Security Events, Admission Events and the Network Topology history are kept. The ranges, defaults, messages and the way events are removed are in the [Event Retention Reference](./event-retention-reference.md).

Changing the settings takes Manage on System.

![The Event Retention page with its three cards, Security Events, Admission Events and Network Topology, and Save at the bottom right](/img/v0.96/features/retention/overview.png)

## Changing the Retention Settings

1. Open "**Settings → Event Retention**".
2. Change the fields in the **Security Events**, **Admission Events** or **Network Topology** card. Each label carries the range it accepts, for example `Keep for (1–90 days)`.
3. Click "**Save**" at the bottom right of the page.

"**Save**" can be clicked only when a field differs from what is stored, and it sends only the cards that changed. When everything is saved, the page shows:

```text
Retention updated.
```

## Handling a Setting That Is Refused

When one card is refused, the others are still saved. The message names the cards that were saved and those that were not, for example:

```text
Saved: Security Events. Not saved: Network Topology.
```

The refused card keeps what you typed and shows the reason inside the card, for example `Not saved: days must be 1–7`.

1. Change the value in that card to one inside the range in the label.
2. Click "**Save**". This time only that card is sent.

## Handling a Setting That Is Not Confirmed

When a card shows `Not confirmed: <reason>`, the request to save failed or was not answered, and the page could not read the setting back from the server either, so it does not know whether it was stored. "**Save**" stays available.

1. Wait until K8s Sentinel can be reached again.
2. Click "**Save**".
