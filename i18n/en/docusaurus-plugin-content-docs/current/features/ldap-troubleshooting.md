---
id: ldap-troubleshooting
title: Troubleshooting LDAP Sign-In
---

# Troubleshooting LDAP Sign-In

This page lists, by symptom, what to do when connecting to LDAP or signing in with an LDAP account fails. The first half covers errors shown by "**Test**" and "**Save**" on the **LDAP** tab of "**Settings → Active Directory / LDAP**"; the second half covers what people meet on the sign-in form.

## Test Shows a Certificate Name Mismatch

The error contains one of these:

```text
x509: cannot validate certificate for 192.0.2.20 because it doesn't contain any IP SANs
```

```text
x509: certificate is valid for ldap.example.com, not directory.example.com
```

The host in **Server URL** differs from the name on the server's certificate. With StartTLS the same message has `StartTLS:` before it.

Enter the name on the certificate in **Certificate name (optional)** (for example `ldap.example.com`) and click "**Test**" again.

## Test Shows an Unknown CA

The error contains:

```text
x509: certificate signed by unknown authority
```

What is in **CA certificate (PEM)** is not the CA that issued the server's certificate.

1. Click "**Get from server**" at the top right of **CA certificate (PEM)**.
2. Compare **SHA-256** and **CA SHA-256** in the panel with the fingerprints the directory's administrator gave you.
3. Click "**Trust**".
4. Type the bind account's password in **Bind password** again.
5. Click "**Test**", and "**Save**" once it succeeds.

## Test Shows the Certificate Has Changed

The error contains:

```text
the server's certificate is not the one in the settings, nor issued by it: the certificate has changed, or this is another server.
```

The message goes on with the certificate the server presented, its issuer and its SHA-256 fingerprint. The server presents a certificate that is not the one trusted in the settings, nor issued by it. Until it is trusted again, every sign-in through this directory fails.

Confirm with the directory's administrator that the fingerprint in the message is that of the server's present certificate, then:

1. Click "**Get from server**" at the top right of **CA certificate (PEM)**.
2. Compare **SHA-256** and **CA SHA-256** in the panel with the fingerprints the directory's administrator gave you.
3. Click "**Trust**".
4. Type the bind account's password in **Bind password** again.
5. Click "**Test**", and "**Save**" once it succeeds.

## Test Shows the Server Cannot Be Reached

The error starts with `LDAP could not be reached:` followed by why the connection failed, for example:

```text
LDAP could not be reached: dial tcp 192.0.2.20:636: connect: connection refused
```

Check in this order:

1. The host and port in **Server URL** are right and go with **Encryption**: 636 for LDAPS, 389 for StartTLS. Changing **Encryption** does not change the port in the URL.
2. The K8s Sentinel pod reaches the server on that port. The nodes' firewall, the cluster's network policies and any firewall in front of the server must all allow it.
3. The server has a certificate, and the chosen encryption is enabled on it.

When the server accepts the connection and then does not answer, "**Test**" shows a timeout after 10 seconds.

## Test Shows the Bind Account Was Refused

The error contains `the bind account was refused:` followed by the server's answer, for example:

```text
LDAP could not be reached: the bind account was refused: LDAP Result Code 49 "Invalid Credentials":
```

Enter the bind account's full DN in **Bind account** (for example `cn=sentinel,ou=services,dc=example,dc=com`) and its password in **Bind password**, and click "**Test**" again.

While the bind account is refused, every LDAP account's sign-in shows `LDAP could not be reached, so this account could not be checked. Local accounts still work.`.

## Test or Save Asks for the Bind Password Again

The error:

```text
the bind password must be typed again for another server, CA certificate or certificate name
```

**Bind password** is empty, and the host, port or kind of encryption in **Server URL**, **CA certificate (PEM)** or **Certificate name (optional)** differs from the saved settings. The saved password is sent only to the server it was saved for.

Type the bind account's password in **Bind password** and click "**Test**" or "**Save**" again.

## A Group Name Is Refused on Save or Test

A row under **Group access** that holds a name is not exactly one group in the directory.

No group has the name:

```text
the settings do not fit the directory: the mapping "platform-viewers": there is no group of that name under ou=groups,dc=example,dc=com
```

Check in this order:

1. The name is the `cn` the group's DN starts with.
2. The group is under **Group base DN**. An empty **Group base DN** is the **Base DN**.
3. **Groups** goes with the group's object class, see [How Groups Are Read](./ldap-reference.md#how-groups-are-read).

More than one group has the name:

```text
the settings do not fit the directory: the mapping "platform-viewers": there are 2 groups of that name under dc=example,dc=com (cn=platform-viewers,ou=groups,dc=example,dc=com; cn=platform-viewers,ou=projects,dc=example,dc=com); give the DN of the one that is meant
```

The brackets hold the DN of every group of that name. Set **Group base DN** to the branch of the group that is meant (`ou=groups,dc=example,dc=com` in the example) and click "**Save**" again. When the groups of that name are under one branch, enter the DN of the group that is meant in the row.

## A DN Is Refused on Save or Test

The error:

```text
the mapping "cn=platform-viewers,ou=projects,dc=example,dc=com" reads as a DN that is not under ou=groups,dc=example,dc=com, so no group could match it
```

A row under **Group access** is a DN that is not under **Group base DN**, so no group could match it.

Check the DN in the row for typos. When the group really is in another branch, change **Group base DN** to a DN above both.

## The Group Base DN Is Not Found on Save or Test

The error:

```text
the settings do not fit the directory: the group base DN ou=teams,dc=example,dc=com was not found in the directory
```

The directory has no entry at **Group base DN**. Change **Group base DN** to the DN of the branch the groups are in and click "**Save**" again.

## Test Does Not Find an Account or a Group

**Test** shows `No account named "<name>" was found under the base DN.`, or **Groups** does not list a group you expect.

When the account is not found, check in this order:

1. The account is under **Base DN**.
2. **User name attribute** is the attribute the account's name is in, and the name typed is that attribute's value.
3. The account's entry matches **User filter**.
4. Only one entry under the base DN has the name. With two, no account is found.

When an expected group is not listed, check in this order:

1. The group is under **Group base DN**.
2. **Groups** goes with the group's object class, see [How Groups Are Read](./ldap-reference.md#how-groups-are-read).
3. The bind account can read the group.
4. With **Groups** set to `memberOf on the account`: the server writes `memberOf` on the account, and the bind account can read that attribute.

## Test Shows the Account Is in Too Many Groups

The error contains:

```text
the account is in more groups than can be read
```

The account is in more than 1000 groups, or in more than the server will list in one answer. The account cannot sign in. OpenLDAP's size limit is 500 unless the directory's administrator raises it for the bind account.

## Someone Sees Invalid username or password

The LDAP server refused the sign-in, or K8s Sentinel could not make one account of the name. The sign-in form does not tell these apart.

Read the reason from K8s Sentinel's log:

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: LDAP'
```

Look the text up in [Account States and Sign-In Results](./ldap-reference.md#account-states-and-sign-in-results). Passwords are changed in the LDAP directory.

When the log has no line for the sign-in and Active Directory sign-in is switched on too, look at the sign-in's entry under "**Settings → Audit Log**". With the reason `the name is an account in more than one directory`, see [Giving Access to a Name That Is in Both Directories](./ldap-access.md#giving-access-to-a-name-that-is-in-both-directories).

## Someone Sees That the Account Has No Access

The sign-in form shows:

```text
This LDAP account has not been given access to K8s Sentinel. Ask an administrator for it.
```

The name and password are right, but the account has no role of its own on the Users page and is in none of the groups under **Group access**.

Give the account or one of its groups access as described in [Giving LDAP Accounts and Groups Access](./ldap-access.md). To see which groups an account is in, enter its name in **Username (optional)** of "**Test**".

## Someone Sees That LDAP Cannot Be Reached

The sign-in form shows:

```text
LDAP could not be reached, so this account could not be checked. Local accounts still work.
```

K8s Sentinel cannot reach the LDAP server, or the bind account is refused. With Active Directory sign-in switched on too, an Active Directory account that has not signed in before sees this message as well during that time, see [While One Directory Cannot Be Reached](./ldap-concepts.md#while-one-directory-cannot-be-reached).

Sign in with the local Admin account, click "**Test**" on the **LDAP** tab of "**Settings → Active Directory / LDAP**", and follow the matching section in the first half of this page.

## Someone Sees That LDAP Is Set Up Wrongly

The sign-in form shows:

```text
LDAP sign-in is set up wrongly: its group base DN was not found. Ask an administrator.
```

The branch at **Group base DN** was removed from the directory after the settings were saved. No LDAP account can sign in.

Sign in with the local Admin account, change **Group base DN** on the **LDAP** tab of "**Settings → Active Directory / LDAP**" to the DN of the branch the groups are in, and click "**Save**".

## Someone Sees That the Settings Were Just Changed

The sign-in form shows:

```text
The sign-in settings were changed just now. Sign in again.
```

An administrator saved the LDAP settings while this sign-in was under way. Sign in again.

## Someone Sees Too many attempts

The sign-in form shows:

```text
Too many attempts. Try again in a minute.
```

The sign-in attempts from one source address reached the limit within a minute. A wrong password and an account without access count; a sign-in that failed because a directory could not be reached does not. Many people signing in through one address (a shared proxy, for example) share the limit.

Wait a minute and sign in again. When K8s Sentinel is behind a proxy or Ingress that sets `X-Forwarded-For`, set `TRUST_PROXY_HEADERS` as described in the [Sign-In Reference](../login-reference.md#source-ip).
