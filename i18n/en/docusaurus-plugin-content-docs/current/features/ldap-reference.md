---
id: ldap-reference
title: LDAP Settings Reference
---

# LDAP Settings Reference

The fields, checks and test results of the "**Settings → LDAP**" page, and for the sign-in of an LDAP account: its name, the account states, and what happens with both directories switched on.

Viewing the page takes View on System; changing, testing and saving take Manage on System. An account limited to some namespaces does not see the page.

## Connection

| Field | Content |
|---|---|
| **Let LDAP accounts sign in** | LDAP accounts can sign in only once this is ticked and saved. While it is unticked the other fields may be incomplete |
| **Encryption** | `LDAPS` or `StartTLS`. The field is the start of the Server URL: `LDAPS` makes it `ldaps://`, `StartTLS` makes it `ldap://`. The port is not changed |
| **Server URL** | The server's address. `ldaps://host[:port]` is LDAPS, port 636 when none is given. `ldap://host[:port]` is StartTLS, port 389 when none is given. One server only |
| **Certificate name (optional)** | The name the server's certificate is checked against. Fill it in when the host in the Server URL is an IP address, or differs from the name on the certificate |
| **CA certificate (PEM)** | The certificate of the CA that issued the server's certificate, as PEM. The server's certificate is always checked; there is no option to switch the check off. When empty, the system roots in the K8s Sentinel container are used |
| **Bind account** | The account K8s Sentinel reads the directory with, as a DN, for example `cn=sentinel,ou=services,dc=example,dc=com`. Clearing this field and saving while LDAP sign-in is off also deletes the saved bind password; while it is on, an empty bind account is refused |
| **Bind password** | The bind account's password. It is not shown again after a save; the field shows the placeholder `Saved. Leave empty to keep it.`. With a bind account set, saving with the field empty keeps the saved password, and another value replaces it. The saved password is sent only to the server it was saved for, see [When the Bind Password Must Be Typed Again](#when-the-bind-password-must-be-typed-again) |
| **Base DN** | Where accounts are searched for, for example `dc=example,dc=com`. The search covers the whole subtree under it. With Group base DN empty, it is also where groups are searched for |

How the connection behaves:

| Item | Value |
|---|---|
| Protocol | LDAPS or StartTLS, TLS 1.2 or later |
| Unencrypted LDAP | None. With StartTLS nothing is sent before TLS is up; a server that will not start TLS is asked nothing |
| Time to make a connection | 10 seconds, StartTLS and the TLS handshake included |
| Timeout of each operation | 10 seconds |
| Time for one sign-in or one Test | 20 seconds, for everything asked of the directory |
| Number of servers | One directory and one server URL. No other server is tried when it cannot be reached |
| Bind | With the bind account and its password. An anonymous bind and SASL are not supported |

### When the Bind Password Must Be Typed Again

With **Bind password** empty, "**Test**" and "**Save**" are refused with `the bind password must be typed again for another server, CA certificate or certificate name` when any of these differs from the saved settings:

| Item | What counts as different |
|---|---|
| **Server URL** | Another host, port or kind of encryption (`ldaps://` and `ldap://`). The case of the letters in the host does not count |
| **CA certificate (PEM)** | Other content |
| **Certificate name (optional)** | Other content |

## Accounts and groups

| Field | Default | Content |
|---|---|---|
| **User name attribute** | `uid` | The attribute an account's name is in. It must be an attribute's name: a letter first, then letters, digits and `-` only |
| **User filter** | `(objectClass=person)` | The LDAP filter an entry must match to be an account, in brackets. An entry that does not match cannot sign in |
| **Groups** | `Members by DN (groupOfNames, groupOfUniqueNames)` | How the directory records who is in a group, see [How Groups Are Read](#how-groups-are-read) |
| **Group base DN** | Empty | Where groups are read from, for example `ou=groups,dc=example,dc=com`. Only an entry under it is a group. Empty is the base DN, which the field shows as its placeholder |

**User name attribute** and **User filter** go back to their defaults when they are saved empty.

### How Groups Are Read

| Groups | Entries taken for groups | How members are recorded | Directories it suits |
|---|---|---|---|
| `Members by DN (groupOfNames, groupOfUniqueNames)` | Entries of object class `groupOfNames` or `groupOfUniqueNames` | The group lists its members' DNs in `member` or `uniqueMember` | OpenLDAP, 389 Directory Server, FreeIPA |
| `Members by name (posixGroup)` | Entries of object class `posixGroup` | The group lists its members' `uid` in `memberUid`. It is the account's `uid` that is compared, whatever the user name attribute is | Directories with `posixGroup` groups |
| `memberOf on the account` | Of the entries the account's `memberOf` lists, those under the group base DN, of object class `groupOfNames` or `groupOfUniqueNames`, that the bind account can read | The account's own `memberOf` | 389 Directory Server, FreeIPA |

- Whichever is chosen, only an entry under the group base DN is a group
- An entry of another object class is not a group, even with a `member` attribute
- A group's name is the `cn` its DN starts with. Further `cn` values an entry gives itself are not its name

### Nested Groups

| Groups | A group in a group |
|---|---|
| `Members by DN (groupOfNames, groupOfUniqueNames)` | Counts, to any depth. K8s Sentinel follows the chain itself, a level at a time, and reads each group once, so groups that contain each other end it |
| `memberOf on the account` | Counts. The groups the server lists on the account are read, and the groups those list in their own `memberOf`. FreeIPA and 389 Directory Server list nested groups on the account; OpenLDAP lists the direct ones |
| `Members by name (posixGroup)` | Does not count. A `posixGroup` cannot hold a group |

An account in more than 1000 groups, nested ones included, or in more than the server will list in one answer, is refused; it is not decided on part of its groups. OpenLDAP's size limit is 500 unless raised. The sign-in form shows `Invalid username or password`, and the reason is in K8s Sentinel's log and in the result of "**Test**".

## Group access

Each row maps an LDAP group to a role and a set of namespaces.

| Field | Content |
|---|---|
| **LDAP group (name or DN)** | The group's name or DN, required. After a save it shows the group's DN |
| **Role** | The role the members get: `admin`, `viewer` or a custom role. A new row starts with `viewer` |
| **Namespaces** | The namespaces the members reach, separated by commas. Empty means the whole cluster, and the field shows `Whole cluster` |
| Up and down arrows | Move the row |
| Trash | Remove the row |

With no row the page shows `No groups.`, and only accounts added on the Users page can sign in.

### How Groups Are Saved and Matched

A group is always saved as a DN. At a sign-in the DN in the field is compared with the DN of every group the account is in; names are not compared.

| What is in the field | On "Save" with LDAP sign-in on |
|---|---|
| A group's name (the `cn` its DN starts with) | K8s Sentinel looks the name up under the group base DN, among the groups of the kind chosen under Groups. With exactly one, that group's DN is saved and the field then shows it. With none, or more than one, the save is refused |
| A DN under the group base DN | Saved as typed; the directory is not asked. A DN of no group is saved too, and gives nobody a role |
| A DN that is not under the group base DN | The save is refused |

- "**Test**" makes the same lookup and checks with what is on the page
- While LDAP sign-in is off, a name is saved as typed, and looked up when LDAP sign-in is switched on and saved
- With a group's name or a group base DN in the settings, a save needs the directory to answer. Settings with DNs alone and an empty Group base DN are saved without it
- When DNs are compared, spacing and the case of `A` to `Z` do not count. Letters outside ASCII must be spelled as the directory spells them
- With `memberOf on the account`, a name is looked up among the entries of object class `groupOfNames` or `groupOfUniqueNames`

## Test

"**Test**" tries what is on the form now, saved or not, and whether or not "**Let LDAP accounts sign in**" is ticked. With Bind password empty, the saved password is used.

| Result | Meaning |
|---|---|
| `Connected, and the bind account was accepted.` | The server was reached, its certificate passed the check, and the bind account signed in |
| `No account named "<name>" was found under the base DN.` | The connection works, but under the base DN no entry matches the user filter and has the name in **Username** as its user name attribute, or two entries do |
| `Account <name>` and the DN on the next line | The account that was found, and its DN in the directory |
| `is disabled in LDAP and cannot sign in` | The account's `nsAccountLock` is `true` (how 389 Directory Server and FreeIPA switch an account off) |
| `Groups: ...` | The groups the account is in, nested ones included; `none` when there are none |
| `By its groups: role <role>, whole cluster.` or `... namespaces <list>.` | The role and scope Group access gives the account |
| `In no group listed above. It can sign in only if it is added on the Users page.` | The account is in none of the groups under Group access |
| An error in red | The settings did not pass a check, or connecting, binding or searching failed. The message is the reason |

With **Username** empty, "**Test**" searches for no account, so it does not show whether the base DN exists.

## Checks on Save and on Test

Checks that do not need the directory to answer:

| Message | Condition |
|---|---|
| `the server URL must look like ldaps://ldap.example.com, or ldap://ldap.example.com for StartTLS` | The Server URL does not start with `ldaps://` or `ldap://`, or has no host |
| `the server URL names one server; several are not tried in turn` | The Server URL contains a comma |
| `the CA certificate is not a PEM certificate` | The CA certificate is not a PEM certificate |
| `the user name attribute must be an attribute's name, such as uid` | The user name attribute is not an attribute's name |
| `the user filter must be an LDAP filter in brackets, such as (objectClass=person)` | The user filter is not an LDAP filter in brackets |
| `the group base DN must be a DN, such as ou=groups,dc=example,dc=com` | The group base DN is not a DN |
| `every mapping needs a group` | A row under Group access has no group |
| `the mapping "<DN>" reads as a DN that is not under <group base DN>, so no group could match it` | A row under Group access is a DN that is not under the group base DN (the base DN when that is empty) |
| `there is no role named "<role>"` | The role of a row under Group access does not exist |
| `the server URL is required` | The Server URL is empty when switching on or testing |
| `the bind account and its password are required` | The bind account or its password is missing when switching on or testing |
| `the base DN is required` | The base DN is empty when switching on or testing |
| `the bind password must be typed again for another server, CA certificate or certificate name` | Bind password is empty, and the server, the CA certificate or the certificate name differs from what is saved |

Checks made by asking the directory. Their messages start with `the settings do not fit the directory:`:

| Message | Condition |
|---|---|
| `the mapping "<name>": there is no group of that name under <group base DN>` | No group of that name is under the group base DN |
| `the mapping "<name>": there are <count> groups of that name under <group base DN> (<their DNs>); give the DN of the one that is meant` | More than one group of that name is under the group base DN |
| `the mapping "<name>": there are more than 20 groups of that name under <group base DN>; give the DN of the one that is meant` | There are more than 20 groups of that name |
| `the group base DN <DN> was not found in the directory` | The directory has no entry at the group base DN |

When the directory cannot be reached, the message starts with `LDAP could not be reached:`.

After a save, the sessions of all LDAP accounts end, and no session from before the save is good after it. Accounts that got their access through a group are removed from the Users list and added again at their next sign-in. An account given a role by name keeps it. Active Directory accounts are not affected.

## Sign-In Name

An LDAP account types the value of its user name attribute in **Username** on the sign-in form, for example `erin`. K8s Sentinel searches under the base DN for the entry that matches the user filter and has that value in the attribute.

The account's name in K8s Sentinel is the attribute's value in lower case. The Users page and the Audit Log show this name.

In these cases no account is found:

| Case |
|---|
| Two entries under the base DN have the same name |
| The entry has two values of the user name attribute |
| The name has a `/` or a `\` in it |
| In lower case, the name is the name of another entry in the directory |
| The name was typed with a `\`. `EXAMPLE\name` is how an Active Directory account is written, and is not checked against LDAP |

A sign-in with an empty password is refused before the directory is asked.

## Account States and Sign-In Results

When the LDAP server refuses to sign an account in, the sign-in form shows `Invalid username or password` whatever the reason. The actual reason is written only to K8s Sentinel's log.

| State of the account | Sign-in form | Reason in the log |
|---|---|---|
| Wrong password | `Invalid username or password` | `invalid credentials:` and the server's answer, for example `LDAP Result Code 49 "Invalid Credentials"` |
| Account not found | `Invalid username or password` | `invalid credentials: no such account` |
| Switched off or locked by the server | `Invalid username or password` | As the first row when the server answers that the credentials are invalid. When 389 Directory Server or FreeIPA answers with another code: `the server would not sign the account in, and did not say the password is wrong:` and the server's answer |
| In more groups than can be read | `Invalid username or password` | `the account is in more groups than can be read:` and the reason |
| The account's name is that of a local account or of an Active Directory account | `Invalid username or password` | `"<name>" is an account from elsewhere (local)` or `(Active Directory)` |
| Password marked by the directory to be changed | Signed in when the server accepts the bind | None |

- The password policy is the directory's: wrong passwords typed on K8s Sentinel's sign-in form count towards the directory's lockout
- An LDAP account's password cannot be changed in K8s Sentinel

The other messages of the sign-in form are in the [Sign-In Reference](../login-reference.md#sign-in-failure-messages).

## Sign-In With Both Directories Switched On

With Active Directory sign-in and LDAP sign-in both switched on, this is which directory a name that is no local account's is checked against:

| The name typed | Result |
|---|---|
| K8s Sentinel already has an account of that name (it is on the Users page) | Checked against that account's directory only, however the name is typed (case, `EXAMPLE\name`), and whether or not the other directory can be reached |
| It has an account, and that account's directory is switched off | Refused with `Invalid username or password` |
| No account; both directories answer and only one has the name | Checked against that directory |
| No account; both directories have the name | Refused with `Invalid username or password`. The Audit Log entry is a `Sign in` with the reason `the name is an account in more than one directory; give the one that is meant a role by name on the Users page` |
| No account; one of the directories cannot be reached | Refused (HTTP `503`), and the message names the directory that could not be reached, for example `LDAP could not be reached, so this account could not be checked. Local accounts still work.` |
| No account; typed as `EXAMPLE\name` | Checked against Active Directory. K8s Sentinel still asks LDAP whether it has the name too, and waits up to 10 seconds: when LDAP answers that it has, the name is in both directories; when LDAP does not answer, the Active Directory account signs in and has the name |
| No account; the name has an `@` in it | As any other name: it waits for both directories |

- No password is sent to either directory before it is settled which one the name is checked against
- A sign-in refused because a directory could not be reached (`503`) is not one of the address's 5 attempts a minute

## Log Format

When an LDAP sign-in fails, K8s Sentinel writes one log line that starts, after the time, with `auth: LDAP`. To read them:

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: LDAP'
```

| Case | Log line |
|---|---|
| The server refused the name and password | `auth: LDAP sign-in of "erin" refused: invalid credentials: <the server's answer>` |
| The account has no access | `auth: LDAP sign-in of "frank" refused: no role given by name and in no mapped group` |
| The server could not be reached, or the bind account was refused | `auth: LDAP sign-in of "erin" failed: LDAP could not be reached: <reason>` |
| The directory has no entry at the group base DN | `auth: LDAP sign-in of "erin" failed: the settings do not fit the directory: the group base DN <DN> was not found in the directory` |

Example:

```text
auth: LDAP sign-in of "dave" refused: invalid credentials: LDAP Result Code 49 "Invalid Credentials":
```

## Where It Is Stored

| File | Content |
|---|---|
| `/data/sentinel/ldap.json` | Every setting of this page, with the bind account's password. Readable by K8s Sentinel's user only |
| `/data/sentinel/users.json` | The LDAP accounts that were given access or have signed in, with their roles and namespaces. No password of an LDAP account |

Both files are in the data directory, see [Persistent Storage (PV / PVC)](../installation/persistent-storage.md).

## Audit Records

| Operation | Action in the Audit Log |
|---|---|
| Saving the settings of this page | `Set LDAP settings`, with each changed field before and after, and without the bind password |
| Clicking "Test" | `Test LDAP settings` |
| A sign-in attempt of an LDAP account | `Sign in (LDAP)` |

The entries of an LDAP account carry the **LDAP** badge beside the name. See the [Audit Log Reference](./audit-log.md).
