---
id: event-retention
title: Setting Event Retention
sidebar_position: 16
---

# Setting Event Retention

This page shows how to change, under "**Settings → Event Retention**", how long Security Events, Admission Events, the Network Topology history and the Audit Log are kept. The ranges, defaults, messages and the way events are removed are in the [Event Retention Reference](./event-retention-reference.md).

Changing the settings takes Manage on System.

![The Event Retention page with its four cards, Security Events, Admission Events, Network Topology and Audit Log, and Save at the bottom right](/img/features/retention/overview.png)

## Changing the Retention Settings

1. Open "**Settings → Event Retention**".
2. Change the fields in the **Security Events**, **Admission Events** or **Network Topology** card. Security Events and Admission Events each have one limit for Warning and one for Critical. Each label carries the range it accepts, for example `Keep for (1–90 days)`. For the **Audit Log** card, see [Setting the Retention Period of the Audit Log](#setting-the-retention-period-of-the-audit-log).
3. Click "**Save**" at the bottom right of the page.

"**Save**" can be clicked only when a field differs from what is stored, and it sends only the cards that changed. When everything is saved, the page shows:

```text
Retention updated.
```

:::caution[Removed at once when a limit is lowered]
When **Max warning events** or **Max critical events** is lowered and "**Save**" is clicked, the oldest events of that severity beyond the new limit are removed at once and cannot be brought back.
:::

## Setting the Retention Period of the Audit Log

The Audit Log is kept for ever by default. Once a retention period is set, days older than the period are removed.

:::caution[Removed at once on Save]
When "**Save**" is clicked, the days older than the new period are removed at once and cannot be brought back. Days that have not been [forwarded to syslog](./syslog.md#forwarding-the-audit-log) yet are removed as well.
:::

1. Open "**Settings → Event Retention**".
2. In the **Audit Log** card, enter a number of days in **Keep for (days, 180 or more)**. The smallest is `180`.
3. Click "**Save**".
4. Open "**Settings → Audit Log**" and check that there is an entry `Set audit log retention` whose details list the number of days before and after under `days`. When days were removed there is also an entry `Days removed, older than the retention period`, see [Retention Entries](./audit-log.md#retention-entries).

To keep the log for ever again, clear **Keep for (days, 180 or more)** so that the field shows `Forever`, and click "**Save**".

This setting can still be changed while the data volume is full.

## Handling a Setting That Is Refused

When one card is refused, the others are still saved. The message names the cards that were saved and those that were not, for example:

```text
Saved: Security Events. Not saved: Network Topology.
```

The refused card keeps what you typed and shows the reason inside the card, for example `Not saved: days must be 1–7`. For an Audit Log period under 180 days the reason is `Not saved: The log is kept for 180 days or more, or for ever.`

1. Change the value in that card to one inside the range in the label.
2. Click "**Save**". This time only that card is sent.

## Handling a Setting That Is Not Confirmed

When a card shows `Not confirmed: <reason>`, the request to save failed or was not answered, and the page could not read the setting back from the server either, so it does not know whether it was stored. "**Save**" stays available.

1. Wait until K8s Sentinel can be reached again.
2. Click "**Save**".
