---
id: active-directory-access
title: Giving Active Directory Accounts and Groups Access
---

# Giving Active Directory Accounts and Groups Access

The role of an Active Directory account in K8s Sentinel, and the namespaces it reaches, are set in K8s Sentinel, not in Active Directory. This page shows how to give access to the members of a group and to one account, and how to change and remove that access.

It takes Manage on System, with an account that reaches the whole cluster.

Which setting applies when an account has more than one is explained in [About Active Directory Sign-In](./active-directory-concepts.md#how-access-is-decided).

## Before You Start

- [Connecting to Active Directory](./active-directory.md) is completed
- "**Let Active Directory accounts sign in**", at the top of the **Connection** card on the **Active Directory** tab of "**Settings → Active Directory / LDAP**", is ticked and "**Save**" was clicked. Until it is ticked and saved, no Active Directory account can sign in, and adding an account by name shows `Active Directory is not set up; do that under Settings, Active Directory / LDAP first`

## Giving a Group Access

The members of the group, members of nested groups included, sign in with the role and namespaces given here.

1. Open the **Active Directory** tab of "**Settings → Active Directory / LDAP**" and click "**+ Add Group**" in the **Group access** card.
2. Enter the group's DN in **AD group (name or DN)**, for example `CN=Platform-Admins,OU=Teams,DC=example,DC=com`. The row matches that one group.
3. Choose the role in **Role**. The default is `viewer`.
4. Choose what the members reach. A new row is "**Whole cluster**": the members reach the whole cluster. To limit the members to some namespaces, choose "**Selected namespaces**" and tick them in the list. "**Selected namespaces**" with none ticked cannot be saved.
5. With several rows, order them with the up and down arrows at the right of each row. For an account in several groups, the first matching row from the top applies.
6. In the **Test** card, enter the name of a member of the group in **Username (optional)** and click "**Test**". The last line of the result shows the role and scope the account would get, for example:

   ```text
   By its groups: role admin, whole cluster.
   ```

7. Click "**Save**".

A row no group could match (a DN that is not under the base DN, or a mistyped DN) makes the save fail, see [A Group Is Refused on Save](./active-directory-troubleshooting.md#a-group-is-refused-on-save). How the field is compared with groups is in [How Groups Are Matched](./active-directory-reference.md#how-groups-are-matched).

![The Active Directory page under Settings, with Connection filled in and two groups, written as DNs, under Group access: Platform-Admins and Platform-Viewers](/img/v0.99/features/active-directory/settings.png)

The test result of step 6:

![The Test card listing the groups of the account bob, and the viewer role and two namespaces its groups give it](/img/features/active-directory/test.png)

A member of the group appears in the list under "**Settings → Users**" after its first sign-in, with the **AD** and **By group** badges.

## Giving One Account Access

1. Open "**Settings → Users**" and click "**+ New User**".
2. Choose "**Active Directory**" under **Account**.
3. Enter the account's logon name in **Active Directory username**, for example `alice`.
4. Choose the role in **Role**, and `Whole cluster` or `Selected namespaces` under **Access**.
5. Click "**Add**".

![The New User form with Active Directory chosen under Account and carol entered as the Active Directory username](/img/features/users/new-user-ad.png)

K8s Sentinel looks the name up in Active Directory first and adds the account only when it is found. It creates and changes nothing in Active Directory, and it does not keep the account's password. When the account is added it shows `Active Directory user "alice" added.`, and the account is in the list with the **AD** badge.

Messages shown when the account cannot be added:

| Message | Cause | What to do |
|---|---|---|
| `Active Directory is not set up; do that under Settings, Active Directory / LDAP first` | Active Directory sign-in is not switched on | Tick "**Let Active Directory accounts sign in**" on the **Active Directory** tab of "**Settings → Active Directory / LDAP**" and click "**Save**", see [Connecting to Active Directory](./active-directory.md#step-3-switch-it-on-and-save) |
| `Active Directory has no account named "<name>"` | No account of that name is found under the base DN | Check the logon name |
| `user "<name>" already exists` | There is already an account of that name: a local account, an LDAP account, or an Active Directory account that has signed in through a group and carries the **By group** badge | When it is an Active Directory account, use "**Access**" on it, see the next section |

## Changing an Account's Role and Namespaces

1. Under "**Settings → Users**", click "**Access**" on the account's row.
2. Choose the new **Role** and scope, and click "**Save**".

The change takes effect at once, in sessions the account already has open too.

Done on an account with the **By group** badge, this removes the badge: from then on the role and namespaces set here apply to the account, and the groups it is in no longer decide its access.

## Removing an Account's Access

Under "**Settings → Users**", click "**Delete**" on the account's row. Sessions the account has open end at once.

If the account is still in a group listed under **Group access**, it comes back at its next sign-in with that group's role and namespaces. To keep it out entirely, it must also be in no listed group: take it out of the group in Active Directory, or remove the group under **Group access**.

## Removing a Group's Access

1. On the **Active Directory** tab of "**Settings → Active Directory / LDAP**", in the **Group access** card, click the trash icon at the right of the row.
2. Click "**Save**".

Saving signs every Active Directory account out. An account that had access only through this group is refused when it signs in again.

## Giving Access to a Name That Is in Both Directories

With LDAP sign-in switched on too, a name that is an account in Active Directory and in the LDAP directory cannot sign in through a group. What to do is in [Giving Access to a Name That Is in Both Directories](./ldap-access.md#giving-access-to-a-name-that-is-in-both-directories).
