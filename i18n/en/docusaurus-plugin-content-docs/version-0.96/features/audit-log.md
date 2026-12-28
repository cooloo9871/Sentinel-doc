---
id: audit-log
title: Audit Log Reference
sidebar_position: 19
---

# Audit Log Reference

The "**Settings → Audit Log**" page lists every request made through K8s Sentinel that changes something: who made it, when, from which address, on which object, what was done, with what result, and each field's value before and after.

Viewing the page takes View on System, see [Roles and Permissions](./roles.md). An account with it reads the whole log, including the content of every policy that was changed, whatever the role's other permissions. The built-in Viewer and accounts limited to namespaces do not see the menu item.

![The Audit Log page, with search and filters at the top and the log's size and the data volume's free space at the top right](/img/v0.96/features/audit/list.png)

## What Is Recorded

Every request that changes something is one entry. A change that succeeded is on disk before it is answered.

| Category | Content |
|---|---|
| Policies | Creating, changing and deleting Tracing Policies, Network Policies, Admission Policies and bindings, Tracing Policy mode changes (Set all to Monitoring included), custom Templates |
| Quarantine | Quarantining and releasing pods |
| Accounts | Managing users and roles, password changes |
| Settings | The Alerts, Syslog, Event Retention, Internal Networks, Session Timeout and Active Directory settings |
| Vulnerability scanning | Adding, changing, deleting and scanning registries, clearing Behavior Discovery results |
| Signing in and out | Every sign-in attempt, successful or failed, and every sign-out |

- A create lists every value the object was created with, a delete lists what was removed, and a change lists each changed field with its value before and after
- A request that was refused or failed is an entry too, with the reason. A refusal by role or by namespace limit is included
- When one account repeats the same refusal within a minute, the repeats are one entry and the count is shown beside **Action**, for example `×2`
- Reads (GET) are not recorded, and viewing the Audit Log adds no entry
- Changes to one object are made one at a time, so the entries about an object are in the order the changes took effect

### What Is Not Recorded

- A change made outside K8s Sentinel (with `kubectl`, for example) has no entry. Each entry about a cluster object carries the object's `resourceVersion` after the change. A jump in the `resourceVersion` of the next entry means a change was made outside K8s Sentinel in between
- K8s Sentinel makes a change, writes its entry, and then answers. When the process is killed in between, the change has no entry, and it was not answered as done
- The Audit Log is not forwarded to Syslog or Alerts. [Syslog](./syslog.md) forwards Security Events and Admission Events

## List Columns

| Column | Description |
|---|---|
| **Time** | When the request was made |
| **User** | The account that made the request. A sign-in attempt records the name that was tried, including names that do not exist. Entries of Active Directory accounts carry an **AD** badge beside the name |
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

![Two open entries, each with the columns Field, Before and After; the webhook URL row is marked secret changed](/img/v0.96/features/audit/entry.png)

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
| The two date and time fields | Show only entries within that period |
| **Refresh** | Reads the list again |

## Export CSV

"**Export CSV**" exports every entry the current search and filters show as `audit-log.csv`. There is one row for each changed field, and one row for an entry without changed fields, such as a sign-in.

| Column | Content |
|---|---|
| `Time` | The time |
| `User` | The account |
| `Account` | `Active Directory` or `Local` |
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
| `Sign out` | A sign-out, including that of an Active Directory account |

The **Status** of `Sign in (Active Directory)`:

| Status | Meaning |
|---|---|
| `Success` | Signed in |
| `Unauthorized` | Active Directory refused the name and password. The entry does not carry the reason; it is in K8s Sentinel's log, see [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results) |
| `Denied` | The name and password are right, but the account has not been given access |
| `Error` | K8s Sentinel could not reach Active Directory |

Rate-limited sign-ins (429) are not recorded. Passwords are never recorded.

## Files and Retention

| Item | Content |
|---|---|
| Location | `audit/` in the data directory, one file a day named `<date>.jsonl`, for example `audit/2026-12-23.jsonl` |
| Entry limit | None. K8s Sentinel does not delete an entry to make room |
| Writing | Append-only. The log is read a page at a time, so its length takes no memory |
| Persistence | The log is kept only when the data directory is on a PersistentVolume. With the default `emptyDir` it is lost when the pod is replaced, see [Persistent Storage](../installation/persistent-storage.md) |
| Retention period | None. K8s Sentinel does not remove old days |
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

With less than 64 MiB free on the data volume, or a read-only volume, changes are refused with HTTP `507`, so that no change is made without its entry. See [The Data Volume Is Full](../limits-reference.md#the-data-volume-is-full).

## API

| Request | Content |
|---|---|
| `GET /api/audit` | The list, paged with a cursor. It does not carry what each entry changed |
| `GET /api/audit?id=<identifier>` | One entry, with its changed fields and the full objects |
| `GET /api/audit/export` | Streams the CSV |
