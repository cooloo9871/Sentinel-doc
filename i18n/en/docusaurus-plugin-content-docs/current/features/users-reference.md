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

Both kinds keep their session with a JWT, and both are stored in `users.json` in the data directory.

## User List

| Item | Description |
|---|---|
| Username | The account's sign-in name. For an Active Directory account, its logon name in lower case |
| Role badge | The account's role: the built-in `Admin` or `Viewer`, or a custom role, see [Roles and Permissions](./roles.md) |
| **AD** badge | The account signs in through Active Directory |
| **By group** badge | The role of this Active Directory account comes from a group that was given access. After a change with "Access" the role is the account's own and the badge is gone |
| **You** badge | The account that is signed in |
| Namespace badges | The namespaces an account is limited to, when it is |
| Created date | The date the account was made |
| **Change Password** | Changes the account's password. The dialog is titled `Change Password: <account name>`. An Active Directory account does not have this button |
| **Access** | Changes the account's role and the scope it reaches. Your own account does not have this button |
| **Delete** | Deletes the account. Your own account does not have this button |

## New User Form

The form "**+ New User**" opens has a URL of its own.

| Field | Required | Description |
|---|---|---|
| **Account** | Yes | `Local` (default) or `Active Directory` |
| **Username** | Yes | Shown when Account is `Local`. The sign-in name; it cannot be changed after creation |
| **Password** | Yes | Shown when Account is `Local`. The initial password, at least 8 characters |
| **Active Directory username** | Yes | Shown when Account is `Active Directory`. The account's logon name, for example `alice` or `alice@example.com`. K8s Sentinel looks the name up in Active Directory |
| **Role** | Yes | `Admin`, `Viewer`, or a custom role made under Settings → Roles. The default is `Viewer` |
| **Access** | Yes | `Whole cluster` (default) or `Selected namespaces`. With the latter, at least one namespace is ticked |

The button is "**Create**" when Account is `Local` and "**Add**" when it is `Active Directory`.

## Access Dialog

The dialog is titled `Access: <account name>`.

| Field | Description |
|---|---|
| **Role** | The account's role |
| `Whole cluster` / `Selected namespaces` | The scope the account reaches, see [Limiting an Account to Namespaces](./namespace-access.md) |

Saving takes effect at once, in sessions the account already has open too.

## What Each Operation Does to the Two Kinds of Account

| Operation | Local account | Active Directory account |
|---|---|---|
| Changing your own password (Change password in the header) | Requires the current password | No such button. The password is changed in Active Directory |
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

- The last local account with the Admin role and the whole cluster cannot be deleted, given another role or limited to namespaces. Active Directory accounts do not count towards this
- An account cannot delete itself
- A local account and an Active Directory account cannot have the same name. An Active Directory account with the same name as a local account cannot sign in

## Session Timeout

| Setting | Description |
|---|---|
| **Timeout (seconds)** | How long a JWT token is valid, in seconds. The default is `3600` (1 hour) |

- A change applies from the next sign-in; sessions that are already open are not affected
- When an account is deleted or its password changes, its open sessions end at once and return to the sign-in page
- The role and namespaces are read from the account as it is now, not from what the token records
