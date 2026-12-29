---
id: ldap-access
title: Giving LDAP Accounts and Groups Access
---

# Giving LDAP Accounts and Groups Access

The role of an LDAP account in K8s Sentinel, and the namespaces it reaches, are set in K8s Sentinel, not in the LDAP directory. This page shows how to give access to the members of a group and to one account, how to change and remove that access, and what to do with a name that is an account in both directories.

It takes Manage on System, with an account that reaches the whole cluster.

Which setting applies when an account has more than one is explained in [How Access Is Decided](./ldap-concepts.md#how-access-is-decided).

## Before You Start

- [Connecting to an LDAP Directory](./ldap.md) is completed
- "**Let LDAP accounts sign in**", at the top of the **Connection** card on the **LDAP** tab of "**Settings → Active Directory / LDAP**", is ticked and "**Save**" was clicked. Until it is ticked and saved, no LDAP account can sign in, and adding an account by name shows `LDAP is not set up; do that under Settings, Active Directory / LDAP first`

## Giving a Group Access

The members of the group sign in with the role and namespaces given here.

1. Open the **LDAP** tab of "**Settings → Active Directory / LDAP**" and click "**+ Add Group**" in the **Group access** card.
2. Enter the group's name in **LDAP group (name or DN)**: the `cn` its DN starts with, for example `platform-admins`.
3. Choose the role in **Role**. The default is `viewer`.
4. Choose what the members reach. A new row is "**Whole cluster**": the members reach the whole cluster. To limit the members to some namespaces, choose "**Selected namespaces**" and tick them in the list. "**Selected namespaces**" with none ticked cannot be saved.
5. With several rows, order them with the up and down arrows at the right of each row. For an account in several groups, the first matching row from the top applies.
6. In the **Test** card, enter the name of a member of the group in **Username (optional)** and click "**Test**". The last line of the result shows the role and scope the account would get, for example:

   ```text
   By its groups: role viewer, namespaces payments, web-frontend.
   ```

7. Click "**Save**".

On the save, K8s Sentinel looks the name up among the groups under **Group base DN**. With exactly one group of that name, what is saved is that group's DN, and the field then shows it, for example `cn=platform-admins,ou=groups,dc=example,dc=com`. At a sign-in only DNs are compared, never names.

With no group of that name, or more than one, the save is refused and the message says which row and which groups; see [A Group Name Is Refused on Save or Test](./ldap-troubleshooting.md#a-group-name-is-refused-on-save-or-test).

The test result of step 6:

![The Test card showing the DN of the account erin, the two groups it is in, and the viewer role and two namespaces its groups give it](/img/features/ldap/test.png)

The account `erin` in the image is a member of the group `payments-team`, and `payments-team` is a member of `platform-viewers`, so `erin` counts as a member of `platform-viewers` too. A group in a group counts when **Groups** is `Members by DN` or `memberOf on the account`, and not when it is `Members by name (posixGroup)`; see [Nested Groups](./ldap-reference.md#nested-groups).

A member of the group appears in the list under "**Settings → Users**" after its first sign-in, with the **LDAP** and **By group** badges.

## Giving One Account Access

1. Open "**Settings → Users**" and click "**+ New User**".
2. Choose "**LDAP**" under **Account**.
3. Enter the account's name in **LDAP username**, for example `frank`.
4. Choose the role in **Role**, and `Whole cluster` or `Selected namespaces` under **Access**.
5. Click "**Add**".

![The New User form with LDAP chosen under Account and frank entered as the LDAP username](/img/features/users/new-user-ldap.png)

K8s Sentinel looks the name up in the LDAP directory first and adds the account only when it is found. It creates and changes nothing in the directory, and it does not keep the account's password. When the account is added it shows `LDAP user "frank" added.`, and the account is in the list with the **LDAP** badge.

Messages shown when the account cannot be added:

| Message | Cause | What to do |
|---|---|---|
| `LDAP is not set up; do that under Settings, Active Directory / LDAP first` | LDAP sign-in is not switched on | Tick "**Let LDAP accounts sign in**" on the **LDAP** tab of "**Settings → Active Directory / LDAP**" and click "**Save**", see [Connecting to an LDAP Directory](./ldap.md#step-4-switch-it-on-and-save) |
| `LDAP has no account named "<name>"` | No account of that name is found under the base DN, or two entries have that name | Check the account's name, and **User name attribute** and **User filter** |
| `user "<name>" already exists` | There is already an account of that name: a local account, an Active Directory account, or an LDAP account that has signed in through a group and carries the **By group** badge | When it is an LDAP account, use "**Access**" on it, see the next section |

## Changing an Account's Role and Namespaces

1. Under "**Settings → Users**", click "**Access**" on the account's row.
2. Choose the new **Role** and scope, and click "**Save**".

The change takes effect at once, in sessions the account already has open too.

Done on an account with the **By group** badge, this removes the badge: from then on the role and namespaces set here apply to the account, and the groups it is in no longer decide its access.

## Removing an Account's Access

Under "**Settings → Users**", click "**Delete**" on the account's row. Sessions the account has open end at once.

If the account is still in a group listed under **Group access**, it comes back at its next sign-in with that group's role and namespaces. To keep it out entirely, it must also be in no listed group: take it out of the group in the LDAP directory, or remove the group under **Group access**.

## Removing a Group's Access

1. On the **LDAP** tab of "**Settings → Active Directory / LDAP**", in the **Group access** card, click the trash icon at the right of the row.
2. Click "**Save**".

Saving signs every LDAP account out. An account that had access only through this group is refused when it signs in again.

## Giving Access to a Name That Is in Both Directories

With Active Directory sign-in and LDAP sign-in both switched on, a name that is an account in both directories cannot sign in through a group: the sign-in form shows `Invalid username or password`, and the Audit Log entry gives the reason. An administrator has to say which directory the name is from:

1. Open "**Settings → Users**" and click "**+ New User**".
2. Under **Account**, choose the directory the name is from: "**LDAP**" or "**Active Directory**".
3. Enter the name, choose **Role** and **Access**, and click "**Add**".

From then on the name is checked against the chosen directory only. The person of that name in the other directory cannot sign in to K8s Sentinel.

To give the name to the person in the other directory, delete the account under "**Settings → Users**" and add it again from the other directory. A session the first person still has open is no longer good.

How this works is explained in [Both Directories Switched On](./ldap-concepts.md#both-directories-switched-on).
