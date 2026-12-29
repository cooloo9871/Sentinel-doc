---
id: active-directory-reference
title: Active Directory Settings Reference
---

# Active Directory Settings Reference

The fields, checks and test results of the **Active Directory** tab of "**Settings → Active Directory / LDAP**", and the name forms and account states that apply when an Active Directory account signs in.

Viewing the page takes View on System; changing, testing and saving take Manage on System. An account limited to namespaces does not see the page.

## The Page

The settings of Active Directory and of LDAP are on one page, "**Settings → Active Directory / LDAP**". The **Active Directory** and **LDAP** tabs at the top choose which directory's settings are shown.

| Item | Content |
|---|---|
| What the tabs do | Choose which directory's settings are shown, and nothing else. Each directory is switched on, tested and saved by itself, and both can be switched on |
| Switching tabs | What was typed on one tab and not saved stays while the other is shown |
| Address | `/settings/directories/ad` is Active Directory, `/settings/directories/ldap` is LDAP |
| An address without a directory | Opens the directory that is switched on, and Active Directory when both are or neither is |
| Addresses up to v0.98.0 | `/settings/directory` and `/settings/ldap` lead to the matching tab |

## Connection

| Field | Content |
|---|---|
| **Let Active Directory accounts sign in** | Active Directory accounts can sign in only once it is ticked and saved. Unticked, the other fields may be incomplete |
| **Server URL** | The domain controller's address, as `ldaps://host[:port]`, for example `ldaps://dc01.example.com:636`. Only `ldaps` is accepted, and one server |
| **Certificate name (optional)** | The name the server's certificate is checked against. Filled in when the host in the Server URL is an IP address or differs from the name on the certificate |
| **CA certificate (PEM)** | The certificate of the CA that issued the domain controller's certificate, as PEM. Filled in with "**Get from server**", see [Get from server](#get-from-server). The server's certificate is always checked; there is no option to switch the check off. Left empty, the check uses the system root certificates in the K8s Sentinel container |
| **Bind account** | The account K8s Sentinel reads the directory with, for example `svc-sentinel@example.com`. An ordinary domain account with no special rights. Clearing this field and saving while Active Directory sign-in is switched off also deletes the saved bind password; while it is switched on, an empty bind account is refused |
| **Bind password** | The bind account's password. It is not shown again once saved; the field then shows the placeholder `Saved. Leave empty to keep it.`, and while Bind account has a value, saving it empty keeps the saved password and typing another value replaces it. Once the saved password is deleted the field no longer shows that placeholder, and the password has to be typed again before Active Directory sign-in is switched on. The saved password is sent only to the server it was saved for, see [When the Bind Password Must Be Typed Again](#when-the-bind-password-must-be-typed-again) |
| **Base DN** | Where accounts and groups are searched for, for example `DC=example,DC=com`. The search covers the whole subtree below it |

Connection behavior:

| Item | Value |
|---|---|
| Protocol | LDAPS, TLS 1.2 or later |
| Time to make a connection | 10 seconds, the TLS handshake included |
| Timeout of each operation | 10 seconds |
| Time for one sign-in or one Test | 20 seconds, for everything asked of the domain controller |
| Number of servers | One. Another is not tried when it cannot be reached |
| Referrals | Not followed. A referral from the server is an error |

### Get from server

"**Get from server**", at the top right of **CA certificate (PEM)**, connects to **Server URL** and lists the certificate the domain controller presented in a panel below the field.

| Field of the panel | Content |
|---|---|
| **Names** | The names on the certificate |
| **Issuer** | The CA that issued the certificate |
| **Expires** | When the certificate expires |
| **SHA-256** | The SHA-256 fingerprint of the domain controller's certificate |
| **Certificate name** | The name every later connection checks the certificate against. When it is not the host of **Server URL**, it is marked `Server URL has <host>` |
| **Trusts** | The certificate that "**Trust**" would trust: `This certificate`, or the name of a CA certificate followed by `(CA)` |
| **CA SHA-256** | Only when a CA certificate is trusted: the SHA-256 fingerprint of that CA certificate |

| Button | Behaviour |
|---|---|
| **Trust** | Fills in **CA certificate (PEM)** and **Certificate name (optional)**. Nothing is saved before "**Save**" |
| **Cancel** | Closes the panel and changes no field |

| Item | Behaviour |
|---|---|
| What is sent during the fetch | A TLS handshake and nothing else. No bind account and no password |
| Permission | Manage on System |
| Audit Log | Each fetch is an entry, `Get the Active Directory server's certificate` |
| What is trusted | The CA furthest up the chain the domain controller sent, so the certificates that CA issues the domain controller later are taken too. When the domain controller sent no CA of its own, the domain controller's own certificate and no other |
| The domain controller's own certificate is itself a CA (a self-signed one, for example) | Shown as a CA and trusted as a CA: certificates it issues are taken too |
| A certificate issued by a public CA K8s Sentinel already trusts | No certificate needs to be trusted, and **CA certificate (PEM)** stays empty |
| The value of **Certificate name** | Empty when the certificate carries the host of **Server URL**. Otherwise a name the certificate has, chosen in this order: a DNS name with a domain, an IP address, a short name, and `localhost` last |
| The host of **Server URL** is a name and the panel says `Server URL has <host>` | The certificate is for another name than the one that was typed. Make sure it is the right server before trusting it |
| Connections after the trust | Every sign-in and every Test checks against this certificate, the name and the dates. The check cannot be switched off |
| The domain controller later presents another certificate that the trusted one did not issue | Sign-in through this directory stops, and "**Test**" says the certificate has changed, with the fingerprint of the new one, see [Test Shows the Certificate Has Changed](./active-directory-troubleshooting.md#test-shows-the-certificate-has-changed). With the domain controller's own certificate trusted, that is every time the domain controller gets a new one |
| The saved bind password | A new CA certificate or certificate name is another server: the password is typed again |

### Certificates That Cannot Be Trusted

The following certificates are shown in the panel with the reason and without "**Trust**", because no connection would be accepted afterwards:

| Certificate | Reason shown in the panel |
|---|---|
| Expired | `the certificate expired on <time>, so no connection to this server would be accepted; it needs a new certificate` |
| Not valid yet | `the certificate is not valid before <time>, so no connection to this server would be accepted` |
| No subject alternative name | Begins with `the certificate has no subject alternative name`. A common name in the subject is not taken for the server's name |
| Wildcard names only, while the host of **Server URL** is an IP address | `the certificate is for <names> and the server URL has <address>: put the server's DNS name in the server URL` |
| Not a certificate for a server | Begins with `Sentinel could not verify this certificate even with it trusted` |

When the domain controller presents no certificate at all, the message ends in `presented no certificate`. A domain controller without an LDAPS certificate takes the connection on TCP 636 and ends it.

### When the Bind Password Must Be Typed Again

With **Bind password** empty, "**Test**" and "**Save**" are refused with `the bind password must be typed again for another server, CA certificate or certificate name` when any of these differs from the saved settings:

| Item | What counts as different |
|---|---|
| **Server URL** | Another host or port. The case of the letters in the host does not count |
| **CA certificate (PEM)** | Other content |
| **Certificate name (optional)** | Other content |

## Group access

Each row gives an Active Directory group a role and a set of namespaces.

| Field | Content |
|---|---|
| **AD group (name or DN)** | The group's name or DN, required |
| **Role** | The role its members get: `admin`, `viewer` or a custom role. A new row has `viewer` |
| **Whole cluster** | The members reach the whole cluster. A new row has this chosen |
| **Selected namespaces** | The members reach the ticked namespaces only. Once chosen, the namespaces of the cluster are listed with a tick box each, as on the Users page. With none ticked the settings cannot be saved |
| A namespace the cluster no longer has | A namespace the group was given that the cluster no longer has stays listed and ticked until it is unticked |
| Up and down arrows | Move the row |
| Trash icon | Removes the row |

With no row, the page shows `No groups.`, and only accounts added on the Users page can sign in.

### What a Group Reaches, in the API

In `PUT /api/settings/directory` and `POST /api/settings/directory/test`, each group row says what it reaches with `namespaces` or with `wholeCluster`, one or the other. This is `mappings` in the body:

```json
{
  "mappings": [
    {"group": "CN=Platform-Admins,OU=Teams,DC=example,DC=com", "role": "admin", "wholeCluster": true},
    {"group": "CN=Platform-Viewers,OU=Teams,DC=example,DC=com", "role": "viewer", "namespaces": ["payments", "shop"]}
  ]
}
```

| Content | Result |
|---|---|
| `"wholeCluster": true`, no `namespaces` | The whole cluster |
| `namespaces` with values, no `wholeCluster` | Those namespaces |
| Neither `namespaces` nor `wholeCluster` | `400`, `the mapping "<group>" has no namespace: tick at least one, or give it the whole cluster` |
| Both | `400`, `the mapping "<group>" is for the whole cluster and for namespaces: it is one or the other` |

`GET /api/settings/directory` returns `wholeCluster`. Up to v0.98.0, an empty `namespaces` meant the whole cluster. The format of the files in the data directory is unchanged.

### How Groups Are Matched

The **AD group** field is compared with every group the account is in. Whether the field holds a DN or a name decides how:

| The field holds | Example | Groups it matches |
|---|---|---|
| A DN | `CN=Platform-Admins,OU=Teams,DC=example,DC=com` | The one group with that DN. It is compared with groups' DNs only, not with names |
| A name | `Platform-Admins` | Every group whose CN (the name Active Directory's own tools show) or `sAMAccountName` is that name, in whichever OU under the base DN it is |

- In a comparison the case of `A` to `Z` does not count, and between DNs spacing does not count either. Letters outside ASCII must be spelled as Active Directory spells them, and letters that look alike (`K` and the Kelvin sign, `s` and the long s) are different letters
- The groups an account is in include nested ones: an account in group A, where group A is in group B, is a member of group B too
- Only groups under the base DN are found
- A row no group could match is refused when the settings are saved: a DN that is not under the base DN, and content with both a `=` and a `,` in it that is not a DN

## Test

"**Test**" tries the form as it is now, saved or not. An empty Bind password uses the saved one.

| Result | Meaning |
|---|---|
| `Connected, and the bind account was accepted.` | The server was reached, its certificate passed the check and the bind account signed in |
| `No account named "<name>" was found under the base DN.` | The connection works, but the account entered in **Username** is not found under the base DN |
| `Account <name>` and the DN on the next line | The account found, and its DN in the directory |
| `is disabled in Active Directory and cannot sign in` | The account is disabled in Active Directory |
| `Groups: ...` | The groups the account is in (nested ones included), or `none` |
| `By its groups: role <role>, whole cluster.` or `... namespaces <list>.` | The role and scope Group access gives the account |
| `In no group listed above. It can sign in only if it is added on the Users page.` | The account is in no group listed under Group access |
| An error message in red | The settings did not pass the checks, or connecting, binding or searching failed. The message is the reason |

## Checks on Save and Test

| Message | Condition |
|---|---|
| `the server URL must look like ldaps://dc.example.com (only ldaps is accepted)` | The Server URL does not start with `ldaps://` or has no host |
| `the server URL names one server; several are not tried in turn` | The Server URL contains a comma |
| `the CA certificate is not a PEM certificate` | The CA certificate field does not hold a PEM certificate |
| `every mapping needs a group` | A row under Group access has an empty group |
| `the mapping "<DN>" reads as a DN that is not under <base DN>, so no group could match it` | A row under Group access is a DN that is not under the base DN |
| `the mapping "<content>" is neither a group's name nor a DN, so no group could match it` | A row under Group access has both a `=` and a `,` in it and is not a DN |
| `there is no role named "<role>"` | A row under Group access has a role that does not exist |
| `the server URL is required` | The Server URL is empty when switching on or testing |
| `the bind account and its password are required` | The bind account or its password is missing when switching on or testing |
| `the base DN is required` | The Base DN is empty when switching on or testing |
| `the bind password must be typed again for another server, CA certificate or certificate name` | Bind password is empty, and the server, the CA certificate or the certificate name differs from what is saved |

After a successful save, the sessions of all Active Directory accounts end, and no session from before the save is good after it. Accounts that got their access through a group are removed from the Users list and added again at their next sign-in. An account given a role by name keeps it. LDAP accounts are not affected.

## Sign-In Name Forms

An Active Directory account can be typed in three forms in **Username** on the sign-in form:

| Form | Example | What K8s Sentinel does |
|---|---|---|
| Logon name | `alice` | Searches by `sAMAccountName` |
| User principal name (UPN) | `alice@example.com` | Searches by `userPrincipalName` |
| Domain and logon name | `EXAMPLE\alice` | Takes the part after the backslash and searches by `sAMAccountName` |

Whichever form is used, the account's name in K8s Sentinel is its `sAMAccountName` in lower case, for example `alice`. That is the name the Users page and the Audit Log show.

In these cases no account is found:

| Case |
|---|
| Two accounts under the base DN answer to the same name |
| In lower case, the logon name is the name of another account in Active Directory |

Whether two accounts are the same is decided on what Active Directory returns, with only `A` to `Z` taken as their small letters. A logon name that differs from another only by a letter that looks the same (`K` and the Kelvin sign, `s` and the long s) is another name, and is not taken for the other account's.

With LDAP sign-in switched on too, which directory a name is checked against is in [Sign-In With Both Directories Switched On](./ldap-reference.md#sign-in-with-both-directories-switched-on).

## Account States and Sign-In Results

When Active Directory refuses a sign-in, the sign-in form shows `Invalid username or password` whatever the reason. The actual reason is written only to K8s Sentinel's log.

| State of the account | Shown on the sign-in form | Reason in the log |
|---|---|---|
| Wrong password | `Invalid username or password` | `wrong password` |
| No such account | `Invalid username or password` | `no such account` |
| Account disabled | `Invalid username or password` | `the account is disabled` |
| Account locked out | `Invalid username or password` | `the account is locked out` |
| Password expired | `Invalid username or password` | `the password has expired` |
| Password must be changed at next logon | `Invalid username or password` | `the password must be changed first` |
| Account expired | `Invalid username or password` | `the account has expired` |
| Outside the allowed logon hours | `Invalid username or password` | `not allowed to sign in at this time` |
| Logon workstations restricted | `Invalid username or password` | `not allowed to sign in from this machine` |
| In too many groups, so Active Directory refuses the sign-in | `Invalid username or password` | `the account is in too many groups for Active Directory to sign it in` |
| The name resolves to an account with the same name as a local account or an LDAP account | `Invalid username or password` | `"<name>" is an account from elsewhere (local)` or `(LDAP)` |

An account whose password has expired or must be changed cannot change it in K8s Sentinel. Passwords are changed in Active Directory.

The other messages of the sign-in form (no access given, Active Directory not reachable, too many attempts) are in the [Sign-In Reference](../login-reference.md#sign-in-failure-messages).

## Log Format

When an Active Directory sign-in fails, K8s Sentinel writes a log line that, after the time, starts with `auth: Active Directory`. To read them:

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: Active Directory'
```

| Case | Log line |
|---|---|
| Active Directory refused the name and password | `auth: Active Directory sign-in of "alice" refused: invalid credentials: <reason> (<Active Directory's answer>)` |
| The account has no access | `auth: Active Directory sign-in of "alice" refused: no role given by name and in no mapped group` |
| The server cannot be reached, or the bind account was refused | `auth: Active Directory sign-in of "alice" failed: Active Directory could not be reached: <reason>` |

`<reason>` is the text from the table in the previous section. The parentheses hold Active Directory's own answer; the code after `data` is Active Directory's sub-code, for example `data 775` for a locked-out account.

Example:

```text
auth: Active Directory sign-in of "alice" refused: invalid credentials: the account is locked out (LDAP Result Code 49 "Invalid Credentials": ... data 775, ...)
```

## Where It Is Stored

| File | Content |
|---|---|
| `/data/sentinel/directory.json` | All settings of this page, with the bind account's password. Readable by K8s Sentinel's user only |
| `/data/sentinel/users.json` | The Active Directory accounts that were given access or have signed in, with their roles and namespaces. No password of an Active Directory account |

Both files are in the data directory, see [Persistent Storage (PV / PVC)](../installation/persistent-storage.md).

## Audit Records

| Operation | Action in the Audit Log |
|---|---|
| Saving the settings of this page | `Set Active Directory settings`, with each changed field before and after, and without the bind password |
| Clicking "Test" | `Test Active Directory settings` |
| A sign-in attempt of an Active Directory account | `Sign in (Active Directory)` |

See the [Audit Log Reference](./audit-log.md).
