---
id: audit-log-syslog-reference
title: Audit Log Syslog Forwarding Reference
---

# Audit Log Syslog Forwarding Reference

When a config under "**Settings → Syslog**" has `Audit Log` ticked under **Event type**, K8s Sentinel sends every entry of the [Audit Log](./audit-log.md) to that config's syslog server. This page lists the message format, the behaviour over TCP and UDP, where delivery is guaranteed, how the place of each config is kept, and the known limits. For the steps, see [Forwarding the Audit Log](./syslog.md#forwarding-the-audit-log).

:::danger[Where delivery is guaranteed]
Every entry is guaranteed to arrive only when K8s Sentinel's TCP connection ends at the syslog receiver itself: the config's **Host** is the receiver's own address, or a path that only forwards at layer 4 and carries the close of the connection from end to end (a NodePort, a Service, a router, a firewall, a load balancer that only forwards packets).

Through a proxy or load balancer that ends the TCP connection and opens one of its own to the receiver (HAProxy `mode tcp`, nginx `stream`), **nothing is guaranteed and nothing is shown on the page**: entries sent while the receiver is stopped or stuck are lost, and the config is not shown as behind. K8s Sentinel cannot tell such a proxy from a receiver.

RELP is not supported in this release.
:::

## Message Format

Each entry is one message, in the RFC 5424 format:

```text
<PRI>1 <time of the entry> <host name> sentinel-audit - - - <entry>
```

| Field | Content |
|---|---|
| Facility | `local0` (16) |
| Severity | `notice` (5). `warning` (4) for a request that was refused or failed (HTTP status 400 or above) |
| `<PRI>` | The facility times 8 plus the severity: `<133>` or `<132>` |
| Time | The entry's own time (UTC), not the time it was sent |
| Host name | The host name of the K8s Sentinel Pod |
| app-name | `sentinel-audit` |
| Message | The entry as it is in the Audit Log's file, unchanged: one JSON object |

Messages for Security Events and Admission Events are in the RFC 3164 format with the tag `sentinel`.

Example:

```text
<133>1 2026-12-24T02:07:56Z sentinel-7cb6bd6654-t5czg sentinel-audit - - - {"id":"2026-12-24T02:07:56Z-6087","time":"2026-12-24T02:07:56Z","user":"admin","action":"Set audit log retention","target":"Audit log","method":"PUT","path":"/api/audit/retention","status":200,"ip":"192.0.2.10","kind":"Event retention","verb":"Change","name":"Audit log","changes":[{"path":"days","before":"0","after":"365"}],"before":"days: 0\n","after":"days: 365\n","objects":"kept"}
```

### JSON Fields

A field without a value is absent.

| Field | Content |
|---|---|
| `id` | The entry's identifier in the Audit Log, the same as the `Entry` column of the CSV |
| `time` | The time of the request (UTC) |
| `user` | The account that made the request. `(Sentinel)` for entries K8s Sentinel writes itself |
| `source` | `ad` for an Active Directory account, `ldap` for an LDAP account. Absent for a local account |
| `action` | The name of the action, the same as the **Action** column of the page |
| `target` | The object, the same as the **Target** column of the page |
| `method`, `path` | The HTTP method and the API path |
| `status` | The HTTP status code |
| `ip` | The address the request came from |
| `kind`, `verb` | The kind of object and the class of action |
| `namespace`, `name` | The object's namespace and name |
| `reason` | Why the request was refused or failed |
| `count`, `until` | The number of refusals merged into the entry and the time of the last one |
| `changes` | The changed fields, each with `path`, `before` and `after` |
| `changesOmitted` | The number of changed fields that are not listed |
| `before`, `after` | The full object before and after the change, as YAML |
| `objects` | `kept` when `before` or `after` holds the object. `too large` when the object was larger than an entry holds and only its changed fields were kept. `not read` when the object could not be read back after the change |
| `resourceVersion` | The `resourceVersion` of a cluster object after the change |
| `truncated` | `true` when the message was cut to fit over UDP, see [Message Size](#message-size) |

The [secrets kept out of the log](./audit-log.md#secrets-kept-out-of-the-log) were never written to the Audit Log, so they are not in the message either.

## What Is Forwarded

| Item | Behaviour |
|---|---|
| Content | The whole Audit Log. **Severity**, **Namespaces** and **Policies** filter Security Events and Admission Events only, not the Audit Log |
| Order | The order of the Audit Log |
| A new config | Starts with the entries written after `Audit Log` was ticked. The first is the entry of that change itself. Entries written before it are not sent |
| Entries taken over from a version before v0.96.0 | Not sent |
| After midnight (UTC) | Entries of the new day are sent up to two minutes late, until the file of the day before is closed |

## Protocols

| Protocol | Behaviour |
|---|---|
| **TCP** | A batch of entries (256 KiB at most) goes to a connection of its own. K8s Sentinel closes its sending side when the batch is sent and waits up to five minutes for the receiver to close the connection. The batch counts as delivered only when the receiver closes cleanly and no data is left unacknowledged. When the receiver resets the connection, closes it early, does not answer within five minutes, or is not there, the whole batch is sent again on a new connection |
| **UDP** | Each entry is one datagram and counts as delivered once it is sent. Nothing tells whether a message arrived |

What follows from the behaviour over TCP:

- An entry can arrive more than once, each time with the same `id`. The receiver has to remove duplicates by `id`
- A receiver that stopped reading and was restarted, and one that vanished without closing the connection (power off, a dropped route) and was replaced, are sent again every entry they had not read
- A failed batch is tried again after 1 second, then after twice as long each time, up to 30 seconds

## Message Size

| Protocol | Size |
|---|---|
| **TCP** | An entry is sent whole, as one line ending in a line feed. An entry is at most 128 KiB, and the receiver's maximum message size has to be 128 KiB or more. The rsyslog default of 8k cuts longer entries |
| **UDP** | A message is at most 2048 bytes (RFC 5426). A longer entry is cut and marked `"truncated":true` |

The order in which an entry is cut over UDP:

1. The full objects in `before` and `after` are removed.
2. Fields are removed from the end of `changes`, half of them at a time, and `changesOmitted` counts them.
3. `reason` and `target` are removed.

The entry with the same `id` in the Audit Log holds everything.

## Place and Behind State

K8s Sentinel reads the entries from the Audit Log's files and keeps no queue of its own. The place each config has been sent up to is kept in `audit-forward.json` on the data volume.

| Situation | Behaviour |
|---|---|
| The receiver comes back after an outage | Sending goes on from the place on record, however long the outage was |
| K8s Sentinel is restarted or crashes | Sending goes on from the place on record. The place is kept only when the data directory is on a PersistentVolume, see [Persistent Storage](../installation/persistent-storage.md) |
| A batch has been out for more than 5 seconds without being delivered | The **Status** column of the config list shows **Audit Log behind since** and a time: the time of the oldest entry the config has not received. Hovering shows the last error |
| The [retention period](./event-retention-reference.md#audit-log) removed days that were not sent yet | Those days are passed over and sending goes on with the oldest day still kept. The entry of the removal names the config under `notSentTo` |
| A line in a file is not an entry | The line is passed over and sending goes on. The Audit Log gets an entry `Line passed over, not an entry` with the day, the offset and the length |

## Disabling, Unticking and Deleting

| Change | The last entry the config receives | Afterwards |
|---|---|---|
| **Disable** | The entry of this change itself | The place is kept. When the config is enabled it receives every entry written in between |
| Unticking `Audit Log` | The entry of this change itself, which K8s Sentinel tries to send for up to 30 seconds | The place is not kept. When it is ticked again the config starts from then, and the entries in between are not sent |
| **Delete** | The entry of this change itself, which K8s Sentinel tries to send for up to 30 seconds | The place is not kept |

Each of the three changes is itself an entry in the Audit Log.

## Permissions

| Action | Permission needed |
|---|---|
| Creating, changing or deleting a config that has `Audit Log` ticked | Manage on Notifications and View on System |
| Ticking `Audit Log` on a config that does not have it | Manage on Notifications and View on System |
| Creating, changing and deleting any other config | Manage on Notifications |

Without View on System the request is refused with HTTP `403` and the reason `this account's role does not allow sending the Audit Log on: it takes System`. The refusal is an entry as well.

## Known Limits

- Through a proxy or load balancer that ends the TCP connection there is no guarantee and no state, see the top of this page. Measured upstream: with the receiver stopped for 25 seconds behind HAProxy, 42 of 43 entries were lost. With a receiver that had stopped reading behind nginx `stream`, 41 of 43
- Sent to the receiver itself, an entry that the receiving program had read from the connection and not yet stored when it stopped can be lost. rsyslog keeps what it has read in a memory queue, and writes it to disk only once a disk-assisted queue is configured
- Both need a protocol that acknowledges each message. RELP is such a protocol, and this release does not support it
- Over UDP a message is cut to 2048 bytes and nothing tells whether it arrived
- A receiver that never closes the connection when the sender does is sent the same batch about every five minutes and nothing after it, and shows as behind
- Days that the retention period removes before they were sent are passed over
- A clock that jumps forward before a removal is not guarded against. An entry written into a day that is already closed is not forwarded

Not verified upstream:

- A real day rollover at midnight. Forwarding and retention were verified with files dated in the past and with a set clock in the tests
- Entries of 128 KiB over syslog. The largest entry sent to a real receiver was 16 KiB
