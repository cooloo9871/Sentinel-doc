---
id: audit-log
title: Audit Log Reference
sidebar_position: 19
---

# Audit Log Reference

The "**Settings → Audit Log**" page lists every request made through K8s Sentinel that changes something: who made it, when, from which address, on which object, what was done, with what result, and each field's value before and after.

Viewing the page takes View on System, see [Roles and Permissions](./roles.md). An account with it reads the whole log, including the content of every policy that was changed, whatever the role's other permissions. The built-in Viewer and accounts limited to namespaces do not see the menu item.

![The Audit Log page, with search and filters at the top and the log's size and the data volume's free space at the top right](/img/features/audit/list.png)

## What Is Recorded

Every request that changes something is one entry. A change that succeeded is on disk before it is answered.

| Category | Content |
|---|---|
| Policies | Creating, changing and deleting Tracing Policies, Network Policies, Admission Policies and bindings, Tracing Policy mode changes (Set all to Monitoring included), custom Templates |
| Quarantine | Quarantining and releasing pods, see [Quarantine Entries](#quarantine-entries) |
| Accounts | Managing users and roles, password changes |
| Settings | The Alerts, Syslog, Event Retention (the retention period of the Audit Log included), Internal Networks, Session Timeout, Active Directory and LDAP settings |
| Vulnerability scanning | Adding, changing, deleting and scanning registries, clearing Behavior Discovery results |
| Signing in and out | Every sign-in attempt, successful or failed, and every sign-out |
| The Audit Log itself | The days the retention period removed, and lines of its files that were passed over. **User** is `(Sentinel)`, see [Retention Entries](#retention-entries) |

- A create lists every value the object was created with, a delete lists what was removed, and a change lists each changed field with its value before and after
- A request that was refused or failed is an entry too, with the reason. A refusal by role or by namespace limit is included
- When one account repeats the same refusal within a minute, the repeats are one entry and the count is shown beside **Action**, for example `×2`
- Reads (GET) are not recorded, and viewing the Audit Log adds no entry
- Changes to one object are made one at a time, so the entries about an object are in the order the changes took effect

### What Is Not Recorded

- A change made outside K8s Sentinel (with `kubectl`, for example) has no entry. Each entry about a cluster object carries the object's `resourceVersion` after the change. A jump in the `resourceVersion` of the next entry means a change was made outside K8s Sentinel in between
- K8s Sentinel makes a change, writes its entry, and then answers. When the process is killed in between, the change has no entry, and it was not answered as done
- The Audit Log is not sent to Alerts. For forwarding it to syslog, see [Forwarding to Syslog](#forwarding-to-syslog)

## List Columns

| Column | Description |
|---|---|
| **Time** | The time of the request, written `2026/12/28 14:07:08`: 24-hour, Taipei time |
| **User** | The account that made the request. A sign-in attempt records the name that was tried, including names that do not exist. Entries of Active Directory accounts carry an **AD** badge beside the name, and entries of LDAP accounts an **LDAP** badge |
| **Action** | The name of the operation, for example `Create network policy`, `Set user role`, `Sign in` |
| **Target** | The object's namespace and name, for example `shop / web-allow-frontend`. An object without a name shows `—` |
| **From** | The address the request came from |
| **Status** | The result, see the table below |

The **Status** text:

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

## Entry Details

Clicking a row in the list opens that entry's details below the row.

![Two open entries, each with the columns Field, Before and After; the webhook URL row is marked secret changed](/img/features/audit/entry.png)

| Item | Description |
|---|---|
| **Reason** | Why the request was refused or failed. A successful entry does not have it |
| **Times** | The number of refusals counted together and the time of the last one, for example `2, until 2026/12/23 17:33:19`. Only an entry that counts repeats has it |
| **Kind** | The kind of object, for example `Network policy`, `Alert rule`, `User` |
| **Request** | The HTTP method and the API path |
| **Resource version** | The cluster object's `resourceVersion` after the change. K8s Sentinel's own settings do not have it |
| **Field**, **Before**, **After** | One row for each changed field: the field's path, its value before and its value after. A create has `—` under **Before**, a delete has `—` under **After** |
| **Full object** | Opens to show the whole object before (**Before**) and after (**After**) the change |

An entry lists at most 100 changed fields. The rest are given as a number: `N more changed fields are not listed.`

## Quarantine Entries

The details of `Quarantine pod` and `Release pod` list what K8s Sentinel put on the pod.

![An expanded Quarantine pod entry with four rows under Field, label, policy, quarantinedAt and quarantinedBy, each empty under Before](/img/features/audit/quarantine-entry.png)

| Field | Content |
|---|---|
| `label` | The quarantine label, `sentinel.io/quarantine=true` |
| `quarantinedBy` | The account that quarantined the pod |
| `quarantinedAt` | The time of the quarantine. The page shows it like every other time, `2026/12/28 14:07:08`, in Taipei time |
| `policy` | The kind and name of the cluster-wide quarantine policy, for example `CiliumClusterwideNetworkPolicy sentinel-quarantine`. Present only when this quarantine created the policy, which is the first quarantine on a cluster |

| Action | Before | After |
|---|---|---|
| `Quarantine pod` | `—`. The values it had when the pod was already quarantined | The values this quarantine put on the pod |
| `Release pod` | The values before the release | `—` |

What quarantine does is described under [Pod Quarantine](./quarantine.md).

## Retention Entries

The retention period of the Audit Log is set under "**Settings → Event Retention**", see the [Event Retention Reference](./event-retention-reference.md#audit-log). All but the first of the entries below are written by K8s Sentinel itself: **User** is `(Sentinel)` and **From** is `—`.

| Action | When it is recorded |
|---|---|
| `Set audit log retention` | An account changed the retention period. **User** is that account, and `days` in the details lists the days before and after, with `0` for ever |
| `Days removed, older than the retention period` | The retention period removed days. Written before any day is removed |
| `Removal of days finished after a restart` | K8s Sentinel was stopped in the middle of a removal and finished it when it started. The entry `Days removed, older than the retention period` before it counts every day that was removed |
| `Line passed over, not an entry` | Syslog forwarding read a line in a file that is not an entry and passed it over. **Status** is `Error`, and `day`, `offset` and `bytes` in the details are the day, the place and the length of the line |

![An expanded Days removed, older than the retention period entry by (Sentinel), with days, files, entries, retentionDays and setBy in its details](/img/features/audit/removal-entry.png)

The details of `Days removed, older than the retention period`:

| Field | Content |
|---|---|
| `days` | The days removed, for example `2025-11-29 to 2025-12-01` |
| `files` | The number of files removed |
| `entries` | The number of entries in those files |
| `retentionDays` | The retention period that was applied, in days |
| `setBy` | The account that set the period |
| `notSentTo` | The syslog configs that had not received those days. Absent when there is none |

## Forwarding to Syslog

When a config under "**Settings → Syslog**" has `Audit Log` ticked, every entry is sent to that config's syslog server as an RFC 5424 message with the app-name `sentinel-audit` and the entry's JSON as its content. Delivery is guaranteed only when the TCP connection ends at the syslog receiver itself. The message format, the protocols and the limits are in the [Audit Log Syslog Forwarding Reference](./audit-log-syslog-reference.md); the steps are under [Forwarding the Audit Log](./syslog.md#forwarding-the-audit-log).

## Secrets Kept Out of the Log

A field that holds a credential is recorded as set, changed or removed, without its value. The details show `secret set`, `secret changed` or `secret removed`, and text that was withheld shows as `(withheld)`.

| Recognised by | What is not written |
|---|---|
| The field's position | Every field of K8s Sentinel's own settings that holds a credential: passwords, and a webhook URL beyond its host. In a manifest: the value under a key named like a credential (`password`, `token`, `secret`, `apiKey`, `authorization` and the like), the values of `env[].value`, HTTP header matches and headers, and the contents of `data`, `stringData` and `binaryData` |
| The text's shape | A private key (PEM, the same in base64, SSH2, PuTTY), the account in a URL, `account:password@host`, tokens of known makes (GitHub, GitLab, Slack, AWS, JWT, `sk-`), runs of 32 or more mixed letters and digits, a token of 8 characters or more after `Bearer` or `Basic`, the value of an `Authorization`, `Cookie` or `Set-Cookie` header, and a value written as `name=value`, `"name": "value"` or `--name value` where the name is a credential's |

Names, labels, selectors, image references, command-line switches, mail addresses, URL paths (other than a webhook's) and CEL expressions are recorded as written.

The following have no shape to go by and are still recorded:

- A secret in a sentence, for example `password is X`
- A passphrase of several words written without quotes after `password:`; only its first word is withheld
- A password that is a lower-case word under a name other than a password's, for example `token=hunter`
- A short secret under a neutral name, for example an annotation value, a literal in a CEL expression, or an argument a Tracing Policy matches
- A key in hex or UUID form

Secrets must not be typed into the free-text fields of a policy.

## Search and Filters

Search and filters are applied on the server to the whole log, and the list is read a page at a time.

| Item | Description |
|---|---|
| **Search account, action, name...** | Searches by account, action or object name |
| **All namespaces** | Shows only entries about objects in the chosen namespace |
| **Account** | Shows only entries of the ticked accounts |
| **Filter** | Filters by **Kind** (the kind of object), **Action** (`Change`, `Clear`, `Create`, `Delete`, `Disable`, `Enable`, `Quarantine`, `Release`, `Scan`, `Sign in`, `Sign out`, `Test`) and **Result** (`Success`, `Failed`) |
| The two time range fields (`YYYY/MM/DD HH:mm`) | Show only entries within that period, see [Time Range](#time-range) |
| **Refresh** | Reads the list again |

### Time Range

The first field is the start of the range and the second is its end. Both are typed, there is no calendar popup, and times are Taipei time. With only one field filled in, the other end is open.

| Typed | Meaning |
|---|---|
| `2026/12/28 14:07` | A date and time, 24-hour |
| `2026/12/28` | The whole day: its first minute in the first field, its last minute in the second |
| `2026-12-28 14:07` | Dashes are taken for slashes |
| Anything that is not a date and time | The field is marked in red and is not applied to the list. The list and the export stay as they were until it is a date and time |

When the first time is later than the second, the list shows no entries and the page gives no notice.

## Export CSV

"**Export CSV**" exports every entry the current search and filters show as `audit-log.csv`. There is one row for each changed field, and one row for an entry without changed fields, such as a sign-in.

| Column | Content |
|---|---|
| `Time` | The time |
| `User` | The account |
| `Account` | `Active Directory`, `LDAP` or `Local` |
| `From` | The address the request came from |
| `Action` | The name of the operation |
| `Kind` | The kind of object |
| `Namespace` | The object's namespace |
| `Name` | The object's name |
| `Result` | The result as text, the same as **Status** in the list |
| `Reason` | Why the request was refused or failed |
| `Times` | The number of refusals counted together |
| `Until` | The time of the last of the refusals counted together |
| `Field` | The changed field |
| `Before` | The value before |
| `After` | The value after. For a secret field: `(secret set)`, `(secret changed)` or `(secret removed)` |
| `More changes` | The number of changed fields of this entry that are not listed |
| `Method` | The HTTP method |
| `Path` | The API path |
| `Entry` | The entry's identifier. It is the same on every row of one entry |
| `Resource version` | The cluster object's `resourceVersion` after the change |

One account runs one export at a time, and all accounts together run four. When no place is free, "**Export CSV**" shows the reason and downloads no file.

## Sign-in Entries

| Action | Recorded when |
|---|---|
| `Sign in` | A sign-in attempt checked against a local account |
| `Sign in (Active Directory)` | A sign-in attempt checked against Active Directory, with the **AD** badge |
| `Sign in (LDAP)` | A sign-in attempt checked against the LDAP directory, with the **LDAP** badge |
| `Sign out` | A sign-out, including that of an Active Directory account or an LDAP account |

With Active Directory sign-in and LDAP sign-in both switched on, an attempt whose directory could not be settled is recorded as `Sign in`, without a badge, see [Sign-In With Both Directories Switched On](./ldap-reference.md#sign-in-with-both-directories-switched-on).

The **Status** of `Sign in (Active Directory)` and `Sign in (LDAP)`:

| Status | Meaning |
|---|---|
| `Success` | Signed in |
| `Unauthorized` | The directory refused the name and password. The entry does not carry the reason; it is in K8s Sentinel's log, see [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results) for Active Directory and [Account States and Sign-In Results](./ldap-reference.md#account-states-and-sign-in-results) for LDAP |
| `Denied` | The name and password are right, but the account has not been given access |
| `Error` | K8s Sentinel could not reach the directory, or the directory has no entry at the group base DN of the LDAP settings |

Rate-limited sign-ins (`429`) are not recorded, and neither are sign-ins that were not checked because K8s Sentinel was checking others (`503` and `429`, see [Sign-in](../limits-reference.md#sign-in)). Passwords are never recorded.

## Files and Retention

| Item | Content |
|---|---|
| Location | `audit/` in the data directory, one file a day (UTC) named `<date>.jsonl`, for example `audit/2026-12-23.jsonl`. The retention period is in `audit/retention`, and the place each syslog config has been sent up to is in `audit-forward.json` in the data directory |
| Entry limit | None. K8s Sentinel does not delete an entry to make room |
| Writing | Append-only. The log is read a page at a time, so its length takes no memory |
| Persistence | The log is kept only when the data directory is on a PersistentVolume. With the default `emptyDir` it is lost when the pod is replaced, see [Persistent Storage](../installation/persistent-storage.md) |
| Retention period | None by default: the log is kept for ever. Once one is set, days older than the period are removed whole, see the [Event Retention Reference](./event-retention-reference.md#audit-log) |
| The text at the top right of the page | How much the log takes, and the data volume's free space and total size, for example `Log 13.0 KB, 59.3 GB free of 147 GB` |

### Archiving

Moving a closed day's file out of `audit/` takes that day's entries off the list and off the data volume. Putting the file back into `audit/` lists that day's entries again. Neither needs a restart of K8s Sentinel.

The K8s Sentinel container has no shell and no file tools, so the files are moved from where the data volume is stored.

Anyone who can write to the data volume can alter these files.

## Limits on What Is Written

The amount that changes add to the log is limited. Beyond the limit, changes are refused with HTTP `429` for a few minutes, the page shows a warning, and the log gets an entry `Changes refused, too much written`.

| Scope | At once | Each minute after that |
|---|---|---|
| One account | 8 MiB | 512 KiB |
| All accounts together | 24 MiB | 1.5 MiB |

- Quarantining a pod, releasing one, signing in and signing out are not held to these two limits
- When all accounts together have reached the limit, an account with Manage on System over the whole cluster can still delete an account, take an account's role and set an account's password
- The most the log grows by is 32 MiB at once and 120 MiB an hour after that

## When the Data Volume Is Full

With less than 64 MiB free on the data volume, or a read-only volume, changes are refused with HTTP `507`, so that no change is made without its entry. The retention period of the Audit Log can still be changed then. See [The Data Volume Is Full](../limits-reference.md#the-data-volume-is-full).

## API

| Request | Content |
|---|---|
| `GET /api/audit` | The list, paged with a cursor. It does not carry what each entry changed |
| `GET /api/audit?id=<identifier>` | One entry, with its changed fields and the full objects |
| `GET /api/audit/export` | Streams the CSV |
| `GET /api/audit/retention` | The retention period, `{"days": <days>}`. `0` is for ever |
| `PUT /api/audit/retention` | Sets the retention period. The body is `{"days": <days>}`, with 180 days or more, or `0` for ever. Takes Manage on System |
