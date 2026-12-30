---
id: ldap-concepts
title: About LDAP Sign-In
---

# About LDAP Sign-In

This page explains how signing in to K8s Sentinel with an account of an LDAP directory works: where the password is checked, why groups are kept as DNs, how access is decided, whose a name is when Active Directory is switched on too, and what the limits of the feature are.

The steps are in [Connecting to an LDAP Directory](./ldap.md) and [Giving LDAP Accounts and Groups Access](./ldap-access.md); the fields and messages are in the [LDAP Settings Reference](./ldap-reference.md).

## Authentication in the Directory, Authorization in K8s Sentinel

The feature keeps two things apart, as [Active Directory sign-in](./active-directory-concepts.md) does:

- **Who someone is** is answered by the LDAP directory. K8s Sentinel connects to the server over LDAPS or StartTLS, and the server checks the password. K8s Sentinel keeps no password of an LDAP account, and it creates and changes nothing in the directory
- **What someone may do** is answered by K8s Sentinel. Roles and namespaces are set in K8s Sentinel, for one account or for an LDAP group

Active Directory has one shape for accounts and groups, and K8s Sentinel knows how to read it. LDAP directories differ: which attribute holds an account's name, which entries are accounts and how a group records its members are the directory administrator's choices. That is why the LDAP page has an **Accounts and groups** card the Active Directory page does not have: it is where an administrator tells K8s Sentinel the shape of this directory.

## What Happens at Sign-In

After someone submits a name and password on the sign-in form:

1. K8s Sentinel checks them as a local account first. On a match the person is signed in, and no directory is contacted.
2. If it is not a local account and LDAP sign-in is on, K8s Sentinel connects to the server as the bind account, finds the account under the base DN, and reads the groups it is in under the group base DN.
3. K8s Sentinel opens a second connection and binds to the server with the DN of the account it found and the password that was typed. Whether the password is right, and whether the account is switched off or locked, is for the server to judge.
4. Once the password is accepted, K8s Sentinel decides the account's role and namespaces in the order of [How Access Is Decided](#how-access-is-decided).

The connection is LDAPS or StartTLS, and the server's certificate is checked with either. There is no unencrypted LDAP and no option to switch the certificate check off, because what travels on this connection is people's passwords. An empty password is refused before the directory is asked, because a directory takes a bind with a name and no password for an anonymous bind and answers it with success.

## Groups Are Kept as DNs

In an LDAP directory the one thing that points at exactly one entry is its DN. A name does not: two branches can each hold a group of the same name, and whoever may create entries in some branch can create a group named like the administrators' group there and put themselves in it.

So a group under **Group access** is always kept as its DN, and a sign-in compares DNs only. An administrator may still type a name: on "**Save**", K8s Sentinel looks the name up under the group base DN, accepts it only when exactly one group has it, and puts the DN it found in the field, so the administrator sees which group was given access. The lookup is made once, at the save; a group of that name created in the directory later gets nothing.

This is also what **Group base DN** is for: an entry outside it is no group, whatever its object class or its name. With the group base DN set to a branch only the directory's administrators write to, an entry that somebody creates in another branch is never taken for a group.

## How Access Is Decided

The order is the same as for an Active Directory account:

- **A role given to one account wins over its groups.** An account added on the Users page, or changed there with "Access", goes by what is set there, and the groups it is in no longer matter
- **Among groups, the first match from the top applies.** For an account in several listed groups, only the row highest in the list is used; the groups' access is not combined
- **An account with neither is refused.** An account with the right password but no access is told on the sign-in form that it has not been given access, not that its password is wrong

For an account that signs in through a group, the role and namespaces are decided anew from its groups at every sign-in.

## When a Change Takes Effect

**A change made in K8s Sentinel applies at once.** Changing the role, changing the namespaces or deleting the account reaches sessions the account already has open. Saving the LDAP settings makes every LDAP account sign in again, because what they may do was decided under the old settings; no session from before the save is good after it, nor is one from before its account was deleted, also when an account of that name is made again.

**A change made in the directory applies at the next sign-in.** K8s Sentinel asks the directory only at sign-in. After an account is switched off, locked or taken out of a group, a session it has open lasts until it ends, at the latest after the [Session Timeout](./users-reference.md#session-timeout). To end it at once, delete the account on the Users page.

## Both Directories Switched On

Active Directory sign-in and LDAP sign-in can be switched on together. There is still one sign-in form, and nobody chooses a directory on it, so K8s Sentinel has to work out which directory a name is from. It goes by one rule: **an account is from one directory, and stays so.**

```mermaid
flowchart TD
    A[The name typed is no local account's] --> B{Does K8s Sentinel already\nhave an account of that name?}
    B -- Yes --> C[Checked against that\naccount's directory only]
    B -- No --> D{Have both directories answered?}
    D -- No --> E[Refused, naming the directory\nthat could not be reached]
    D -- Yes --> F{How many directories\nhave the name?}
    F -- One --> G[Checked against that directory]
    F -- Two --> H[Refused until an administrator adds\none of them by name on the Users page]
    F -- None --> I[Refused]
```

**A name that has an account.** An account that has signed in, or that an administrator added by name, is on the Users page with the **AD** or the **LDAP** badge. From then on its name is checked against its directory only, however it is typed and whether or not the other directory can be reached. Somebody of the same name in the other directory cannot sign in with it.

**A name that has no account yet.** K8s Sentinel has to know what both directories make of the name before it can decide, so both must answer:

- When only one directory has the name, it is that directory's account
- When both have it, these are two people. K8s Sentinel cannot know which of them is signing in, so neither can, until an administrator adds one of them by name on the Users page; see [Giving Access to a Name That Is in Both Directories](./ldap-access.md#giving-access-to-a-name-that-is-in-both-directories). The sign-in form shows a wrong password, and the reason is in the Audit Log
- When one of the directories cannot be reached, K8s Sentinel cannot know that the name is not somebody's in that directory, so it refuses the sign-in and names the directory that could not be reached

No password is sent to either directory before this is settled. That way nobody's password goes to a directory that is not theirs.

### While One Directory Cannot Be Reached

- **People who have signed in before** are not affected, unless theirs is the directory that cannot be reached
- **People who have no account yet** are refused, whichever directory they are in, until both directories answer. During that time the message on the sign-in form tells a name that has an account from one that has none
- **Local accounts** pass through no directory and sign in as always

`EXAMPLE\name` is the exception. That form is Active Directory's, and no LDAP account is written so, so a sign-in typed that way is not refused because LDAP cannot be reached. K8s Sentinel still gives LDAP 10 seconds to say whether it has the name too. When LDAP does not answer, the Active Directory person signs in and has the name; if LDAP also has somebody of that name, that person cannot sign in until an administrator deletes the account on the Users page. Until then, that person's attempts are checked against Active Directory under the name, and several of them can lock the Active Directory account there. A name typed with an `@`, or with nothing, waits for both directories.

## The Part Local Accounts Play

Local accounts stay, and they are tried first:

- **There is a way in when a directory cannot be reached.** A local account's sign-in passes through no directory. K8s Sentinel refuses to delete, re-role or limit the last local account with the Admin role and the whole cluster, and LDAP accounts and Active Directory accounts do not count towards that
- **A local account's name is that account's alone.** A name that is a local account's is never tried against a directory

## Limits

- **One LDAP directory and one server URL.** K8s Sentinel does not try another server when the first cannot be reached. Active Directory likewise has one domain
- **It is not single sign-on without a password prompt.** The password is still typed on K8s Sentinel's sign-in form. An anonymous bind and SASL are not supported, and an LDAP account's password cannot be changed in K8s Sentinel
- **No nested groups with `posixGroup`.** It records members by name and cannot hold a group
- **An account in too many groups is refused.** An account in more than 1000 groups, or in more than the server lists in one answer (500 for OpenLDAP unless raised), is refused; it is not decided on part of its groups
- **A DN is saved as typed, and the directory is not asked about it.** A DN of no group (a typo in a name inside it, or a letter outside ASCII in another case than the directory has it) is saved and gives nobody a role. "**Test**" with a member's name shows whether a row matches
- **A name is the one group that has it when Save is clicked.** With Group base DN empty, the lookup covers everything under the base DN. Where people other than the directory's administrators may create entries under the base DN, Group base DN must be set to a branch only the administrators write to
- **Settings with a group's name or a group base DN need the directory to answer when they are saved.**
- **`memberOf on the account` believes what the account's entry lists**, for the groups under the group base DN that the bind account can read. In a directory where people may write their own `memberOf`, Groups must be `Members by DN`
- **Two entries of one name are nobody.** Whoever may add an entry under the base DN that matches the user filter can keep an account from signing in by adding a second entry of its name. Only the directory's administrators must be able to add entries under the base DN that match the user filter. The local administrator account is not affected
- **The directory's password policy is the directory's.** Wrong passwords typed on K8s Sentinel's sign-in form count towards the directory's lockout. K8s Sentinel limits sign-in attempts per source address, not per account
- **The settings are kept in `ldap.json` in the data directory.** With the default `emptyDir`, the settings and the accounts are lost when the pod is replaced, see [Persistent Storage (PV / PVC)](../installation/persistent-storage.md)

## What Was Tested

The feature was tested in these conditions:

- OpenLDAP 2.4 with `groupOfNames`, `groupOfUniqueNames` and `posixGroup` groups
- 389 Directory Server 2.4 with FreeIPA's tree, with `memberOf` and nested groups
- Switched on beside a Windows Server 2019 domain controller

These were not tested:

- A real FreeIPA server
- OpenLDAP's `ppolicy` and its `memberOf` overlay
- An account in more than 1000 groups on a real server
- More than one replica of K8s Sentinel
