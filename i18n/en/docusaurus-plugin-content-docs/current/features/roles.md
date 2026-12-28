---
id: roles
title: Roles and Permissions Reference
sidebar_position: 14
---

# Roles and Permissions Reference

The areas, levels, built-in roles, form fields and rules of roles. For the steps to create, edit, delete and assign a role, see [Managing Roles](./roles-manage.md).

Each account has one role. A role grants each of eight areas of the product separately, at **None**, **View** or **Manage**. **Admin** and **Viewer** are built in; other roles are made under "**Settings → Roles**".

Viewing the Roles page takes View on System. Creating, editing and deleting roles, and changing an account's role, take Manage on System.

![The Roles list, with the columns Name, Permissions, Accounts and Actions](/img/features/roles/list.png)

---

## Areas and Levels

A role gives each of these areas one level:

| Area | Pages it covers |
|---|---|
| **Tracing Policy** | Tracing Policy, Behavior Discovery, the Templates of Tracing Policy |
| **Network Policy** | Network Policy, Network Topology, the Templates of Network Policy |
| **Admission Policy** | Admission Policy, Bindings, the Templates of Admission Policy |
| **Quarantine** | Quarantine and release of pods |
| **Events** | Security Events, Admission Events, Event Sources |
| **Vulnerabilities** | Workloads, Registries |
| **Notifications** | Alerts, Syslog. A syslog config that has `Audit Log` ticked takes View on System as well, see [Permissions](./audit-log-syslog-reference.md#permissions) |
| **System** | Users, Roles, Active Directory, LDAP, Audit Log, Event Retention (the days of Network Topology history and the retention period of the Audit Log included), Internal Networks, Session Timeout |

| Level | Meaning |
|---|---|
| **None** | The area's pages are not shown and the API refuses its data |
| **View** | Read only |
| **Manage** | Create, change and delete. Manage includes View |

The [Templates](./templates.md) page follows the three kinds of policy: a role sees the tab of each kind it can view, and adds, changes and deletes the templates of each kind it manages. The New Role form names Templates only in the caption of Tracing Policy, but the permissions are as described here.

A page the role does not grant is not merely hidden: it is absent from the sidebar, opening its URL goes back to the Dashboard, and the API refuses the read (`this account's role does not allow this`). The cards on the Dashboard likewise show only what the role can view.

---

## Built-in Roles

| Role | Permissions |
|---|---|
| **Admin** | Manage on every area |
| **Viewer** | View on every area except Notifications and System |

Built-in roles cannot be edited or deleted. The list marks them **Built-in** and offers **View** only.

:::note[A Viewer cannot read notifications or settings]
No page shows Alerts, Syslog or Settings to a Viewer, and the API refuses them too (`GET /api/alerts`, `GET /api/rsyslog`, `GET /api/settings/session-ttl`), because the URL of a notification target is itself a credential.
:::

---

## Roles List

| Column | Content |
|---|---|
| **Name** | The role's name. A built-in role carries the **Built-in** badge |
| **Permissions** | A summary of what the role grants |
| **Accounts** | How many accounts have the role now |
| **Actions** | **View** for a built-in role. **Edit** and **Delete** for a custom role |

---

## Role Form

The form opened by "**+ New Role**" and by "**Edit**" has an address of its own.

![The New Role form, one row per area, with the choices None, View and Manage at the right of each row](/img/features/roles/new-role.png)

| Item | Description |
|---|---|
| **Name** | 1 to 40 letters, digits, spaces, `-` or `_`. Names are compared without regard to case and must not match an existing role (`admin` and `viewer` included). It cannot be changed afterwards, because accounts refer to a role by name |
| Level per area | Every area starts at None. In New Role, Edit and View, the three choices of every row are in one column at the right, and the pages of an area wrap inside their own column |

Manage on System amounts to every permission: managing System includes giving any account any role, the holders of this role included. The form says so when Manage is chosen for System.

---

## Rules for Roles

- A change to what a role grants takes effect at once, in sessions already open too, with no need to sign in again
- A built-in role cannot be edited or deleted
- A role some account still has cannot be deleted. The message is `1 account has this role. Give them another role first.`, with the count as it is
- A role that an Active Directory group or an LDAP group is mapped to cannot be deleted, whether or not a member of the group has signed in yet. The message is `1 Active Directory group has this role. Give it another role first.`, and for several groups `2 Active Directory groups have this role. Give them another role first.`, with the count as it is. For LDAP groups the message has `LDAP` in place of `Active Directory`
- A role that no longer exists grants nothing to an account that still refers to it
- The last account with the Admin role and the whole cluster cannot be deleted, given another role or limited to namespaces

---

## Roles and the Namespace Limit

The limit described in [Limiting an Account to Namespaces](./namespace-access.md) applies **on top of the role**: inside its namespaces, a limited account creates and edits what its role manages and reads what its role views.

Notifications and System belong to the cluster and stay out of reach of a limited account whatever its role.

---

## Storage

Roles made here are kept in `roles.json` in the data directory and need [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.
