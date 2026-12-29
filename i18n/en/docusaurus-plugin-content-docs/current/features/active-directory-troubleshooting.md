---
id: active-directory-troubleshooting
title: Troubleshooting Active Directory Sign-In
---

# Troubleshooting Active Directory Sign-In

This page lists, by symptom, what to do when connecting to Active Directory or signing in with an Active Directory account fails. The first half covers the errors "**Test**" shows on the **Active Directory** tab of "**Settings → Active Directory / LDAP**"; the second half covers what people meet on the sign-in form.

## Test Shows a Certificate Name Mismatch

The error contains one of these:

```text
x509: cannot validate certificate for 192.0.2.10 because it doesn't contain any IP SANs
```

```text
x509: certificate is valid for dc01.example.com, not dc.example.com
```

The host in **Server URL** differs from the name on the domain controller's certificate. The certificate carries the domain controller's DNS name, not its IP address.

Enter the name on the certificate in **Certificate name (optional)** (for example `dc01.example.com`) and click "**Test**" again.

## Test Shows an Unknown CA

The error contains:

```text
x509: certificate signed by unknown authority
```

**CA certificate (PEM)** does not hold the CA that issued the domain controller's certificate.

1. Click "**Get from server**" at the top right of **CA certificate (PEM)**.
2. Compare **SHA-256** and **CA SHA-256** in the panel with the fingerprints the Active Directory administrator gave you.
3. Click "**Trust**".
4. Type the bind account's password in **Bind password** again.
5. Click "**Test**", and "**Save**" once it succeeds.

## Test Shows the Certificate Has Changed

The error contains:

```text
the server's certificate is not the one in the settings, nor issued by it: the certificate has changed, or this is another server.
```

The message goes on with the certificate the domain controller presented, its issuer and its SHA-256 fingerprint. The domain controller presents a certificate that is not the one trusted in the settings, nor issued by it. Until it is trusted again, every sign-in through this directory fails.

Confirm with the Active Directory administrator that the fingerprint in the message is that of the domain controller's present certificate, then:

1. Click "**Get from server**" at the top right of **CA certificate (PEM)**.
2. Compare **SHA-256** and **CA SHA-256** in the panel with the fingerprints the Active Directory administrator gave you.
3. Click "**Trust**".
4. Type the bind account's password in **Bind password** again.
5. Click "**Test**", and "**Save**" once it succeeds.

## Test Shows the Server Cannot Be Reached

The error starts with `Active Directory could not be reached:` followed by why the connection failed, for example:

```text
Active Directory could not be reached: ... dial tcp 192.0.2.10:636: i/o timeout
```

Check, in this order:

1. The host and port in **Server URL** are right.
2. The K8s Sentinel pod reaches the domain controller on TCP 636. Node firewalls, network policies in the cluster and any firewall in front of the domain controller all have to let it through.
3. The domain controller has an LDAPS certificate. Without one it does not answer on 636. The domain needs a certificate authority (AD CS), or a server certificate installed on the domain controller by hand.

When the domain controller does not answer, making the connection times out after 10 seconds, and one "**Test**" takes 20 seconds at most.

## Test Shows the Bind Account Was Refused

The error contains `the bind account was refused:` followed by the reason, for example:

```text
Active Directory could not be reached: the bind account was refused: wrong password (...)
```

The reason is worded as in the table of [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results), for example `wrong password`, `the password has expired` or `the account is locked out`.

Correct the bind account's state in Active Directory, or enter the right account and password in **Bind account** and **Bind password**, and click "**Test**" again.

While the bind account is refused, every Active Directory sign-in shows `Active Directory could not be reached, so this account could not be checked. Local accounts still work.`.

## Test or Save Asks for the Bind Password Again

The error is:

```text
the bind password must be typed again for another server, CA certificate or certificate name
```

**Bind password** is empty, and the host or port in **Server URL**, **CA certificate (PEM)** or **Certificate name (optional)** differs from the saved settings. The saved password is sent only to the server it was saved for.

Type the bind account's password in **Bind password** and click "**Test**" or "**Save**" again.

## Test Shows a Referral

The error contains:

```text
LDAP Result Code 10 "Referral"
```

The **Base DN** does not belong to the domain of the server in **Server URL**. K8s Sentinel does not follow referrals.

Change **Base DN** to the DN of the domain this domain controller belongs to (`DC=example,DC=com` for the domain `example.com`, for example) and click "**Test**" again.

## Saving Says the Server URL Names One Server

The error is:

```text
the server URL names one server; several are not tried in turn
```

**Server URL** holds several addresses separated by commas. K8s Sentinel uses one server address.

Enter one address. With several domain controllers, enter a name that reaches whichever is up.

## A Group Is Refused on Save

The error is one of these:

```text
the mapping "CN=Platform-Admins,OU=Teams,DC=example,DC=org" reads as a DN that is not under DC=example,DC=com, so no group could match it
```

```text
the mapping "CN=Platform-Admins,OU" is neither a group's name nor a DN, so no group could match it
```

A row under **Group access** could match no group: it is a DN that is not under the **Base DN**, or a mistyped DN.

Change the row to the group's correct DN and click "**Save**" again.

## Test Does Not Find an Account or a Group

**Test** shows `No account named "<name>" was found under the base DN.`, or **Groups** does not list a group you expect.

K8s Sentinel searches for accounts and groups under the **Base DN** only. Check that the account and the group are located under the base DN in the directory, and if they are not, change **Base DN** to a DN above both.

## Someone Sees Invalid username or password

Active Directory refused the sign-in. The password may be wrong, or the account may be disabled, locked out, or have a password that has expired or must be changed. The sign-in form does not tell these apart.

Read the reason in K8s Sentinel's log:

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: Active Directory'
```

Look the text up in [Account States and Sign-In Results](./active-directory-reference.md#account-states-and-sign-in-results) and correct the account's state in Active Directory. Passwords are changed in Active Directory.

When the log has no line for the sign-in and LDAP sign-in is switched on too, look at the sign-in's entry under "**Settings → Audit Log**". With the reason `the name is an account in more than one directory`, see [Giving Access to a Name That Is in Both Directories](./ldap-access.md#giving-access-to-a-name-that-is-in-both-directories).

## Someone Sees That the Account Has No Access

The sign-in form shows:

```text
This Active Directory account has not been given access to K8s Sentinel. Ask an administrator for it.
```

![The sign-in form showing the message that this Active Directory account has not been given access](/img/features/active-directory/sign-in-no-access.png)

The name and password are right, but the account has no role of its own on the Users page and is in no group listed under **Group access**.

Give the account or one of its groups access as described in [Giving Active Directory Accounts and Groups Access](./active-directory-access.md). To see which groups an account is in, enter its name in **Username (optional)** of "**Test**".

## Someone Sees That Active Directory Cannot Be Reached

The sign-in form shows:

```text
Active Directory could not be reached, so this account could not be checked. Local accounts still work.
```

K8s Sentinel cannot reach the domain controller, or the bind account was refused. With LDAP sign-in switched on too, an LDAP account that has not signed in before sees this message as well during that time, see [While One Directory Cannot Be Reached](./ldap-concepts.md#while-one-directory-cannot-be-reached).

Sign in with a local Admin account, click "**Test**" on the **Active Directory** tab of "**Settings → Active Directory / LDAP**", and follow the matching section in the first half of this page.

## Someone Sees That the Settings Were Just Changed

The sign-in form shows:

```text
The sign-in settings were changed just now. Sign in again.
```

An administrator saved the Active Directory settings while this sign-in was under way. Sign in again.

## Someone Sees Too many attempts

The sign-in form shows:

```text
Too many attempts. Try again in a minute.
```

The sign-in attempts from one source address reached the limit within a minute. A wrong password and an account without access count; a sign-in that failed because Active Directory could not be reached does not. Many people signing in through one address (a shared proxy, for example) share the limit.

Wait a minute and sign in again. When K8s Sentinel is behind a proxy or Ingress that sets `X-Forwarded-For`, set `TRUST_PROXY_HEADERS` as described in the [Sign-In Reference](../login-reference.md#source-ip).
