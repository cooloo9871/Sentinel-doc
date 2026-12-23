---
id: audit-log
title: Audit Log Reference
sidebar_position: 19
---

# Audit Log Reference

The "**Settings → Audit Log**" page lists every write operation performed through K8s Sentinel: who did what, when, to which target, and with what result.

Viewing the page takes View on System, see [Roles and Permissions](./roles.md). The built-in Viewer and accounts limited to namespaces do not see the menu item.

![The Audit Log page, where records of Active Directory accounts carry the AD badge and their sign-ins read Sign in (Active Directory)](/img/v0.95/features/audit/list.png)

## What Is Recorded

| Category | Content |
|---|---|
| Policies | Creating, changing and deleting Tracing Policies, Network Policies and Admission Policies, and Tracing Policy mode changes (Set all to Monitoring included) |
| Quarantine | Quarantining and releasing pods |
| Accounts | Managing users and roles, password changes |
| Settings | The Alerts, Syslog, Event Retention, Internal Networks and Active Directory settings |
| Sign-in | Every sign-in attempt, successful or failed |

- Writes only. Reads (GET) are not recorded, and viewing the Audit Log adds no record
- Refused operations are recorded too, for example a password change with the wrong current password (403) and a sign-in with a wrong password (401)
- Rate-limited sign-ins (429) are not recorded
- Passwords are never recorded

## Columns

| Column | Description |
|---|---|
| **Time** | When the operation happened |
| **User** | The account that performed it. A sign-in attempt records the name that was tried, names that do not exist included. A record of an Active Directory account has the **AD** badge beside the name |
| **Action** | The operation's name, for example `Quarantine pod`, `Delete network policy`, `Sign in`, `Change user password` |
| **Target** | The pod, policy or user acted on. A sign-in attempt records the source IP |
| **Status** | The outcome, see the table below. The raw HTTP status code shows on hover |

The **Status** texts:

| Text | HTTP status |
|---|---|
| `Success` | 200 to 299 |
| `Rejected` | 400 |
| `Unauthorized` | 401 |
| `Denied` | 403 |
| `Not found` | 404 |
| `Conflict` | 409 |
| `Rate limited` | 429 |
| `Error` | 500 and above |
| `Failed` | Anything else |

## Sign-In Records

| Action | Recorded when |
|---|---|
| `Sign in` | A sign-in attempt checked as a local account |
| `Sign in (Active Directory)` | A sign-in attempt checked against Active Directory; it has the **AD** badge |

The **Status** of `Sign in (Active Directory)`:

| Status | Meaning |
|---|---|
| `Success` | Signed in |
| `Unauthorized` | Active Directory refused the name and password. The record does not hold the reason; it is in K8s Sentinel's log, see [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results) |
| `Denied` | The name and password are right, but the account has not been given access |
| `Error` | K8s Sentinel could not reach Active Directory |

## Filtering and Export

| Item | Description |
|---|---|
| **Filter by user, action or target...** | Narrows the list live by user, action or target |
| **Export CSV** | Writes the records on screen to `audit-log.csv`; an active filter narrows the file too. The file carries a UTF-8 BOM |

The CSV columns, in order:

| Column | Content |
|---|---|
| `Time` | The time |
| `User` | The account |
| `Action` | The operation's name |
| `Target` | What was acted on |
| `Status` | The outcome as text |
| `Method` | The HTTP method |
| `Path` | The API path |
| `Account` | `Active Directory` or `Local` |

## Capacity and Retention

- Records are only appended, and are written to the data directory
- The cap is 5,000 records; past it, the oldest are evicted
- The Audit Log is not forwarded to Syslog or Alerts. [Syslog](./syslog.md) carries Security Events and Admission Events
