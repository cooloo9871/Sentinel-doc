---
id: audit-webhook-troubleshooting
title: Troubleshooting an Audit Log That Does Not Arrive
---

# Troubleshooting an Audit Log That Does Not Arrive

The **API Server** block under "**Cluster → Event Sources**" shows whether the API server's audit log reaches K8s Sentinel. This page says what to do for each state a card shows.

For how and when each state is decided, see [Audit Webhook Reference](./audit-webhook-reference.md#states-of-the-audit-log). For the setup steps, see [Wiring Up the API Server Audit Log](./audit-webhook.md).

When the block has a card for each API server (the title is the node's name):

| State of the card | Event Sources card on the Dashboard | What to do |
|---|---|---|
| **Receiving** | Counted as delivering | Nothing |
| **Stopped**, red | Red, `API Server on <node>` | [One API server shows Stopped or a red Nothing Received](#one-api-server-shows-stopped-or-a-red-nothing-received) |
| **Nothing Received**, red | Red, `API Server on <node>` | [One API server shows Stopped or a red Nothing Received](#one-api-server-shows-stopped-or-a-red-nothing-received) |
| **Nothing Received**, grey | Unchanged | Wait 2 minutes. K8s Sentinel or this API server has just started, and none of its batches has arrived yet |

When the block has the single **API server** card:

| State of the card | Event Sources card on the Dashboard | What to do |
|---|---|---|
| **Receiving** | Counted as delivering | Nothing. On a cluster with several control plane nodes, see [A cluster with several control plane nodes has the single card](#a-cluster-with-several-control-plane-nodes-has-the-single-card) |
| **Refused** | Red, `API Server refused` | [Refused](#refused) |
| **Stopped** | Red, `API Server stopped` | [Stopped](#stopped) |
| **Nothing Received** | Grey, `No API server events` | [Nothing Received](#nothing-received) |

## One API server shows Stopped or a red Nothing Received

![The API Server block with two API servers showing Receiving and one showing a red Stopped](/img/features/namespace/api-server-not-sending.png)

![The API Server block with two API servers showing Receiving and one showing a red Nothing Received, its Last batch None yet](/img/features/namespace/api-server-nothing-received-red.png)

The audit log of the other API servers arrives and that of this one does not. Requests refused through this API server are missing from Admission Events. The Event Sources card and the red banner on the Dashboard name the node:

![The Dashboard with the red banner and the Event Sources card naming the node whose API server is not sending its audit log](/img/features/dashboard/api-server-not-sending.png)

On the control plane node the card is titled with, check in this order:

1. **The two files and the manifest edit.** The node must have `/etc/kubernetes/audit-policy.yaml`, `/etc/kubernetes/audit-webhook.yaml`, and the three flags and two mounts in the kube-apiserver manifest:

   ```bash
   sudo ls -l /etc/kubernetes/audit-policy.yaml /etc/kubernetes/audit-webhook.yaml
   sudo grep audit /etc/kubernetes/manifests/kube-apiserver.yaml
   ```

   When any of them is missing, complete step 2 to step 4 of [Wiring Up the API Server Audit Log](./audit-webhook.md) on this node.

2. **The address and the token in the configuration file.** When the card has **Last refused**, compare the token first. Compare the `server` URL with the current ClusterIP of the K8s Sentinel Service and the token in the Secret:

   ```bash
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

   When they differ, correct the file and [restart the API server](./audit-webhook.md#restart-the-api-server).

3. **The log of this API server.** When its requests are refused or cannot be sent, the log has `Error in audit plugin 'webhook'`:

   ```bash
   kubectl -n kube-system logs kube-apiserver-<node> | grep "audit plugin"
   ```

The card is back to **Receiving** with the next batch of this API server.

## A cluster with several control plane nodes has the single card

When a cluster has several control plane nodes and the **API Server** block has the single **API server** card with the state **Receiving**, K8s Sentinel cannot tell the API servers apart. The card then says that the batches of at least one API server arrive, not that those of every one do.

1. Check that `/etc/kubernetes/audit-policy.yaml` is the same on every control plane node and is the one of [step 2](./audit-webhook.md#step-2-create-the-audit-policy-file). An audit policy that leaves out `leases`, the namespace `kube-system` or the user `system:apiserver` keeps an API server from being told apart.
2. [Restart the API server](./audit-webhook.md#restart-the-api-server) on the nodes whose file was changed.
3. Once every API server has been heard, the cards of the single API servers appear within 2 minutes.

For the other clusters that keep the single card, see [Clusters that keep the single card](./audit-webhook-reference.md#clusters-that-keep-the-single-card). On those, read the kube-apiserver log on every control plane node: the one without `Error in audit plugin 'webhook'` is sending.

## Refused

The single **API server** card shows **Refused**:

![The API server card showing Refused, with Last batch, Last refused and Every post is refused: the token is wrong or missing](/img/features/namespace/api-server-refused.png)

The requests the API server sends carry no token or a wrong one, or K8s Sentinel has no token. No batch of the audit log is taken, and Admission Events lacks the refused requests from the time of **Last batch** on. The last line of the card says which case it is.

1. Confirm that K8s Sentinel has a token. When the following command prints a string, the token exists:

   ```bash
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

   When the command answers `not found`, create the Secret as in [Step 1: Get the token](./audit-webhook.md#step-1-get-the-token).

2. On every control plane node, compare the `server` URL in `/etc/kubernetes/audit-webhook.yaml`. The last part of the URL must be the token the previous step printed:

   ```bash
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   ```

   | What the URL holds | Correction |
   |---|---|
   | The URL ends in `/api/admission-events/webhook` with no token after it | Add the token at the end of the URL |
   | The token is in `user.token` under `users`, not in the URL | Move the token to the end of the URL. kube-apiserver does not send `user.token` to an `http://` server |
   | The token at the end of the URL differs from the value in the Secret | Change it to the value in the Secret. This happens after the token was changed, or after K8s Sentinel was uninstalled and installed again |

3. [Restart the API server](./audit-webhook.md#restart-the-api-server).
4. The card returns to **Receiving** when the first batch of the audit log is taken.

The logs on both sides show the same cause. The K8s Sentinel log has at most one line a minute:

```bash
kubectl -n sentinel-system logs deploy/sentinel | grep audit-webhook
# audit-webhook: rejected a request whose token is wrong or missing: the
# kube-apiserver's audit-webhook config must carry the token of the Secret
# sentinel-audit-webhook at the end of its server URL, ... its audit events
# are NOT being recorded
```

The kube-apiserver log:

```bash
kubectl -n kube-system logs kube-apiserver-<node> | grep "audit plugin"
# Error in audit plugin 'webhook' affecting 12 audit events: the server has
# asked for the client to provide credentials
```

The audit log the API server gave up while it was refused is not sent again after the correction, see [How the API server handles a refused batch](./audit-webhook-reference.md#how-the-api-server-handles-a-refused-batch).

## Stopped

![The API server card showing Stopped, the time of Last batch and The API server has stopped sending its audit log](/img/features/namespace/api-server-stopped.png)

The audit log was arriving and has been stopped for longer than this API server is usually quiet. Admission Events lacks the refused requests from the time of **Last batch** on.

Check in this order:

1. **The address in the configuration file.** Compare the current ClusterIP of the K8s Sentinel Service with `server` in `/etc/kubernetes/audit-webhook.yaml` on every control plane node:

   ```bash
   kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   ```

   When the addresses differ (a typing mistake, or the Service was deleted and created again with another address), change the address in the file to the current ClusterIP and [restart the API server](./audit-webhook.md#restart-the-api-server). To keep the address from changing again, see [Pin the ClusterIP of the Service](./audit-webhook.md#pin-the-clusterip-of-the-service).

2. **The flags of kube-apiserver.** After a control plane upgrade, the flags and mounts in the manifest may be gone:

   ```bash
   sudo grep audit /etc/kubernetes/manifests/kube-apiserver.yaml
   ```

   When `--audit-policy-file`, `--audit-webhook-config-file` and the two mounts are not listed, perform [Step 4: Edit the kube-apiserver manifest](./audit-webhook.md#step-4-edit-the-kube-apiserver-manifest) again.

3. **NetworkPolicy.** Confirm that no Network Policy blocks the connection from the control plane nodes to the K8s Sentinel Pod in `sentinel-system`.

The card returns to **Receiving** when the next batch of the audit log arrives.

## Nothing Received

![The API server card showing Nothing Received, with Last batch None yet](/img/features/namespace/api-server-nothing-received.png)

No batch of the audit log arrived in the last 24 hours, or none ever did. The audit webhook is not set up. Admission Events has only the violations that produce a Kubernetes Warning Event, and requests refused at the moment of `kubectl apply` do not appear.

Complete the setup in [Wiring Up the API Server Audit Log](./audit-webhook.md).

A cluster whose usual gap between two batches is 8 hours or more also shows this state after 24 quiet hours, and not **Stopped**, see [Known limits](./audit-webhook-reference.md#known-limits).

## The card shows Receiving and Last refused

The state is **Receiving** and the card has a **Last refused** line as well: a request was refused while the audit log is still being taken. The line is kept for a day.

- On a cluster with one API server, the refused request did not come from it. Any workload in the cluster can send a request without the token to this endpoint, and that does not mean the audit log has a problem
- On a cluster with several API servers that keeps the single card, the configuration file of one of them may lack the token or hold a wrong one. This does not turn the card on the Dashboard red. Read the kube-apiserver log on every control plane node, and correct the one that has `Error in audit plugin 'webhook'` with the steps under [Refused](#refused). Where the API servers are listed one by one, that one is red on its own card

## Admission Events shows Not read in full

When the counts row of the Admission Events page shows `Not read in full since <time>: N audit requests`, an audit request was not read in full, see [Admission Events](../features/admission-events.md#audit-requests-not-read-in-full).
