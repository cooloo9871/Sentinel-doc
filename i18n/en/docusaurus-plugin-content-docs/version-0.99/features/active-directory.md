---
id: active-directory
title: Connecting to Active Directory
---

# Connecting to Active Directory

This page shows how to connect K8s Sentinel to an Active Directory domain controller, so that people can sign in on the same sign-in form with their Active Directory name and password.

The feature is off until this page is completed. It takes Manage on System, with an account that reaches the whole cluster.

Once the connection is set up, no Active Directory account can sign in yet. Which accounts may sign in, and what they may do, is set as described in [Giving Active Directory Accounts and Groups Access](./active-directory-access.md).

Active Directory sign-in can be switched on beside [LDAP sign-in](./ldap.md). What happens with both switched on is explained in [Both Directories Switched On](./ldap-concepts.md#both-directories-switched-on).

## Before You Start

Get these four things from the Active Directory administrator:

| Item | Description |
|---|---|
| **The domain controller's name** | The DNS name of the domain controller, for example `dc01.example.com`. The domain controller must have an LDAPS certificate: the domain runs a certificate authority (AD CS), or a server certificate was installed on it by hand. Without one it does not answer on TCP 636 |
| **The SHA-256 fingerprints of the certificates** | The SHA-256 fingerprint of the domain controller's certificate, and that of the certificate of the CA that issued it. Step 1 compares them with the certificate K8s Sentinel gets from the domain controller |
| **A bind account and its password** | An ordinary domain account that K8s Sentinel reads the directory with. It needs no special rights, and its password must be set not to expire |
| **The base DN** | Where accounts and groups are searched for, for example `DC=example,DC=com` |

Also make sure that:

- The K8s Sentinel pod reaches the domain controller on **TCP 636**
- [Persistent Storage (PV / PVC)](../installation/persistent-storage.md) is set up. With the default `emptyDir`, the settings of this page are lost when the pod is replaced

## Step 1: Fill In the Connection Settings

Open "**Settings → Active Directory / LDAP**" and choose the **Active Directory** tab at the top of the page. "**Let Active Directory accounts sign in**", at the top of the **Connection** card, stays unticked until step 3.

Fill in the **Connection** card:

1. **Server URL**: `ldaps://` followed by the domain controller's name and port, for example `ldaps://dc01.example.com:636`.
2. Click "**Get from server**" at the top right of **CA certificate (PEM)**. K8s Sentinel connects to **Server URL** and lists the certificate the domain controller presented below the field.
3. Compare **SHA-256** with the fingerprint of the domain controller's certificate that the administrator gave you. When the panel has **CA SHA-256**, compare it with the fingerprint of the CA certificate as well.
4. Click "**Trust**". **CA certificate (PEM)** and **Certificate name (optional)** are filled in. Nothing is saved yet.
5. **Bind account**: the bind account, for example `svc-sentinel@example.com`.
6. **Bind password**: the bind account's password.
7. **Base DN**: for example `DC=example,DC=com`.

![The Connection card of the Active Directory tab, the panel below the CA certificate field listing Names, Issuer, Expires, SHA-256, Certificate name and Trusts, with the Trust and Cancel buttons](/img/v0.99/features/active-directory/get-from-server.png)

If the cluster's DNS does not resolve the domain controller's name, put the domain controller's IP address in **Server URL** (for example `ldaps://192.0.2.10:636`). **Certificate name** in the panel shows the name on the certificate (for example `dc01.example.com`), marked `Server URL has 192.0.2.10`. After "**Trust**" this name is in **Certificate name (optional)**.

When the panel shows an error and no "**Trust**", the certificate cannot be used, see [Certificates That Cannot Be Trusted](./active-directory-reference.md#certificates-that-cannot-be-trusted).

Every field is described in the [Active Directory Settings Reference](./active-directory-reference.md).

## Step 2: Test the Connection

Click "**Test**" in the **Test** card. The test uses what is on the form now; nothing has to be saved first.

When the connection works, it shows:

```text
Connected, and the bind account was accepted.
```

Then enter the name of an Active Directory account (for example `alice`) in **Username (optional)** and click "**Test**" again. The result lists the account's DN and the groups it is in, which shows that K8s Sentinel finds accounts under the base DN. The test asks for nobody's password.

If the test shows an error, see [Troubleshooting Active Directory Sign-In](./active-directory-troubleshooting.md).

## Step 3: Switch It On and Save

1. Tick "**Let Active Directory accounts sign in**" at the top of the **Connection** card.
2. Click "**Save**".

Saved without the tick, the connection settings are kept, but no Active Directory account can sign in and none can be added by name.

When the settings are saved, it shows:

```text
Active Directory settings saved. Active Directory accounts sign in again.
```

After a reload the fields are still filled in, and **Bind password** is empty with the placeholder `Saved. Leave empty to keep it.`.

Next, set which accounts may sign in as described in [Giving Active Directory Accounts and Groups Access](./active-directory-access.md).

## Changing the Settings

Change any field and click "**Save**". An empty **Bind password** keeps the saved one.

When any of these is changed, the bind account's password must be typed again in **Bind password**, for "**Test**" and for "**Save**":

- The host or the port in **Server URL**
- **CA certificate (PEM)**
- **Certificate name (optional)**

Every save makes all Active Directory accounts sign in again. Accounts that got their access through a group disappear from the Users list and come back at their next sign-in. LDAP accounts are not affected.

After the settings are pointed at another domain, look over the accounts with the **AD** badge under "**Settings → Users**": a role given by name is kept, and in another domain the same name can be another person.

## Switching Active Directory Sign-In Off

Untick "**Let Active Directory accounts sign in**" and click "**Save**". Active Directory accounts that are signed in are signed out and can no longer sign in. Local accounts and LDAP accounts are not affected. The fields and the saved bind password are kept.

## Deleting the Saved Bind Password

1. Untick "**Let Active Directory accounts sign in**".
2. Clear **Bind account**.
3. Click "**Save**".

After a reload, **Bind password** no longer shows `Saved. Leave empty to keep it.`. To switch Active Directory sign-in on again, fill in **Bind account** and **Bind password** again.
