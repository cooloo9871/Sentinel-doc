---
id: login-reference
title: Sign-In Reference
---

# Sign-In Reference

The fields of the sign-in form, the default account, the failure messages and the sign-in security mechanisms. The steps are in [Sign In to K8s Sentinel](./login.md).

## The Sign-In Form

| Field | Content |
|---|---|
| **Username** | The name of a local account, the logon name of an Active Directory account (for its forms see [Sign-In Name Forms](./features/active-directory-reference.md#sign-in-name-forms)), or the name of an LDAP account (see [Sign-In Name](./features/ldap-reference.md#sign-in-name)) |
| **Password** | The account's password |
| **Sign in** | Submits the form |

Local accounts, Active Directory accounts and LDAP accounts use the same form. The name is checked as a local account first; only if it is not a local account, and Active Directory sign-in or LDAP sign-in is on, is it checked against a directory. A name that is a local account's is not checked against any directory. Which directory a name is checked against when both are on is in [Sign-In With Both Directories Switched On](./features/ldap-reference.md#sign-in-with-both-directories-switched-on).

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
| `Invalid username or password` | 401 | The username or the password is wrong. A directory account refused by its directory sees this message too, whether it is disabled, locked out, has an expired password or is in another such state, see [Account States and Sign-In Results](./features/active-directory-reference.md#account-states-and-sign-in-results) for Active Directory and [Account States and Sign-In Results](./features/ldap-reference.md#account-states-and-sign-in-results) for LDAP. So does a name that is an account in Active Directory and in the LDAP directory and has not been given to one of them yet |
| `This Active Directory account has not been given access to K8s Sentinel. Ask an administrator for it.` | 403 | The Active Directory name and password are right, but the account has no role of its own in K8s Sentinel and is in no group that was given access |
| `This LDAP account has not been given access to K8s Sentinel. Ask an administrator for it.` | 403 | The LDAP name and password are right, but the account has no role of its own in K8s Sentinel and is in no group that was given access |
| `Active Directory could not be reached, so this account could not be checked. Local accounts still work.` | 503 | K8s Sentinel cannot reach the domain controller, or the bind account was refused. Local accounts can still sign in |
| `LDAP could not be reached, so this account could not be checked. Local accounts still work.` | 503 | K8s Sentinel cannot reach the LDAP server, or the bind account was refused. Local accounts can still sign in |
| `LDAP sign-in is set up wrongly: its group base DN was not found. Ask an administrator.` | 503 | The directory has no entry at the group base DN of the LDAP settings. No LDAP account can sign in |
| `The sign-in settings were changed just now. Sign in again.` | 503 | An administrator saved that directory's settings while the sign-in was under way. Sign in again |
| `Too many attempts. Try again in a minute.` | 429 | The sign-in attempts from one source address went over the rate limit |
| `A sign-in from this address is under way. Try again in a moment.` | 429 | A sign-in from the same source address is under way. The username and password were not checked |
| `K8s Sentinel is busy with sign-ins. Try again in a moment.` | 503 | The sign-ins waiting to be checked have reached their limit. The username and password were not checked |
| `Could not reach K8s Sentinel. Check the connection and try again.` | None | The browser cannot reach K8s Sentinel |
| `Sign-in failed: the server answered HTTP <status>. The username and password were not checked.` | Other | The request failed before reaching K8s Sentinel or while it was handled; the username and password were not checked |

## Sign-In Security

| Mechanism | Description |
|---|---|
| **Sign-in rate limit** | One source IP gets at most 5 sign-in attempts within a minute; further attempts are refused until that minute is over. A successful sign-in clears the count. It is counted per source IP, not per account. The `401` and the `403` of a directory account count; a sign-in that failed because a directory could not be reached, or because its settings were just changed (`503`), does not |
| **Sign-ins checked at once** | One source IP has one sign-in under way at a time, and three passwords are checked at once for all sources together. Beyond that a sign-in is refused with `429` or `503`, is not checked, and does not count among the 5 above, see [Sign-in](./limits-reference.md#sign-in) |
| **Sign-in auditing** | Every sign-in attempt, successful or failed, is recorded in the [Audit Log](./features/audit-log.md) with the targeted account and the source IP. Rate-limited attempts and attempts that were not checked are not recorded. The password is never recorded |
| **Time given to the directories** | Everything asked of Active Directory and the LDAP directory for one sign-in has 20 seconds, and a connection has 10 seconds to be made. When the browser goes away, what is under way ends with it |
| **A session is one account's** | A session from before its account was deleted, or from before its directory's settings were saved, is not good afterwards, also when an account of that name is made again or an account of that name comes from the other directory |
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
- Local accounts, Active Directory accounts and LDAP accounts all sign in this way, with no extra setting
- Two K8s Sentinels opened through the same Rancher address share one sign-in cookie: signing in to one signs you out of the other
- Any other reverse proxy has to serve K8s Sentinel at the root of a host name of its own
