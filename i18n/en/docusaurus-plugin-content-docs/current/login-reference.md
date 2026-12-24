---
id: login-reference
title: Sign-In Reference
---

# Sign-In Reference

The fields of the sign-in form, the default account, the failure messages and the sign-in security mechanisms. The steps are in [Sign In to K8s Sentinel](./login.md).

## The Sign-In Form

| Field | Content |
|---|---|
| **Username** | The name of a local account, or the logon name of an Active Directory account (for its forms see [Sign-In Name Forms](./features/active-directory-reference.md#sign-in-name-forms)) |
| **Password** | The account's password |
| **Sign in** | Submits the form |

Local accounts and Active Directory accounts use the same form. The name is checked as a local account first; only if it is not a local account, and Active Directory sign-in is on, is it checked against Active Directory. A name that is a local account's is not checked against Active Directory.

## Default Account

| Field | Default |
|------|--------|
| **Username** | `admin` |
| **Password** | `admin` |

## Forced Password Change on First Sign-In

After signing in with the default `admin` / `admin`, a new password has to be set before the console opens.

| Field | Description |
|---|---|
| **New password** | The new password, at least 8 characters |
| **Confirm new password** | The new password again |
| **Set password and continue** | Saves the new password and opens the console |

- This screen does not ask for the current password. Once the flag clears, changing your own password requires the current one
- It is enforced server-side: while the flag is set, the backend allows only two APIs, reading your own account info and changing your own password
- The flag clears once the password is changed

## Sign-In Failure Messages

| Message | HTTP status | Cause |
|---|---|---|
| `Invalid username or password` | 401 | The username or the password is wrong. An Active Directory account refused by Active Directory sees this message too, whether it is disabled, locked out, has an expired password or is in another such state, see [Account States and Sign-In Results](./features/active-directory-reference.md#account-states-and-sign-in-results) |
| `This Active Directory account has not been given access to K8s Sentinel. Ask an administrator for it.` | 403 | The Active Directory name and password are right, but the account has no role of its own in K8s Sentinel and is in no group that was given access |
| `Active Directory could not be reached, so this account could not be checked. Local accounts still work.` | 503 | K8s Sentinel cannot reach the domain controller, or the bind account was refused. Local accounts can still sign in |
| `Too many attempts. Try again in a minute.` | 429 | The sign-in attempts from one source address went over the rate limit |
| `A sign-in from this address is under way. Try again in a moment.` | 429 | A sign-in from the same source address is under way. The username and password were not checked |
| `K8s Sentinel is busy with sign-ins. Try again in a moment.` | 503 | The sign-ins waiting to be checked have reached their limit. The username and password were not checked |
| `Could not reach K8s Sentinel. Check the connection and try again.` | None | The browser cannot reach K8s Sentinel |
| `Sign-in failed: the server answered HTTP <status>. The username and password were not checked.` | Other | The request failed before reaching K8s Sentinel or while it was handled; the username and password were not checked |

## Sign-In Security

| Mechanism | Description |
|---|---|
| **Sign-in rate limit** | One source IP gets at most 5 sign-in attempts within a minute; further attempts are refused until that minute is over. A successful sign-in clears the count. It is counted per source IP, not per account. All three failures of an Active Directory account (401, 403, 503) count |
| **Sign-ins checked at once** | One source IP has one sign-in under way at a time, and three passwords are checked at once for all sources together. Beyond that a sign-in is refused with `429` or `503`, is not checked, and does not count among the 5 above, see [Sign-in](./limits-reference.md#sign-in) |
| **Sign-in auditing** | Every sign-in attempt, successful or failed, is recorded in the [Audit Log](./features/audit-log.md) with the targeted account and the source IP. Rate-limited attempts and attempts that were not checked are not recorded. The password is never recorded |
| **JWT authentication** | On success a token is stored in an `HttpOnly` cookie, which code in the page cannot read, and the browser sends it with every API request. When it expires (Session Timeout defaults to 3600 seconds) the account is signed out. With the [`JWT_SECRET` environment variable](./installation/persistent-storage.md#the-jwt_secret-environment-variable) pinning the signing key, a Pod restart does not sign everyone out |

## Source IP

The source IP for rate limiting and audit records is taken from the connection itself (`RemoteAddr`) by default.

When K8s Sentinel runs behind a proxy or Ingress that sets `X-Forwarded-For`, set the environment variable `TRUST_PROXY_HEADERS=true` on the Sentinel container so that the source IP is the real client's.

## Opening Through Rancher

K8s Sentinel can be opened through Rancher, which passes it on through the Kubernetes API server's service proxy. The Service stays the ClusterIP (port 80) it was installed as, and no setting is needed. The steps are in [Opening K8s Sentinel Through Rancher](./login.md#opening-k8s-sentinel-through-rancher).

Under "**Service Discovery > Services**" in Rancher, the link in the **Target** column of the `sentinel` row opens this address:

```text
https://<rancher>/k8s/clusters/<cluster-id>/api/v1/namespaces/sentinel-system/services/http:sentinel:80/proxy/
```

| Item | Description |
|---|---|
| `<rancher>` | Rancher's address |
| `<cluster-id>` | The cluster's id in Rancher: the part in the address of the cluster's pages, `/dashboard/c/<cluster-id>/...` |
| Text of the link in the **Target** column | The Service's cluster IP and port |
| Namespace filter | The namespace filter at the top of the page must include `sentinel-system` for the `sentinel` row to be listed |
| When the Service was changed to a NodePort | The link in the **Target** column is the node port and goes to the node itself, not through Rancher. The address above still works |

This is what Rancher 2.13 shows.

- Opened this way, you sign in to Rancher first and to K8s Sentinel second
- Local accounts and Active Directory accounts both sign in this way, with no extra setting
- Two K8s Sentinels opened through the same Rancher address share one sign-in cookie: signing in to one signs you out of the other
- Any other reverse proxy has to serve K8s Sentinel at the root of a host name of its own
