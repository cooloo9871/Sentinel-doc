---
id: event-retention-reference
title: Event Retention Reference
---

# Event Retention Reference

The fields, ranges and messages of the "**Settings → Event Retention**" page, and how events are removed. For the steps, see [Setting Event Retention](./event-retention.md).

Viewing the page takes View on System. Without Manage the fields cannot be changed and the page has no "**Save**".

## The Page

The page has three cards and one "**Save**" at the bottom right for all of them.

### Security Events

Retention of Tetragon security events.

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–90 days)** | Days an event is kept. Older events are removed whatever their number | 7 | 1 to 90 |
| **Max warning events (1–5000)** | Most Warning events kept | 500 | 1 to 5000 |
| **Max critical events (1–2000)** | Most Critical events kept | 300 | 1 to 2000 |

### Admission Events

Retention of ValidatingAdmissionPolicy violation events. One limit covers every severity.

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–365 days)** | Days an event is kept | 30 | 1 to 365 |
| **Max events (1–5000)** | Most events kept | 500 | 1 to 5000 |

### Network Topology

Retention of the [Network Topology history](./network-topology.md#looking-at-the-past).

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–7 days)** | Days of connection history kept. Hourly files older than that are deleted | 7 | 1 to 7 |

The time range menu of Network Topology lists only the ranges the days kept cover. The history is in `topology-history/` in the data directory and needs [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.

## Save

| Behaviour | Description |
|---|---|
| When it can be clicked | At least one field differs from what is stored, or a card is `Not confirmed` |
| What is sent | Only the cards that changed, each saved on its own |
| While saving | No field can be changed and the button reads `Saving…` |
| A request that fails or is not answered | The page reads that card's setting back from the server before it shows a result. When the value read equals the value sent, the card counts as saved |

## Messages

| Message | Where | Meaning |
|---|---|---|
| `Retention updated.` | Page message | Every card that was sent is saved |
| `Saved: <cards>. Not saved: <cards>. Not confirmed: <cards>.` | Page message | At least one card was not saved. Only the parts that have a card are shown |
| `Not saved: <reason>` | In the card | The card was refused. The fields keep what was typed and the stored setting is unchanged. The line goes away when a field is changed |
| `Not confirmed: <reason>` | In the card | The request failed and the setting could not be read back from the server |
| `Failed to load retention settings.` | In the card | The card's setting could not be loaded. "**Retry**" loads it again |

Reasons the server gives when it refuses:

| Reason | Card |
|---|---|
| `ttlDays must be 1–90` | Security Events |
| `maxWarnings must be 1–5000` | Security Events |
| `maxCriticals must be 1–2000` | Security Events |
| `ttlDays must be 1–365` | Admission Events |
| `maxEvents must be 1–5000` | Admission Events |
| `days must be 1–7` | Network Topology |

## How Events Are Removed

Security Events and Admission Events remove events when either condition holds. The two are independent.

| Condition | Events removed |
|---|---|
| Over the limit | The oldest events, until the number is back within the limit. Warning and Critical are counted separately for Security Events |
| Older than the days kept | At each periodic scan, events created longer ago than the days kept |

After a limit is lowered or the days are shortened, existing events outside the new setting are not removed at the moment of saving but at the next periodic cleanup.

Events outside the retention settings are deleted. Events that have to be kept longer must be forwarded to an external log system with [Syslog](./syslog.md).
