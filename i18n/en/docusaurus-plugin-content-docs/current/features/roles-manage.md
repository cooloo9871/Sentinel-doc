---
id: roles-manage
title: Managing Roles
---

# Managing Roles

This page shows how to create, edit and delete roles under "**Settings → Roles**", and how to give a role to an account. The areas, levels, built-in roles and rules are in the [Roles and Permissions Reference](./roles.md).

The steps below take Manage on System.

## Creating a Role

1. Open "**Settings → Roles**" and click "**+ New Role**" at the top right.
2. Fill in **Name**. The name cannot be changed afterwards.
3. Choose **None**, **View** or **Manage** for each area. The three choices are at the right of each row.
4. Click "**Create**" at the bottom right.

![The New Role form, one row per area, with the choices None, View and Manage at the right of each row](/img/features/roles/new-role.png)

When the role is created the page shows `Role "<name>" created.`

## Editing a Role

1. Click "**Edit**" on the role's row in the list.
2. Change the level of the areas.
3. Click "**Save**".

The change takes effect at once, in sessions already open too.

## Deleting a Role

1. Click "**Delete**" on the role's row in the list.
2. Click "**Delete**" in the confirmation dialog.

A role that is still in use is refused:

| Message | What to do |
|---|---|
| `1 account has this role. Give them another role first.` | Under "**Settings → Users**", give the accounts that have this role another role, see the next section. Then delete the role |
| `1 Active Directory group has this role. Give it another role first.` | Under "**Settings → Active Directory**", in the **Group access** card, give the group mapped to this role another role and click "**Save**". Then delete the role |
| `1 LDAP group has this role. Give it another role first.` | Under "**Settings → LDAP**", in the **Group access** card, give the group mapped to this role another role and click "**Save**". Then delete the role |

## Giving an Account a Role

When creating an account, choose the role under **Role** in the New User form, see [Creating a Local Account](./users.md#creating-a-local-account).

To change the role of an existing account:

1. Open "**Settings → Users**" and click "**Access**" on the account's row.
2. Choose the new role under **Role**.
3. Click "**Save**".

The change takes effect at once.
