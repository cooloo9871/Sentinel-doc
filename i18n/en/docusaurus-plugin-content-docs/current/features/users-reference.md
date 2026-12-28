---
id: users-reference
title: Users Page Reference
---

# Users Page Reference

The list, forms, dialogs and rules of the "**Settings → Users**" page. The steps are in [Managing User Accounts](./users.md).

Viewing the page takes View on System; its buttons take Manage on System. An account limited to namespaces does not see the page.

K8s Sentinel has two kinds of account:

| Kind | Password | How it is made |
|---|---|---|
| Local account | A password hash is kept in K8s Sentinel | Created on this page |
| Active Directory account | Checked by Active Directory; K8s Sentinel keeps none | Added by name on this page, or added automatically at the first sign-in through a group that was given access |
| LDAP account | Checked by the LDAP directory; K8s Sentinel keeps none | Added by name on this page, or added automatically at the first sign-in through a group that was given access |

This page calls Active Directory accounts and LDAP accounts directory accounts. An account is from one directory and stays so.

All three kinds keep their session with a JWT, and all are stored in `users.json` in the data directory.

## User List

Each account is a row of the table.

| Column | Content |
|---|---|
| **Name** | The account's sign-in name. For an Active Directory account, its logon name in lower case; for an LDAP account, the value of the user name attribute in lower case. The badges below may follow the name |
| **Role** | The account's role: the built-in `Admin` or `Viewer`, or a custom role, see [Roles and Permissions Reference](./roles.md) |
| **Access** | The scope the account reaches. `Whole cluster` when it is not limited; the namespaces when it is limited to some |
| **Created** | The date the account was made, written `2026/12/28`, in Taipei time |
| **Actions** | What can be done to the account, see below |

| Badge | Meaning |
|---|---|
| **AD** | The account signs in through Active Directory |
| **LDAP** | The account signs in through the LDAP directory |
| **By group** | The role of this directory account comes from a group that was given access. After a change with "Access" the role is the account's own and the badge is gone |
| **You** | The account that is signed in |

| Action | Description |
|---|---|
| **Change Password** | Changes the account's password. The dialog is titled `Change Password: <account name>`. A directory account does not have this button |
| **Access** | Changes the account's role and the scope it reaches. Your own account does not have this button |
| **Delete** | Deletes the account. Your own account does not have this button |

## New User Form

The form "**+ New User**" opens has a URL of its own.

| Field | Required | Description |
|---|---|---|
| **Account** | Yes | `Local` (default), `Active Directory` or `LDAP` |
| **Username** | Yes | Shown when Account is `Local`. The sign-in name; it cannot be changed after creation |
| **Password** | Yes | Shown when Account is `Local`. The initial password, at least 8 characters |
| **Active Directory username** | Yes | Shown when Account is `Active Directory`. The account's logon name, for example `alice` or `alice@example.com`. K8s Sentinel looks the name up in Active Directory |
| **LDAP username** | Yes | Shown when Account is `LDAP`. The account's name, which is the value of the user name attribute, for example `frank`. K8s Sentinel looks the name up in the LDAP directory |
| **Role** | Yes | `Admin`, `Viewer`, or a custom role made under Settings → Roles. The default is `Viewer` |
| **Access** | Yes | `Whole cluster` (default) or `Selected namespaces`. With the latter, at least one namespace is ticked |

The button is "**Create**" when Account is `Local` and "**Add**" when it is `Active Directory` or `LDAP`.

## Access Dialog

The dialog is titled `Access: <account name>`.

| Field | Description |
|---|---|
| **Role** | The account's role |
| `Whole cluster` / `Selected namespaces` | The scope the account reaches, see [Limiting an Account to Namespaces](./namespace-access.md) |

Saving takes effect at once, in sessions the account already has open too.

## What Each Operation Does to Each Kind of Account

| Operation | Local account | Directory account (Active Directory, LDAP) |
|---|---|---|
| Changing your own password (Change password in the header) | Requires the current password | No such button. The password is changed in the account's directory |
| Resetting another account's password (Change Password) | Does not need the old password | No such button |
| Access | Changes the role and scope | Changes the role and scope. On an account with **By group**, its groups no longer decide after the change |
| Delete | Deletes the account and ends its sessions | Deletes the account and ends its sessions. If the account is still in a group that was given access, it is added again at its next sign-in with the group's settings |

## Password Rules

These apply to local accounts.

- A new password is at least 8 characters, checked server-side
- Changing your own password requires the current password. The forced change at first sign-in does not
- Resetting another account's password does not need the old one. It takes Manage on System, with an account that reaches the whole cluster
- Every password change, including an attempt refused for a wrong current password, is recorded in the [Audit Log](./audit-log.md)
- The first sign-in with the default `admin` / `admin` requires a new password first, see the [Sign-In Reference](../login-reference.md#forced-password-change-on-first-sign-in)

## Limits on Accounts

- The last local account with the Admin role and the whole cluster cannot be deleted, given another role or limited to namespaces. Directory accounts do not count towards this
- An account cannot delete itself
- A name is one account's: a local account, an Active Directory account and an LDAP account cannot have the same name. A directory account with the same name as a local account cannot sign in. For a name that is an account in both directories, see [Giving Access to a Name That Is in Both Directories](./ldap-access.md#giving-access-to-a-name-that-is-in-both-directories)
- A session from before an account was deleted is not good for an account of the same name made afterwards

## Session Timeout

| Setting | Description |
|---|---|
| **Timeout (seconds)** | How long a JWT token is valid, in seconds. It must be a positive whole number. The default is `3600` (1 hour) |

- When it is saved the page shows `Session timeout updated. Takes effect on next login.` A change applies from the next sign-in; sessions that are already open are not affected
- When an account is deleted or its password changes, its open sessions end at once and return to the sign-in page. Saving the Active Directory or the LDAP settings ends the open sessions of every account of that directory
- The role and namespaces are read from the account as it is now, not from what the token records
