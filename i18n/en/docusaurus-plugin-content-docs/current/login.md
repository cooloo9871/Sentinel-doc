---
id: login
title: Sign In to K8s Sentinel
sidebar_position: 5
---

# Sign In to K8s Sentinel

After installation, open the K8s Sentinel console in a browser using the access URL to reach the login screen.

## Login Screen

![K8s Sentinel login screen](/img/access/login.png)

## Default Credentials

Use the default account for the first login:

| Field | Default |
|------|--------|
| **Username** | `admin` |
| **Password** | `admin` |

Enter them and click **Sign in**.

When sign-in fails, the message says why:

| Message | Cause |
|---|---|
| `Invalid username or password` | The username or the password is wrong |
| `Too many attempts. Try again in a minute.` | The rate limit on failed sign-ins was reached |
| `Could not reach K8s Sentinel. Check the connection and try again.` | The browser cannot reach K8s Sentinel |
| `Sign-in failed: the server answered HTTP <status>. The username and password were not checked.` | The request failed before reaching K8s Sentinel or while it was handled; the username and password were not checked |

## First Login Requires a New Password

On the first sign-in with the default `admin` / `admin`, the console **forces you to set a new password** before it opens:

![Forced password change on first login](/img/access/first-login.png)

| Field | Description |
|---|---|
| **New password** | The new password, **at least 8 characters** |
| **Confirm new password** | Repeat the new password |

Click "**Set password and continue**" to enter the console.

This screen **does not ask for the current password**: it only appears seconds after signing in with the public bootstrap password, so asking again would prove nothing. The skip applies **only while the forced-change flag is set**; once it clears, changing your own password requires the current one (protecting against a hijacked session).

This gate is **enforced server-side**: while the flag is set, the backend only allows reading your own account info and changing your own password; there is no way around it. The flag clears once the password changes.

:::warning
Without [Persistent Storage (PV / PVC)](./installation/persistent-storage.md) configured, account data lives in an `emptyDir` and **reverts to the default `admin` / `admin`** when the Pod restarts, so the first-login flow runs again.
:::

## Login Security

| Mechanism | Description |
|---|---|
| **Login rate limit** | Failed logins are throttled per source IP (5 per minute, then a brief block). Keyed on the source rather than the username, so an attacker cannot lock a real user out by deliberately failing their login |
| **Login auditing** | Every sign-in attempt (success, wrong credentials, rate-limited) is recorded in the [Audit Log](./features/audit-log.md) with the targeted account and the source IP; the password is never recorded |
| **JWT authentication** | On success a token is stored in an `HttpOnly` cookie, which code in the page cannot read, and the browser sends it with every API request. When it expires (Session Timeout defaults to 3600 seconds) you are logged out automatically. The [`JWT_SECRET` environment variable](./installation/persistent-storage.md#the-jwt_secret-environment-variable) can pin the signing key so a Pod restart does not log everyone out |

:::note[Opened through Rancher or the Kubernetes API server]
K8s Sentinel can be opened from Rancher (**Service Discovery > Services**, the port's link) or through the Kubernetes API server's service proxy, with the Service left a ClusterIP. No setting is needed. Opened this way, you sign in to Rancher first and to K8s Sentinel second.

Two K8s Sentinels opened through the same Rancher address share one sign-in cookie: signing in to one signs you out of the other.

Any other reverse proxy has to serve K8s Sentinel at the root of a host name of its own.
:::

:::note[Behind a proxy or Ingress?]
The source IP for rate limiting and audit records is taken from the connection itself (`RemoteAddr`) by default. If K8s Sentinel runs behind a proxy or Ingress that sets `X-Forwarded-For`, set the environment variable **`TRUST_PROXY_HEADERS=true`** on the Sentinel container so the real client IP is used.
:::
