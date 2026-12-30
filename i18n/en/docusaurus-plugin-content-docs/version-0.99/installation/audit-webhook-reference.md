---
id: audit-webhook-reference
title: Audit Webhook Reference
---

# Audit Webhook Reference

The endpoint where K8s Sentinel takes the kube-apiserver audit log, its token, the limits on what it takes, the states on the Event Sources page, and the audit forwarder on OpenShift. For the setup steps, see [Wiring Up the API Server Audit Log](./audit-webhook.md). For what to do in each state, see [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md).

## Endpoint

| Item | Content |
|---|---|
| Path | `POST /api/admission-events/webhook/<token>` |
| Address | The ClusterIP of the K8s Sentinel Service. kube-apiserver resolves names with the node's DNS and cannot use `sentinel.sentinel-system.svc` |
| Authentication | The token in the last part of the URL. The endpoint is outside the sign-in session: the API server has no session |
| Body | An `EventList` of `audit.k8s.io/v1` |

## Token

| Item | Content |
|---|---|
| Where it is stored | The Secret `sentinel-audit-webhook` in `sentinel-system`, under the key `token` |
| Who creates it | `deploy/install.sh`, the installer Job and `install.sh` of the offline bundle, with a random value. An installation made with `kubectl apply -f deploy/sentinel.yaml` alone has no such Secret |
| How K8s Sentinel reads it | `deploy/sentinel.yaml` mounts the Secret at `/etc/sentinel/audit-webhook`. After the Secret is created or changed, K8s Sentinel reads the new value within a minute or two, without a restart |
| A K8s Sentinel without a token | Refuses every request. There is no setting that opens the endpoint |
| An existing Secret | The installers do not replace an existing Secret and do not print the token. The token is the same after the installer is run again or after an upgrade. An existing Secret with no value under the key `token` is kept as well; the installer says so in one line, and K8s Sentinel then has no token |
| Uninstall | The Secret is removed with the namespace. An install after it generates a new token |
| Environment variable `AUDIT_WEBHOOK_TOKEN` | How the token was set up to v0.98. It is still taken, beside the token in the Secret. `deploy/sentinel.yaml` no longer sets this variable, and applying it removes a variable written in the manifest from the Deployment. A variable set with `kubectl set env` stays |
| Log | The token is removed from the address before the address is logged. An address mistyped before the token, or a token placed in the query, is logged as `<token>` or not at all |

The token can also be sent as a bearer token. kube-apiserver does not send `user.token` of a kubeconfig to an `http://` server, which is why [Wiring Up the API Server Audit Log](./audit-webhook.md) puts the token in the URL.

## Responses

| Status | Condition | What is stored |
|---|---|---|
| `200` | The request carries the right token | The refused and the warned events of the request. A request that was not read in full is answered `200` too, see the next section |
| `400` | The connection of the request broke before the end of the body | Nothing |
| `401` | The token is wrong or missing, or K8s Sentinel has no token. Answered before the body is read | Nothing |
| `429` with `Retry-After` | The requests under way hold 32 MiB between them, and there is still no room after waiting 2 seconds | Nothing. The API server and the audit forwarder send it again |

## Limits on what is taken

kube-apiserver sends at most 400 events in one request (`--audit-webhook-batch-max-size`). K8s Sentinel reads one event of a request at a time, whatever the size of the request.

| Limit | When it is exceeded |
|---|---|
| One event: 4 MiB | The event is skipped and the other events are read as usual. The request counts as not read in full |
| A request that cannot be read to its end as audit events | The events before that point are stored. The request counts as not read in full |
| What the requests under way hold between them: 32 MiB | The request waits for room, up to 2 seconds, and is then answered `429` with nothing stored |
| Time for one request to arrive: 30 seconds | Treated as a broken connection, nothing is stored |
| Events in one request: up to 1000 | Stored when the body ends. Nothing is stored when the connection breaks before that, so a batch that is sent again is stored once. A request with more than 1000 events is stored while it is read, and when it is sent again after a break, the part that had arrived is stored twice |
| A policy's message: 5120 bytes, other texts: 1024 bytes | Cut, ending in `… [truncated]` |

- Requests not read in full are counted by request, once for each, shown in the counts row of the Admission Events page and written to the log. How many events were in the part not read is not known
- Requests refused with `429` are counted in the K8s Sentinel log only and not shown on the page: nothing is lost unless the sender gives up
- K8s Sentinel cannot tell a batch that is sent again from a new batch with the same content. When a batch that was answered `200` is sent again, its events are counted twice

## States of the audit log

The **Audit log** block under "**Cluster → Event Sources**" has an **API server** card on every cluster.

| State | Meaning | Event Sources card on the Dashboard |
|---|---|---|
| **Receiving** | Batches with the token are arriving. Every batch counts, whether or not there are refused requests among them | Counted as delivering |
| **Refused** | Requests arrive with a wrong token or without one, or K8s Sentinel has no token, and no batch is taken | Red, `Audit log refused`, with the red banner |
| **Stopped** | Batches were arriving and have been stopped for longer than this API server is usually quiet | Red, `Audit log stopped`, with the red banner |
| **Nothing Received** | No batch in the last 24 hours, or none ever | Grey, `No audit log`, not counted as delivering |

Fields of the card:

| Field | Content |
|---|---|
| **Last batch** | The time of the last batch that was taken |
| **Last refused** | The time of the last request that was refused, kept for a day |
| Last line | The reason when the state is Refused, for example `Every post is refused: the token is wrong or missing` |

### How Stopped is decided

| Item | Content |
|---|---|
| Quiet time allowed | Three times the usual gap between two batches of this API server, at least 5 minutes and at most 24 hours |
| The usual gap | The second longest gap of the last eight days: a gap counts once it has occurred twice |
| A cluster with the audit policy of [step 2](./audit-webhook.md#step-2-create-the-audit-policy-file) | Sends a batch every few seconds when idle, so it shows **Stopped** after 5 quiet minutes |
| Time K8s Sentinel was stopped | Not counted. After a start, the quiet time is counted from the start |
| The record of batches | Kept in the data directory. Whether it survives a Pod restart depends on [persistent storage](./persistent-storage.md) |

### How Refused is decided

| Item | Content |
|---|---|
| Begins | A request was refused, and no batch has arrived for as long as the usual gap between two batches of this API server (at least 30 seconds, at most 2 minutes) |
| Ends | With the first batch that is taken, or 5 minutes after the last refused request. After that the card shows the state it would have without those requests |
| Refused requests while batches arrive | The state stays **Receiving** and the card shows **Last refused** |

A cluster with audit forwarders (OpenShift) shows the **API server** card only when batches arrive at the webhook. Refused requests do not make the card appear and do not turn the Dashboard red.

## How the API server handles a refused batch

| Item | Content |
|---|---|
| Retries | Keeps the batch and sends it again four times, about 10, 15, 22 and 34 seconds apart (`--audit-webhook-initial-backoff` is 10 seconds, growing by half each time) |
| Giving up | Gives the batch up after about 80 seconds. Its events are counted in the metric `apiserver_audit_error_total{plugin="webhook"}` |
| The API server log | One line `Error in audit plugin 'webhook' affecting N audit events`, followed by every event of the batch, one `AUDIT:` line each, about 450 bytes at the `Metadata` level |
| Amount of log | About 2 GB a day at 50 audited requests a second. The log rotation of the kubelet therefore keeps only the last few minutes of the API server log |
| Effect on API requests | None. In the default `batch` mode, events wait in a queue of 10,000, apart from the requests that produced them. When the queue is full, later events are dropped |
| Memory | An API server that is refused holds the audit events of the last 80 seconds. Measured upstream on a kind cluster (Kubernetes 1.37, one API server) at 460 audited requests a second: 600 MiB with every batch refused, 380 MiB with the batches taken |
| Recovery | It recovers once the token is right. Nothing has to be cleared on either side. What was given up in the meantime is not sent again |

## The audit forwarder on OpenShift

kube-apiserver on OpenShift cannot be given an audit webhook. On OpenShift the installer applies `deploy/audit-forwarder.yaml`.

| Item | Description |
|---|---|
| **What is installed** | The DaemonSet `sentinel-audit-forwarder` in `sentinel-system`, running on the control-plane nodes. Each Pod follows `/var/log/kube-apiserver/audit.log` and `/var/log/openshift-apiserver/audit.log`; the latter covers OpenShift's own resources (for example `Route`) |
| **What leaves the node** | Only the requests an Admission Policy refused or warned about. The rest of the audit log is read on the node and dropped |
| **How it reaches K8s Sentinel** | Through the same port as the flow agent (9443), which takes only callers that hold a certificate issued by K8s Sentinel, see [Clusters Without Cilium](./without-cilium.md). No token is used: the forwarder works with or without the Secret |
| **What Event Sources shows** | One card for the forwarder of each node in the **Audit log** block. The **API server** card of the webhook appears only when batches with the token arrive at the webhook |
| **Permissions it needs** | Runs as root (only root can read the audit log), uses the unconfined type on nodes with SELinux, and runs under the `privileged` security context constraint, which the RoleBinding in `deploy/audit-forwarder.yaml` grants to its ServiceAccount only. It is not a privileged container: it has no capability, cannot escalate privileges, has a read-only root filesystem, and mounts the two log directories read-only |
| **When K8s Sentinel cannot be reached** | The forwarder keeps the newest 5000 events and sends them once the connection is back. Events given up beyond that are counted and shown on the card of that node on the [Event Sources](../features/namespace-view.md#audit-log-section) page |
| **When the forwarder restarts** | It continues from where it last read. K8s Sentinel keeps this position for each node, so requests refused while the forwarder was not running are still in the log and are sent |
| **What is not covered** | When the log is rotated while the forwarder is not running, the rotated file is not read. When K8s Sentinel has no record for the node (a first install, or the data of K8s Sentinel was lost), the forwarder starts at the end of the log |
| **Not Reporting** | The forwarder has not reported for 90 seconds |
| **Audit profile** | No change is needed. `Default` records what is required |
| **Events in one request** | The forwarder sends 200 in one request |

The same file also serves a cluster whose API server flags cannot be changed while its audit log is on the control-plane nodes: change `AUDIT_LOG_PATHS` and the two `hostPath` volumes to where the logs are.

## Known limits

- When one of several API servers is refused while the batches of the others arrive, the card on the Dashboard does not turn red. Only **Last refused** on the card and the log of that API server show it
- On a cluster that sends no audit log, requests without the token that keep arriving are shown as **Refused** for about five minutes. K8s Sentinel cannot tell these requests from an API server whose configuration file lacks the token
- A cluster with long gaps between batches shows **Stopped** twice before K8s Sentinel has learned its rhythm: in the first two hours for a cluster that sends once an hour, in the first two nights for a cluster that is used in the daytime only. With the default `emptyDir`, it is learned again after the Pod is replaced
- For a cluster whose usual gap is 8 hours or more, the quiet time allowed is 24 hours, and 24 quiet hours is **Nothing Received**: it turns grey after a quiet day, and so does a real interruption, without showing **Stopped**
- After K8s Sentinel restarts, a refused audit log shows as **Receiving** for about 40 seconds and a stopped one for 5 minutes before the state is right
- The Dashboard does not list an audit forwarder that is losing events. The Event Sources page shows it with **Losing Events** and a count; the Dashboard lists only a forwarder that has stopped reporting
- Several API servers sending their audit log to one K8s Sentinel were not verified upstream
