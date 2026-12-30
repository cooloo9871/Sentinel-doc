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

The **API Server** block under "**Cluster → Event Sources**" shows whether the audit log arrives. Where the API servers can be told apart, each has a card of its own, see [A card for each API server](#a-card-for-each-api-server). On other clusters, and while no batch gets in at all, the block has the single **API server** card, which stands for the audit log of the whole cluster and has the states below.

| State | Meaning | Event Sources card on the Dashboard |
|---|---|---|
| **Receiving** | Batches with the token are arriving. Every batch counts, whether or not there are refused requests among them | Counted as delivering |
| **Refused** | Requests arrive with a wrong token or without one, or K8s Sentinel has no token, and no batch is taken | Red, `API Server refused`, with the red banner |
| **Stopped** | Batches were arriving and have been stopped for longer than this API server is usually quiet | Red, `API Server stopped`, with the red banner |
| **Nothing Received** | No batch in the last 24 hours, or none ever | Grey, `No API server events`, not counted as delivering |

Fields of the card:

| Field | Content |
|---|---|
| **Last batch** | The time of the last batch that was taken |
| **Last refused** | The time of the last request that was refused, kept for a day |
| Last line | The reason when the state is Refused, for example `Every post is refused: the token is wrong or missing`. When the state is Stopped, `The API server has stopped sending its audit log` |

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
| Refused requests while batches arrive | The state stays **Receiving** and the card shows **Last refused**. Where the API servers are listed one by one, the one that is refused is shown as not sending on its own card |

A cluster with audit forwarders (OpenShift) shows the **API server** card only when batches arrive at the webhook. Refused requests do not make the card appear and do not turn the Dashboard red.

## A card for each API server

A cluster with several control-plane nodes has an API server on each, and each has its own audit policy file and audit webhook file. One that was left out sends nothing, the requests it refuses are missing from Admission Events, and the batches of the others keep the state at **Receiving**. So while batches arrive, Event Sources lists the API servers one by one, each under the name of its node, in place of the single **API server** card.

| State | Colour | Meaning | Event Sources card on the Dashboard |
|---|---|---|---|
| **Receiving** | Green | A batch known to be its own came in the last 2 minutes, and since K8s Sentinel started and this API server was listed | Counted as delivering |
| **Stopped** | Red | Its batches were arriving and none has come for 2 minutes, while other API servers' do. Shown from 2 minutes after its last batch, also when K8s Sentinel has restarted since | Red, `API Server on <node>`, with the red banner |
| **Nothing Received** | Red | None of its batches has ever arrived, or none for a day, while other API servers' do. The audit webhook is not set up on that node, or its file has another address or token | Red, `API Server on <node>`, with the red banner |
| **Nothing Received** | Grey | Not heard yet, and still within its 2 minutes: K8s Sentinel has just started, or this API server has | Unchanged |

Fields of the card:

| Field | Content |
|---|---|
| Title | The name of the node the API server runs on |
| **Last batch** | The time of the last batch of this API server. A grey card shows the one from before the restart |
| **Last refused** | Only on the card of an API server that is not sending: a request was refused for its token after that API server's last batch. Which API server a refused request came from cannot be known, so it is on each such card |

A red and a grey **Nothing Received** differ by colour only.

The banner on the Dashboard reads `API Server on <node>: Not sending its audit log` or `API Server on <node>: Stopped sending its audit log`. An Admission Events page with no events then links to Event Sources.

### Which API server a batch is from

| Item | Content |
|---|---|
| What tells them apart | What is in the batch, not where it comes from. The address a batch arrives from is not the API server's: it changes with the node K8s Sentinel runs on, the CNI, a NodePort or a proxy |
| What only one API server's audit log holds | The renewal of its own Lease. Every API server keeps a Lease named `apiserver-…` in `kube-system`, named after the host it runs on, and renews it every 10 seconds over its own loopback as `system:apiserver`. A batch with that write in it is that API server's |
| Listing the Leases | `kubectl -n kube-system get lease -l apiserver.kubernetes.io/identity=kube-apiserver` |
| What the audit policy has to do | Record that write. The audit policy of [step 2](./audit-webhook.md#step-2-create-the-audit-policy-file) does, as does any that records writes at `Metadata` or more. One that leaves out `leases`, the namespace `kube-system` or the user `system:apiserver` does not |
| Which writes count | Creating and updating only. An API server also deletes the Lease of another that stopped renewing it; that write is in the deleter's audit log and is not taken for a batch of the other |
| Which API servers there are | The addresses behind the Service `kubernetes` in `default`, each matched to the node that has it. The Service is read every 15 seconds. No new permission is needed |
| Why 2 minutes | An API server whose policy records its Lease renewal has a write every 10 seconds and holds a batch for 30 seconds at most (5 with the flags of [step 4](./audit-webhook.md#step-4-edit-the-kube-apiserver-manifest)). 2 minutes is three times the longest of those gaps |
| The name of the Lease | Kubernetes 1.28 to 1.37 name it this way. 1.26 names it `kube-apiserver-…`, earlier ones at random, and a cluster with the feature gate `APIServerIdentity` off has none: those clusters keep the single card |

### When an API server is listed

| Case | What Event Sources shows |
|---|---|
| An API server is down | It is not listed, and nothing is red: it leaves the Service `kubernetes` when it stops |
| An API server starts, or a control-plane node joins | Listed within 15 seconds, grey until it is heard, red only after 2 minutes |
| A node is removed | Its card is gone |
| After K8s Sentinel starts | Each is grey until it is heard and has its 2 minutes. When each was last heard is kept in the data directory, so one that had stopped is red again, counted from when it stopped |
| The API servers cannot be matched to nodes for a moment | The cards stay as they were for a minute, and a red one stays red. After a minute the single **API server** card is shown |
| No batch gets in at all | The single **API server** card is shown with **Refused**, **Stopped** or **Nothing Received**: that is the audit log of the whole cluster |

### Clusters that keep the single card

These clusters are not listed one by one and show the single **API server** card:

| Cluster | Reason |
|---|---|
| The audit policy of any API server does not record the Lease renewal | That API server cannot be told apart |
| A managed cluster, or a control plane hosted outside the cluster | The API servers are on no node |
| A host that is not named as its node is | The host name has to equal the node's name, its `kubernetes.io/hostname` label or its `Hostname` address, in full or up to the first dot. Capitals count |
| A cluster with audit forwarders (OpenShift) | The forwarders are listed by node already. The cards of single API servers and those of forwarders are never shown together |
| While a sender posts batches that never hold a Lease renewal | A connection that has posted for a minute without any Lease renewal stops the listing until an hour after its last batch. It ends earlier once every listed API server has been heard again a minute or more after that sender's last batch |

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
| **What Event Sources shows** | One card for the forwarder of each node in the **API Server** block. The **API server** card of the webhook appears only when batches with the token arrive at the webhook |
| **Permissions it needs** | Runs as root (only root can read the audit log), uses the unconfined type on nodes with SELinux, and runs under the `privileged` security context constraint, which the RoleBinding in `deploy/audit-forwarder.yaml` grants to its ServiceAccount only. It is not a privileged container: it has no capability, cannot escalate privileges, has a read-only root filesystem, and mounts the two log directories read-only |
| **When K8s Sentinel cannot be reached** | The forwarder keeps the newest 5000 events and sends them once the connection is back. Events given up beyond that are counted and shown on the card of that node on the [Event Sources](../features/namespace-view.md#api-server-section) page |
| **When the forwarder restarts** | It continues from where it last read. K8s Sentinel keeps this position for each node, so requests refused while the forwarder was not running are still in the log and are sent |
| **What is not covered** | When the log is rotated while the forwarder is not running, the rotated file is not read. When K8s Sentinel has no record for the node (a first install, or the data of K8s Sentinel was lost), the forwarder starts at the end of the log |
| **Not Reporting** | The forwarder has not reported for 90 seconds |
| **Audit profile** | No change is needed. `Default` records what is required |
| **Events in one request** | The forwarder sends 200 in one request |

The same file also serves a cluster whose API server flags cannot be changed while its audit log is on the control-plane nodes: change `AUDIT_LOG_PATHS` and the two `hostPath` volumes to where the logs are.

## Known limits

The single **API server** card:

- When one of several API servers is refused while the batches of the others arrive, and the cluster keeps the single card, the card on the Dashboard does not turn red. Only **Last refused** on the card and the log of that API server show it
- On a cluster that sends no audit log, requests without the token that keep arriving are shown as **Refused** for about five minutes. K8s Sentinel cannot tell these requests from an API server whose configuration file lacks the token
- A cluster with long gaps between batches shows **Stopped** twice before K8s Sentinel has learned its rhythm: in the first two hours for a cluster that sends once an hour, in the first two nights for a cluster that is used in the daytime only. With the default `emptyDir`, it is learned again after the Pod is replaced
- For a cluster whose usual gap is 8 hours or more, the quiet time allowed is 24 hours, and 24 quiet hours is **Nothing Received**: it turns grey after a quiet day, and so does a real interruption, without showing **Stopped**
- After K8s Sentinel restarts, a refused audit log shows as **Receiving** for about 40 seconds and a stopped one for 5 minutes before the state is right
- The Dashboard does not list an audit forwarder that is losing events. The Event Sources page shows it with **Losing Events** and a count; the Dashboard lists only a forwarder that has stopped reporting

The cards of single API servers:

- One request with the token that holds audit events and no Lease renewal takes the cards away and leaves the single card: for under a minute while every API server sends, for up to an hour while one of them is not sending
- Not shown in red: an API server that is down (it is not listed then), one that started less than 2 minutes ago, and all of them for 2 minutes after K8s Sentinel's own start
- A red and a grey **Nothing Received** differ by colour only
- When an audit policy without leases is corrected while another API server is not sending, the cards are back an hour after the last batch from before the correction, not after 2 minutes
- Whoever holds the token can post what an API server would: a batch with a Lease renewal in it makes that API server read **Receiving**
- Upstream this ran on kubeadm (Kubernetes 1.37, one and three control-plane nodes) and K3s (1.33). OpenShift, RKE2 and managed clusters were not verified
