---
id: limits-reference
title: Request Limits and Status Codes Reference
---

# Request Limits and Status Codes Reference

K8s Sentinel limits the requests, connections and event streams it serves. This page lists the limits, the HTTP status answered beyond each, and what happens when the data volume is full. A program that calls the K8s Sentinel API receives the status codes listed here.

## Status Codes

Every refusal carries its reason in the `error` field of the answer.

| Status | Meaning |
|---|---|
| `408` | The request's body was not sent within the time allowed |
| `413` | The request's body is over the size limit. K8s Sentinel refuses it by its declared length and does not read the body |
| `429` | The account has reached its limit of changes or requests under way, no export place is free, or the amount written to the Audit Log has reached its [limit](./features/audit-log.md#limits-on-what-is-written) |
| `503` | Eight changes already wait for the same object, the change's turn did not come within 30 seconds, or the total of event streams or requests has reached its limit |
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

- A change waits up to 30 seconds behind the previous change to the same object and is then refused with `503`
- A refusal for number is immediate; the request can be sent again after a short wait
- The K8s Sentinel web interface sends one change at a time
- An open page uses two event streams. Behind an ingress that turns a browser's HTTP/2 into one HTTP/1.1 connection for each request, 64 requests under way is about 32 open pages for one account
- Quarantining a pod and releasing one are never refused for the number that wait

## Event Streams End with the Session

When an account is deleted, signs out, has its password set, or has its role or its namespaces changed, its open live streams (Security Events, Admission Events, process events and connections) end at once and their connections close. A page that is still signed in opens them again.

A change to what a role may do does not end the streams of the accounts that have that role. A change of an account's role does.

## The Data Volume Is Full

With less than 64 MiB free on the data volume, or a read-only volume:

| Request | Behaviour |
|---|---|
| A change | Refused with `507`, and the console shows why |
| Signing in and out | As usual |
| Every read, the Audit Log page included | As usual |
| The three Event Retention settings (Security Events, Admission Events, Network Topology) | Allowed |
| Deleting a registry | Allowed |
| Clearing Behavior Discovery results | Allowed |
| Quarantining a pod and releasing one | Allowed |

Once space is freed K8s Sentinel resumes by itself, without a restart. For the steps that free space, see [Troubleshooting](./troubleshooting.md#changes-are-refused-http-507).

## Known Limits

- A response nobody reads is held in the Pod's memory. A few hundred connections that each ask for the console's script and do not read the answer can get the Pod OOM-killed. This needs no account
- The 768 event stream places can all be taken: twelve accounts with 64 streams each. Other accounts then get `503` for a new stream and their pages are not kept up to date, until those streams close or an administrator removes those accounts
- When a client that is not signed in keeps opening thousands of connections a second with requests that never finish sending, about one request in ten of everybody's is reset and has to be sent again. K8s Sentinel does not restart
- With more connections of signed-in accounts than there are places (32 accounts, 2048 connections that are opened again as soon as they are closed), answers to others take up to 2 seconds and one request in some tens is reset
- Anything that asks the cluster (quarantine, a policy change) waits behind other such requests at the API client's rate, about one change a second for all accounts together
- A program that sends more than four changes at once as one account gets `429` for the rest and has to retry
- A manifest near 2 MiB takes seconds longer to send over a slow link
- A refused request with a long body is not read, and its connection is closed after the answer. A client that is still sending may see a reset instead of the status
