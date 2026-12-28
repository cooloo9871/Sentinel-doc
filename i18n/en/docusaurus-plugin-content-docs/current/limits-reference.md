---
id: limits-reference
title: Request Limits and Status Codes Reference
---

# Request Limits and Status Codes Reference

K8s Sentinel limits the requests, sign-ins, lists, connections and event streams it serves. This page lists the limits, the HTTP status answered beyond each, and what happens when the data volume is full. A program that calls the K8s Sentinel API receives the status codes listed here.

## Status Codes

Every refusal carries its reason. A list or a sign-in refused because K8s Sentinel is busy also carries a `Retry-After` header, the number of seconds to wait before sending it again.

| Status | Meaning |
|---|---|
| `408` | The request's body was not sent within the time allowed |
| `413` | The request's body is over the size limit. K8s Sentinel refuses it by its declared length and does not read the body |
| `429` | The account has reached its limit of changes or requests under way, the account has reached its limit of list requests waiting, a sign-in from the same address is under way, no export place is free, or the amount written to the Audit Log has reached its [limit](./features/audit-log.md#limits-on-what-is-written) |
| `503` | Eight changes already wait for the same object, the change's turn did not come within 30 seconds, the total of event streams or requests has reached its limit, a list's turn did not come within 20 seconds, the sign-ins waiting to be checked have reached their limit, or Active Directory or the LDAP directory could not be asked at a sign-in |
| `507` | The data volume is full or read-only, see [The Data Volume Is Full](#the-data-volume-is-full) |

## Limits

| Limit | Answer beyond it |
|---|---|
| A request body: 256 KiB, or 2 MiB for a request that carries a manifest (policies, bindings, Templates) | `413`, the body is not read |
| Time to send a body: 30 seconds, or 2 minutes for a request that carries a manifest | `408` |
| Changes under way for one account: 4, waiting ones included | `429` |
| Changes waiting for the same object: 8 | `503` at once |
| Requests under way for one account: 64, its event streams included | `429` |
| Event streams open, all accounts together: 768 | `503`, and that page is not kept up to date as things happen |
| Requests under way of accounts that do not administer the whole cluster (administering the whole cluster means Manage on System and no namespace limit), all together: 896 | `503` after one second |
| Exports: 1 for each account, 4 for all accounts together | `429`. "**Export CSV**" shows the reason and saves no file |
| Connections: 1024 | No status. A new connection takes the place of an idle one, then of one that was just used. A request of a signed-in account is never closed for this |
| Data sent on one connection that the other side has not read: 32 KiB | No status. The rest is sent as the other side reads |
| Time for the other side to take one write: 30 seconds | No status. The connection is closed. A slow reader that keeps reading is not affected |

- A change waits up to 30 seconds behind the previous change to the same object and is then refused with `503`
- A refusal for number is immediate; the request can be sent again after a short wait
- The K8s Sentinel web interface sends one change at a time
- An open page uses two event streams. Behind an ingress that turns a browser's HTTP/2 into one HTTP/1.1 connection for each request, 64 requests under way is about 32 open pages for one account
- Quarantining a pod and releasing one are never refused for the number that wait

## Sign-in

Checking one password takes about 60 ms of a processor, so the number of passwords checked at once is limited.

| Limit | Answer beyond it |
|---|---|
| Sign-ins under way from one source address: 1 | `429` with the reason `a sign-in from this address is under way, try again shortly`. The sign-in page shows `A sign-in from this address is under way. Try again in a moment.` |
| Passwords checked at once, all addresses together: 3, in the three lines of the table below, each checking one at a time | The sign-in waits in its line |
| A line is full | `503` at once, with `Retry-After` `2` and the reason `Sentinel is busy with sign-ins, try again shortly`. The sign-in page shows `K8s Sentinel is busy with sign-ins. Try again in a moment.` |
| Sign-in attempts from one source address in a minute: 5 | `429`, see [Sign-in Protection](./login-reference.md#sign-in-security) |
| Making one connection to the Active Directory or LDAP server: 10 seconds | `503`; the sign-in page says the directory could not be reached |
| Everything asked of Active Directory and the LDAP directory for one sign-in: 20 seconds in all | `503`; the sign-in page says the directory could not be reached |

| Line | Addresses that use it | Most that wait |
|---|---|---|
| Administrators' addresses | Addresses from which an account with Manage on System over the whole cluster has signed in since K8s Sentinel started | 16 |
| Known addresses | Addresses from which any other account has signed in | 16 |
| Other addresses | Addresses from which no account has signed in | 128 |

- A sign-in refused with `503` because the line is full, or with the `429` of the first row, had no password checked, is not written to the Audit Log, and does not count among the address's 5 attempts a minute
- A sign-in refused with `503` because a directory could not be reached, is set up wrongly, or had its settings just changed, does not count among the address's 5 attempts a minute, and is written to the Audit Log
- The addresses an account has signed in from are kept in memory, the last 8 of each account, for 4096 accounts at most. After a restart of K8s Sentinel every address is one that has not signed in, until it has signed in once
- Beyond 4096 accounts, room is made by the account that signed in longest ago among those that do not manage the system

## Lists

The lists that grow with the cluster, and the reading of a single policy, go through one gate.

| Item | Content |
|---|---|
| Requests that go through the gate | The lists of every kind of policy, workloads, the Network Topology, events, vulnerability reports, a registry's images and findings, and a single policy |
| List requests under way for one account | 1. The others wait |
| List requests waiting for one account: 16 | Beyond it, `429` with the reason `Sentinel is busy: this account has too many requests for lists waiting. Try again shortly.` |
| Lists built at once | There are 4 places for building. A list takes 1, takes 2 when its last answer was over 256 KiB, and takes all 4, so that it is built alone, when its last answer was over 1 MiB or it has not been answered since K8s Sentinel started |
| Answers being sent, all together: 32 MiB, 24 MiB of it for accounts that do not administer the whole cluster | The answer waits. An answer larger than what is left is sent when no other is being sent |
| Time waited: 20 seconds | Beyond it, `503` with `Retry-After` `5` |

The reasons of a `503`:

| Reason | Meaning |
|---|---|
| `Sentinel is busy with this account's other lists. Try again shortly.` | The account's earlier list request was not done within 20 seconds |
| `Sentinel is busy building lists. Try again shortly.` | The list's turn to be built did not come within 20 seconds |
| `Sentinel is busy sending lists. Try again shortly.` | The answers being sent did not leave enough room within 20 seconds |

- An account with Manage on System over the whole cluster goes ahead of the other accounts and is never refused for waiting. It does not build beside a large list that is being built
- When the K8s Sentinel web interface receives a `429` or `503` with `Retry-After`, it reads again by itself, twice, waiting the seconds of `Retry-After` each time, 5 at most. Only then does the page show the reason the server gave
- An account's lists are answered one after another, so the pages of that account load one list at a time

## Event Streams End with the Session

When an account is deleted, signs out, has its password set, or has its role or its namespaces changed, its open live streams (Security Events, Admission Events, process events and connections) end at once and their connections close. A page that is still signed in opens them again.

A change to what a role may do ends the streams of every account that has that role as well, whatever the change. The page opens its streams again after about 3 seconds, with what the role allows now.

## The Data Volume Is Full

With less than 64 MiB free on the data volume, or a read-only volume:

| Request | Behaviour |
|---|---|
| A change | Refused with `507`, and the console shows why |
| Signing in and out | As usual |
| Every read, the Audit Log page included | As usual |
| The four Event Retention settings (Security Events, Admission Events, Network Topology, Audit Log) | Allowed |
| Deleting a registry | Allowed |
| Clearing Behavior Discovery results | Allowed |
| Quarantining a pod and releasing one | Allowed |

Once space is freed K8s Sentinel resumes by itself, without a restart. For the steps that free space, see [Troubleshooting](./troubleshooting.md#changes-are-refused-http-507).

## Known Limits

- The 768 event stream places can all be taken: twelve accounts with 64 streams each. Other accounts then get `503` for a new stream and their pages are not kept up to date, until those streams close or an administrator removes those accounts
- When a client that is not signed in keeps opening thousands of connections a second with requests that never finish sending, about one request in ten of everybody's is reset and has to be sent again. K8s Sentinel does not restart
- With more connections of signed-in accounts than there are places (32 accounts, 2048 connections that are opened again as soon as they are closed), answers to others take up to 2 seconds and one request in some tens is reset
- Anything that asks the cluster (quarantine, a policy change) waits behind other such requests at the API client's rate, about one change a second for all accounts together
- A program that sends more than four changes at once as one account gets `429` for the rest and has to retry
- A manifest near 2 MiB takes seconds longer to send over a slow link
- A refused request with a long body is not read, and its connection is closed after the answer. A client that is still sending may see a reset instead of the status
- During a flood of sign-ins, an address that has never signed in may be refused while known addresses sign in as usual. When the flood comes over fewer than 128 connections, a sign-in from a new address waits its turn, ten seconds at most. Over more it is answered `503`, and whether trying again gets in depends on timing. Nothing tells such a sign-in from the flood before its password is checked
- An administrator can wait tens of seconds for a very large list. Measured upstream with 6.9 MB of network policies under a flood of requests for that list: 26 to 33 seconds
- A list so large that building it once takes most of the Pod's memory is not bounded by the gate, and the Pod can still be OOM-killed. Seen upstream with 126,000 policy rules in one namespace and a memory limit of 256 MiB. This takes a larger memory limit
- An account's lists are answered one after another, and the others wait behind a list of several megabytes
- The send buffer is 32 KiB and a large answer goes out a part at a time. The console's script (340 KB) takes more round trips to load over a slow link
- When a local account's password is changed, another session of that account opened in the same second stays signed in

The limits of forwarding the Audit Log to syslog are in the [Audit Log Syslog Forwarding Reference](./features/audit-log-syslog-reference.md#known-limits). The limits of LDAP sign-in, and of both directories switched on, are in [About LDAP Sign-In](./features/ldap-concepts.md#limits).

Not verified upstream:

- The hourly removal by the Audit Log's retention period on a cluster. The tests cover it with a set clock, and the removal that runs at start was exercised
- A flood of sign-ins from real distinct addresses behind a proxy. Upstream made it with `X-Forwarded-For`
- The effect of the send buffer over a slow link
- More than one replica of K8s Sentinel. Whether a directory's settings were saved while a sign-in was under way is told from a count kept in memory
- Firefox and Safari. Upstream drove the pages with Chromium only
