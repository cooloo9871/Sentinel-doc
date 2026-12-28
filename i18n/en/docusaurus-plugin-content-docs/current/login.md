---
id: login
title: Sign In to K8s Sentinel
sidebar_position: 5
---

# Sign In to K8s Sentinel

This page shows how to sign in to K8s Sentinel: the first sign-in with the default account after installing, and signing in afterwards with a local account, an Active Directory account or an LDAP account.

The sign-in failure messages, the sign-in security mechanisms and the address used when opening through Rancher are in the [Sign-In Reference](./login-reference.md).

## First Sign-In With the Default Account

1. Open the K8s Sentinel address in a browser to reach the sign-in form.

   ![K8s Sentinel login screen](/img/access/login.png)

2. Enter `admin` in **Username** and `admin` in **Password**, and click "**Sign in**".
3. A new password has to be set before the console opens. Enter the new password (at least 8 characters) in **New password** and again in **Confirm new password**.

   ![Forced password change on first login](/img/access/first-login.png)

4. Click "**Set password and continue**" to enter the console.

:::warning
Without [Persistent Storage (PV / PVC)](./installation/persistent-storage.md) configured, account data lives in an `emptyDir` and **reverts to the default `admin` / `admin`** when the Pod restarts, so the first-login flow runs again.
:::

## Signing In With a Local Account

Enter the account's **Username** and **Password** on the sign-in form and click "**Sign in**".

Local accounts are created under "Settings → Users", see [Managing User Accounts](./features/users.md).

## Signing In With an Active Directory Account

Once an administrator has completed [Connecting to Active Directory](./features/active-directory.md) and [given access](./features/active-directory-access.md) to your account or a group you are in:

1. On the same sign-in form, enter your Active Directory logon name in **Username**, for example `alice`.
2. Enter your Active Directory password in **Password**.
3. Click "**Sign in**".

An Active Directory account's password is changed in Active Directory. Signed in with an Active Directory account, the top right of the page has no "**Change password**".

The forms the name can be typed in are listed under [Sign-In Name Forms](./features/active-directory-reference.md#sign-in-name-forms).

## Signing In With an LDAP Account

Once an administrator has completed [Connecting to an LDAP Directory](./features/ldap.md) and [given access](./features/ldap-access.md) to your account or a group you are in:

1. On the same sign-in form, enter your account name in the LDAP directory in **Username**, for example `erin`.
2. Enter that account's password in the LDAP directory in **Password**.
3. Click "**Sign in**".

An LDAP account's password is changed in the LDAP directory. Signed in with an LDAP account, the top right of the page has no "**Change password**".

## Opening K8s Sentinel Through Rancher

When the cluster K8s Sentinel runs in is managed by Rancher, K8s Sentinel can be opened from Rancher. The Service stays the ClusterIP it was installed as, and no setting is needed. These are the screens of Rancher 2.13.

1. Sign in to Rancher and open the cluster K8s Sentinel runs in.
2. In the namespace filter at the top of the page, choose `sentinel-system`.
3. Open "**Service Discovery > Services**".
4. In the `sentinel` row, click the link in the **Target** column, which shows the cluster IP and port (for example `10.43.0.15:80`).

The K8s Sentinel sign-in form opens in a new tab, at an address below Rancher's own. Then sign in with a local account, an Active Directory account or an LDAP account as described in the sections above.

The form of the address and how K8s Sentinel behaves when opened this way are in [Opening Through Rancher](./login-reference.md#opening-through-rancher).

## When Sign-In Fails

The sign-in form says why. What each message means is listed under [Sign-In Failure Messages](./login-reference.md#sign-in-failure-messages).

- If the local administrator's password is forgotten, see [Reset Admin Password](./troubleshooting.md#reset-admin-password)
- If an Active Directory account cannot sign in, see [Troubleshooting Active Directory Sign-In](./features/active-directory-troubleshooting.md)
- If an LDAP account cannot sign in, see [Troubleshooting LDAP Sign-In](./features/ldap-troubleshooting.md)
