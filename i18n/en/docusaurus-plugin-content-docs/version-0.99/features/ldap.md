---
id: ldap
title: Connecting to an LDAP Directory
---

# Connecting to an LDAP Directory

This page shows how to connect K8s Sentinel to an LDAP directory (OpenLDAP, 389 Directory Server or FreeIPA), so that people can sign in on the same sign-in form with their name and password in that directory.

The feature is off until this page is completed. It takes Manage on System, with an account that reaches the whole cluster.

Once the connection is set up, no LDAP account can sign in yet. Which accounts may sign in, and what they may do, is set as described in [Giving LDAP Accounts and Groups Access](./ldap-access.md).

LDAP sign-in can be switched on beside [Active Directory sign-in](./active-directory.md). What happens with both switched on is explained in [Both Directories Switched On](./ldap-concepts.md#both-directories-switched-on).

## Before You Start

Get these five things from the directory's administrator:

| Item | Description |
|---|---|
| **The server's name and its encryption** | The DNS name of the LDAP server, for example `ldap.example.com`, and the encryption it offers: LDAPS (TCP 636) or StartTLS (TCP 389) |
| **The SHA-256 fingerprints of the certificates** | The SHA-256 fingerprint of the server's certificate, and that of the certificate of the CA that issued it. Step 1 compares them with the certificate K8s Sentinel gets from the server |
| **A bind account and its password** | The account K8s Sentinel reads the directory with, by its DN, for example `cn=sentinel,ou=services,dc=example,dc=com`. It must be able to read and search the people and the groups; it does not need to read their passwords |
| **The base DN** | Where accounts and groups are searched for, for example `dc=example,dc=com` |
| **The kind of groups and where they are** | The object class of the groups (`groupOfNames`, `groupOfUniqueNames` or `posixGroup`) and the branch they are in, for example `ou=groups,dc=example,dc=com` |

Also make sure that:

- The K8s Sentinel pod reaches the LDAP server on **TCP 636** (LDAPS) or **TCP 389** (StartTLS)
- [Persistent Storage (PV / PVC)](../installation/persistent-storage.md) is set up. With the default `emptyDir`, the settings of this page are lost when the pod is replaced

## Step 1: Fill In the Connection Settings

Open "**Settings → Active Directory / LDAP**" and choose the **LDAP** tab at the top of the page. "**Let LDAP accounts sign in**", at the top of the **Connection** card, stays unticked until step 4.

Fill in the **Connection** card:

1. **Encryption**: choose the encryption the server offers, `LDAPS` or `StartTLS`. The start of **Server URL** follows the choice: `ldaps://` for `LDAPS`, `ldap://` for `StartTLS`.
2. **Server URL**: the server's name and port. For LDAPS, for example `ldaps://ldap.example.com:636`; for StartTLS, for example `ldap://ldap.example.com:389`.
3. Click "**Get from server**" at the top right of **CA certificate (PEM)**. K8s Sentinel connects to **Server URL** and lists the certificate the server presented below the field.
4. Compare **SHA-256** with the fingerprint of the server's certificate that the administrator gave you. When the panel has **CA SHA-256**, compare it with the fingerprint of the CA certificate as well.
5. Click "**Trust**". **CA certificate (PEM)** and **Certificate name (optional)** are filled in. Nothing is saved yet.
6. **Bind account**: the bind account's DN, for example `cn=sentinel,ou=services,dc=example,dc=com`.
7. **Bind password**: the bind account's password.
8. **Base DN**: for example `dc=example,dc=com`.

![The Connection card of the LDAP tab, the panel below the CA certificate field listing Names, Issuer, Expires, SHA-256, Certificate name and Trusts, with the Trust and Cancel buttons](/img/v0.99/features/ldap/get-from-server.png)

If the cluster's DNS does not resolve the server's name, put the server's IP address in **Server URL** (for example `ldaps://192.0.2.20:636`). **Certificate name** in the panel shows the name on the certificate (for example `ldap.example.com`), marked `Server URL has 192.0.2.20`. After "**Trust**" this name is in **Certificate name (optional)**.

When the panel shows an error and no "**Trust**", the certificate cannot be used, see [Certificates That Cannot Be Trusted](./ldap-reference.md#certificates-that-cannot-be-trusted).

With either kind of encryption the server's certificate is checked, and nothing is sent before TLS is up.

## Step 2: Fill In the Account and Group Settings

The four fields of the **Accounts and groups** card say how K8s Sentinel finds accounts and groups in the directory. Fill them in by the kind of directory:

| Directory | Base DN | User name attribute | User filter | Groups |
|---|---|---|---|---|
| OpenLDAP with `groupOfNames` or `groupOfUniqueNames` groups | The directory's suffix, for example `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |
| OpenLDAP with `posixGroup` groups | The directory's suffix, for example `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by name (posixGroup)` |
| 389 Directory Server | The directory's suffix, for example `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |
| FreeIPA | `cn=accounts,dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |

On a new installation, **User name attribute**, **User filter** and **Groups** already hold the values of the first row.

Enter the branch the groups are in under **Group base DN**, for example `ou=groups,dc=example,dc=com`. Only an entry under this branch is taken for a group.

Every field is described in the [LDAP Settings Reference](./ldap-reference.md).

## Step 3: Test the Connection

Click "**Test**" in the **Test** card. The test uses what is on the form now; nothing has to be saved first.

When the connection works, it shows:

```text
Connected, and the bind account was accepted.
```

Then enter the name of an LDAP account (for example `erin`) in **Username (optional)** and click "**Test**" again. The result lists the account's DN and the groups it is in, which shows that K8s Sentinel finds accounts under the base DN and their groups under the group base DN. The test asks for nobody's password.

If the test shows an error, see [Troubleshooting LDAP Sign-In](./ldap-troubleshooting.md).

## Step 4: Switch It On and Save

1. Tick "**Let LDAP accounts sign in**" at the top of the **Connection** card.
2. Click "**Save**".

When the settings are saved, it shows:

```text
LDAP settings saved. LDAP accounts sign in again.
```

After a reload the fields are still filled in, and **Bind password** is empty with the placeholder `Saved. Leave empty to keep it.`.

![The LDAP page under Settings, with Connection and Accounts and groups filled in and two groups, written as DNs, under Group access](/img/v0.99/features/ldap/settings.png)

Next, set which accounts may sign in as described in [Giving LDAP Accounts and Groups Access](./ldap-access.md).

## Changing the Settings

Change any field and click "**Save**". An empty **Bind password** keeps the saved one.

When any of these is changed, the bind account's password must be typed again in **Bind password**, for "**Test**" and for "**Save**":

- The host, the port or the kind of encryption in **Server URL**
- **CA certificate (PEM)**
- **Certificate name (optional)**

Every save makes all LDAP accounts sign in again. Accounts that got their access through a group disappear from the Users list and come back at their next sign-in. Active Directory accounts are not affected.

After the settings are pointed at another directory, look over the accounts with the **LDAP** badge under "**Settings → Users**": a role given by name is kept, and in another directory the same name can be another person.

## Switching LDAP Sign-In Off

Untick "**Let LDAP accounts sign in**" and click "**Save**". LDAP accounts that are signed in are signed out and can no longer sign in. Local accounts and Active Directory accounts are not affected. The fields and the saved bind password are kept.

## Deleting the Saved Bind Password

1. Untick "**Let LDAP accounts sign in**".
2. Clear **Bind account**.
3. Click "**Save**".

After a reload, **Bind password** no longer shows `Saved. Leave empty to keep it.`. To switch LDAP sign-in on again, fill in **Bind account** and **Bind password** again.
