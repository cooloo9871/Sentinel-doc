---
id: event-retention-reference
title: Event Retention Reference
---

# Event Retention Reference

The fields, ranges and messages of the "**Settings → Event Retention**" page, and how events are removed. For the steps, see [Setting Event Retention](./event-retention.md).

Viewing the page takes View on System. Without Manage the fields cannot be changed and the page has no "**Save**". Changing any of the four cards takes Manage on System.

## The Page

The page has four cards and one "**Save**" at the bottom right for all of them.

### Security Events

Retention of Tetragon security events.

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–90 days)** | Days an event is kept. Older events are removed whatever their number | 7 | 1 to 90 |
| **Max warning events (1–5000)** | Most Warning events kept | 500 | 1 to 5000 |
| **Max critical events (1–2000)** | Most Critical events kept | 300 | 1 to 2000 |

### Admission Events

Retention of ValidatingAdmissionPolicy violation events. A refused request (`Deny`) is Critical, and a violation let through with a warning (`Audit`) is Warning.

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–365 days)** | Days an event is kept | 30 | 1 to 365 |
| **Max warning events (1–5000)** | Most Warning events kept | 500 | 1 to 5000 |
| **Max critical events (1–5000)** | Most Critical events kept | 500 | 1 to 5000 |

With both limits at 5000 and messages of ordinary length, the list takes about 8 MiB on the data volume and some tens of MiB of memory.

### Network Topology

Retention of the [Network Topology history](./network-topology-reference.md#the-past).

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (1–7 days)** | Days of connection history kept. Hourly files older than that are deleted | 7 | 1 to 7 |

The time range menu of Network Topology lists only the ranges the days kept cover. The history is in `topology-history/` in the data directory and needs [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.

### Audit Log

The retention period of the [Audit Log](./audit-log.md).

| Field | Description | Default | Range |
|---|---|---|---|
| **Keep for (days, 180 or more)** | The days the Audit Log is kept. While empty the field shows `Forever` and the log is kept for ever | Empty (kept for ever) | 180 or more, or empty |

| Item | Behaviour |
|---|---|
| What is removed | The files of whole days. A day is never removed in part |
| When | The days older than the period are removed at once when the period is saved, and the log is checked every hour after that |
| The entry of the setting | Each change is an entry `Set audit log retention` with the days before and after. For ever is recorded as `0` |
| The entry of a removal | Each removal is an entry `Days removed, older than the retention period`, written before any day is removed, see [Retention Entries](./audit-log.md#retention-entries). When that entry cannot be written, the days are not removed |
| K8s Sentinel is stopped in the middle of a removal | The removal is finished at the next start, with an entry `Removal of days finished after a restart` |
| Days not yet forwarded to syslog | Removed all the same. The entry of the removal names the syslog configs that had not received those days, see [Place and Behind State](./audit-log-syslog-reference.md#place-and-behind-state) |
| Entries taken over from a version before v0.96.0 | One file, removed when the day they were taken over is older than the period |
| The data volume is full | The setting can still be changed, see [The Data Volume Is Full](../limits-reference.md#the-data-volume-is-full) |
| Where it is stored | `audit/retention` in the data directory, kept only when the data directory is on a PersistentVolume |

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
| `maxWarnings must be 1–5000` | Admission Events |
| `maxCriticals must be 1–5000` | Admission Events |
| `days must be 1–7` | Network Topology |
| `The log is kept for 180 days or more, or for ever.` | Audit Log |

## How Events Are Removed

Security Events and Admission Events remove events when either condition holds. The two are independent.

| Condition | Events removed |
|---|---|
| Over the limit | Warning and Critical are counted separately. A severity that is full removes its own oldest event for each new one, and never an event of the other severity |
| Older than the days kept | At each periodic scan, events created longer ago than the days kept |

When a limit is lowered, the oldest events of that severity are removed at the moment of saving. Every change is an entry in the [Audit Log](./audit-log.md) with each number before and after.

Events outside the retention settings are deleted. Events that have to be kept longer must be forwarded to an external log system with [Syslog](./syslog.md).

## API

Changes require Manage on System.

| Endpoint | Content |
|---|---|
| `GET /api/security-events/retention` | `{"maxWarnings": 500, "maxCriticals": 300, "ttlDays": 7}` |
| `PUT /api/security-events/retention` | The body has the format of `GET` |
| `GET /api/admission-events/retention` | `{"maxWarnings": 500, "maxCriticals": 500, "ttlDays": 30}` |
| `PUT /api/admission-events/retention` | The body has the format of `GET`. When the body has `maxEvents` alone, its value is taken as both `maxWarnings` and `maxCriticals` |

## The Single Limit of Admission Events up to v0.98.0

Up to v0.98.0, Admission Events had one limit.

| Case | Result |
|---|---|
| Upgrade to v0.99.0 | The limits of Warning and of Critical are both the number that was set. No event that was kept is removed, and with both severities full the list is twice as long as before |
| Downgrade to v0.98.0 or earlier | The file in the data directory still carries one number, the sum of the two limits, so every event is kept after the downgrade |
| Upgrade again after a downgrade | Both limits are that sum, at most 5000 each |
