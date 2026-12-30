---
id: users
title: Managing User Accounts
sidebar_position: 13
---

# Managing User Accounts

This page shows how to create a local account, change passwords, change an account's role and namespaces, delete an account and set the session timeout under "**Settings → Users**".

Creating and deleting accounts, changing roles and resetting someone else's password take Manage on System. What the fields and badges on the page mean is in the [Users Page Reference](./users-reference.md).

![The Users list, with the columns Name, Role, Access, Created and Actions, holding local accounts, Active Directory accounts with the AD badge and LDAP accounts with the LDAP badge](/img/features/users/list.png)

## Creating a Local Account

1. Click "**+ New User**" at the top right of the page.
2. Choose "**Local**" under **Account**.
3. Fill in **Username** and **Password**. The password is at least 8 characters.
4. Choose the role in **Role**.
5. Under **Access**, choose `Whole cluster` or `Selected namespaces`. With the latter, tick the namespaces the account may reach, see [Limiting an Account to Namespaces](./namespace-access.md).
6. Click "**Create**".

![The New User form with Local chosen under Account and Selected namespaces under Access](/img/features/users/new-user.png)

## Adding an Active Directory Account

An Active Directory account is added by name, without a password. The steps are in [Giving One Account Access](./active-directory-access.md#giving-one-account-access).

## Adding an LDAP Account

An LDAP account is added by name, without a password. The steps are in [Giving One Account Access](./ldap-access.md#giving-one-account-access).

## Changing Your Own Password

1. Click "**Change password**" at the top right of the page.
2. Enter **Current Password** and **New Password**.
3. Click "**Update**".

![Change Password dialog opened from the header](/img/features/users/header-change-password.png)

The browser you are using stays signed in, and every other session of the account ends at once. When the change is refused, the dialog stays open and the reason is shown.

The password of an Active Directory account or an LDAP account is changed in its directory; the page does not have this button for it.

## Resetting Another Account's Password

1. Click "**Change Password**" on the account's row in the user list.
2. Enter the new password and save.

![Change Password dialog](/img/features/users/change-password.png)

This takes Manage on System, with an account that reaches the whole cluster. The sessions the account has open end at once.

## Changing an Account's Role and Namespaces

1. Click "**Access**" on the account's row in the user list.
2. Choose the new role in **Role**, and `Whole cluster` or `Selected namespaces`.
3. Click "**Save**".

![Access dialog](/img/features/users/access-dialog.png)

The change takes effect at once, in sessions the account already has open too.

## Deleting an Account

1. Click "**Delete**" on the account's row in the user list.
2. Click "**Delete**" in the confirmation dialog.

The sessions the account has open end at once and return to the sign-in page.

## Setting the Session Timeout

1. In the **Session Timeout** card at the bottom of the page, enter the number of seconds in **Timeout (seconds)**.
2. Click "**Save**" at the bottom right of the card.

When it is saved the page shows:

```text
Session timeout updated. Takes effect on next login.
```

The new timeout applies from the next sign-in. Sessions that are already open are not affected.
