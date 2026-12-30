---
id: active-directory-concepts
title: About Active Directory Sign-In
---

# About Active Directory Sign-In

This page explains how signing in to K8s Sentinel with an Active Directory account works: where the password is checked, how access is decided, when a change takes effect, and what the limits of the feature are.

The steps are in [Connecting to Active Directory](./active-directory.md) and [Giving Active Directory Accounts and Groups Access](./active-directory-access.md); the fields and messages are in the [Active Directory Settings Reference](./active-directory-reference.md).

## Authentication in Active Directory, Authorization in K8s Sentinel

The feature keeps two things apart:

- **Who someone is** is answered by Active Directory. K8s Sentinel connects to a domain controller over LDAPS (TCP 636), and the domain controller checks the password. K8s Sentinel keeps no password of an Active Directory account, and it creates and changes nothing in Active Directory
- **What someone may do** is answered by K8s Sentinel. Roles and namespaces are set in K8s Sentinel, for one account or for an Active Directory group

So the Active Directory administrator does not have to shape the directory for K8s Sentinel, and only provides an ordinary account that can read it. The roles are still K8s Sentinel's own [roles](./roles.md); custom roles and [namespace limits](./namespace-access.md) apply to Active Directory accounts as they do to local ones.

## What Happens at Sign-In

After someone submits a name and password on the sign-in form:

1. K8s Sentinel checks them as a local account first. On a match the person is signed in, and Active Directory is not contacted.
2. If it is not a local account and Active Directory sign-in is on, K8s Sentinel connects to the domain controller as the bind account, finds the account under the base DN, and reads every group it is in, nested groups included.
3. K8s Sentinel opens a second connection and signs in to the domain controller as the account it found, with the password that was typed. Whether the password is right, and whether the account is disabled or locked out, is for the domain controller to judge.
4. Once the password is accepted, K8s Sentinel decides the account's role and namespaces in the order of the next section.

The connection is always LDAPS, and the domain controller's certificate is always checked. There is no unencrypted LDAP and no option to switch the certificate check off, because what travels on this connection is people's passwords.

## How Access Is Decided

```mermaid
flowchart TD
    A[Active Directory accepted the name and password] --> B{Does the account have\na role of its own\non the Users page?}
    B -- Yes --> C[That role and those namespaces apply]
    B -- No --> D{Is the account in a group\nlisted under Group access?}
    D -- Yes --> E[The first matching group\nfrom the top applies]
    D -- No --> F[The sign-in is refused]
```

- **A role given to one account wins over its groups.** An account added on the Users page, or changed there with "Access", goes by what is set there, and the groups it is in no longer matter. This is how one member gets access that differs from the group's
- **Among groups, the first match from the top applies.** For an account in several listed groups, the groups' access is not combined: only the row highest in the list is used. Which access someone in two groups gets therefore depends on the order of the two rows
- **An account with neither is refused.** An account with the right password but no access is told on the sign-in form that it has not been given access, not that its password is wrong. That sends the person to an administrator, not off to reset a password that was right

For an account that signs in through a group, the role and namespaces are decided anew from its groups at every sign-in.

## When a Change Takes Effect

Which side a change is made on decides how soon it applies.

**A change made in K8s Sentinel applies at once.** Changing the role, changing the namespaces or deleting the account reaches sessions the account already has open, because K8s Sentinel reads the account's current settings on every request. Saving the Active Directory settings makes every Active Directory account sign in again, because what they may do was decided under the old settings; no session from before the save is good after it, nor is one from before its account was deleted, also when an account of that name is made again. A sign-in that is under way during the save is refused, and the person signs in again. A role given by name is kept through a save.

**A change made in Active Directory applies at the next sign-in.** K8s Sentinel asks Active Directory only at sign-in. After an account is disabled, locked out or taken out of a group, a session it has open lasts until it ends, at the latest after the [Session Timeout](./users-reference.md#session-timeout). To end it at once, delete the account on the Users page.

## The Part Local Accounts Play

Local accounts stay, and they are tried first. Two things follow:

- **There is a way in when the domain controller cannot be reached.** A local account's sign-in does not pass through Active Directory. K8s Sentinel refuses to delete, re-role or limit the last local account with the Admin role and the whole cluster, and Active Directory accounts do not count towards that. While the domain controller cannot be reached, an Active Directory account's sign-in says so; it is not called a wrong password
- **A local account's name is that account's alone.** A name that is a local account's is never tried against Active Directory, and an Active Directory account of the same name cannot sign in

## Switched On Beside LDAP

Active Directory sign-in can be switched on together with [LDAP sign-in](./ldap-concepts.md). An account is then from one of the two directories and stays so, and a name that has no account yet can sign in only when both directories have answered and exactly one has it. The whole of it is in [Both Directories Switched On](./ldap-concepts.md#both-directories-switched-on).

## Limits

- **It is not single sign-on without a password prompt.** The Active Directory password is still typed once on K8s Sentinel's sign-in form. Kerberos, AD FS, SAML and OIDC are not supported
- **LDAPS only.** To a domain controller, plain LDAP on port 389 and StartTLS are not offered
- **One server URL and one domain.** K8s Sentinel does not try a second domain controller when the first is down, and does not follow a referral to another domain. With several domain controllers, the Server URL must hold a name that reaches whichever is up
- **Account states show only the general message.** An account whose password has expired or must be changed, or that is locked out, sees `Invalid username or password`; the reason is in K8s Sentinel's log, see [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results). Passwords are changed in Active Directory, not in K8s Sentinel
- **Active Directory itself refuses to sign in an account that is in more than about a thousand groups.**
- **A group written as a name is every group of that name.** A row under Group access that holds a name matches a group of that name in any OU under the base DN. A row that holds a DN matches that one group, see [How Groups Are Matched](./active-directory-reference.md#how-groups-are-matched)
- **A domain controller that does not answer is given up.** A connection has 10 seconds to be made, and everything asked of the domain controller for one sign-in or one Test has 20
- **The settings are kept in `directory.json` in the data directory.** With the default `emptyDir`, the settings and the accounts are lost when the pod is replaced; keeping them takes a PersistentVolume, see [Persistent Storage (PV / PVC)](../installation/persistent-storage.md)
- **Sign-in attempts are limited per source address.** This is the same as for local accounts. Many people signing in at the same moment from one address (a shared proxy, for example) can be told to try again in a minute

## What Was Tested

The feature was tested in these conditions:

- Active Directory on Windows Server 2019, a single domain with one domain controller
- 3000 users, 1200 groups, 20 levels of group nesting, an account in 1005 groups, and names with spaces and non-ASCII characters
- K8s Sentinel opened directly, through Rancher, and through the Kubernetes API server's service proxy
- Installed with `deploy/install.sh` and from the offline bundle

The released build of v0.98.0 was tested against a Samba Active Directory domain controller; an earlier build of the change was tested against Windows Server.

These were not tested:

- A second domain controller
- A child domain
- A second forest
- Trusts between domains
