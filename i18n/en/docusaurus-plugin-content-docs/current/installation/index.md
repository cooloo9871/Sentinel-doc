---
id: index
title: Installation Overview
sidebar_position: 1
---

# Installation Overview

K8s Sentinel has three installation methods. They install the same things: K8s Sentinel, Tetragon and Trivy Operator, plus the flow agents on a cluster without Cilium. Which one applies depends on the cluster and the machine you install from:

| Method | When it applies | Requirements |
|---|---|---|
| [Kubernetes Job Installation](./job-install.md) | The cluster has internet access; installs what is on the `main` branch (image tag `latest`) | `kubectl` |
| [Local Script Installation](./script-install.md) | The cluster has internet access; installs a pinned version or a modified manifest | `bash`, `git`, `kubectl` |
| [Offline Installation](./offline-install.md) | The cluster has no internet access | A private registry, `kubectl` |

## Before You Install

- Kubernetes cluster is running (version 1.32+)
- `kubectl` is installed and configured with cluster-admin permissions
- A cluster that uses Cilium is set up as [Installing and Configuring Cilium](./cilium-install.md) describes

The full list is on the [Prerequisites](../prerequisites.md) page.

## After You Install

Complete the following in order:

1. [Persistent Storage (PV / PVC)](./persistent-storage.md): the default `emptyDir` wipes all accounts, rules, event data and the Audit Log whenever the Pod restarts
2. [Wiring Up the API Server Audit Log](./audit-webhook.md): Admission Events needs the API server's audit log to record requests rejected straight from `kubectl apply`. On OpenShift the installers take care of it. A K8s Sentinel installed with `kubectl apply -f deploy/sentinel.yaml` alone has no token for the audit webhook; create it in step 1 of that page

## Upgrading to v0.100

From v0.99.0, changing the image is enough. `deploy/sentinel.yaml` and the other manifests are the same as in v0.99.0: no new permission, no new setting, nothing to apply again.

From v0.98.0 or earlier, first complete every step of "Upgrading to v0.99" in the v0.99 documentation (the token of the audit webhook, and `deploy/sentinel.yaml` applied again), then the steps of this section. Switch to the v0.99 documentation with the version menu at the top of the page.

### Step 1: Change the Image of K8s Sentinel

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.100.0
kubectl -n sentinel-system rollout status deployment/sentinel
```

An offline installation is upgraded as in [Offline Installation](./offline-install.md#upgrading) instead: the `install.sh` of this release's bundle does every step of this section.

An installation whose manifests name the image tag `latest` ([Kubernetes Job Install](./job-install.md)) changes when `latest` points at this version and its Pods are restarted. Running `deploy/install.sh` or the installer Job again does not restart them, because the manifests have not changed:

```bash
kubectl -n sentinel-system rollout restart deployment/sentinel
```

### Step 2: Change the Image of the Flow Agents and the Audit Forwarders

The flow agents of a [cluster without Cilium](./without-cilium.md) and the audit forwarders of OpenShift run the K8s Sentinel image too. Change them after K8s Sentinel has been upgraded. Skip this step on a cluster without these DaemonSets.

A cluster without Cilium:

```bash
kubectl -n sentinel-system set image daemonset/sentinel-flow-agent drop-causes=ghcr.io/cooloo9871/sentinel:v0.100.0
```

OpenShift:

```bash
kubectl -n sentinel-system set image daemonset/sentinel-audit-forwarder forwarder=ghcr.io/cooloo9871/sentinel:v0.100.0
```

### Step 3: Confirm the Upgrade

1. The bottom of the sidebar shows `v0.100.0`.
2. Open "**Cluster → Event Sources**":
   - Every card in the **Tetragon agents** block shows `Healthy`, and **Not recorded** shows the time that was not recorded during the upgrade. The row is there only when the data is on [persistent storage](./persistent-storage.md)
   - Every card in the **API Server** block shows **Receiving**. For 2 minutes after K8s Sentinel starts, the cards of single API servers may be a grey **Nothing Received**. When a card is red after those 2 minutes, that control plane node is not sending its audit log: follow [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md#one-api-server-shows-stopped-or-a-red-nothing-received)
3. The list under "**Events → Security Events**" has a row `not recorded`, which is the time every node was not recorded during the upgrade, see [Time that was not recorded](../features/notifications.md#time-that-was-not-recorded).

When the API servers are listed one by one for the first time after the upgrade, a control plane node on which the audit webhook was never set up is shown in red. The upgrade did not cause that: v0.99 showed **Receiving** on such a cluster, and the requests that API server refused have been missing from Admission Events all along.

### Data and Going Back

| Item | Detail |
|---|---|
| Migration | None. The formats of the existing files have not changed |
| New file | `unrecorded.json` in the data directory, which holds the periods that were not recorded |
| Going back to v0.99.0 | Is a change of the image as well. v0.99.0 reads everything this version writes and ignores `unrecorded.json` |
| Kept Pods after going back | Stay quarantined, and can be released in v0.99.0 |
| Periods after going back | The restart of v0.99.0 itself is in no period, and a period that was open stays open until this version runs again |

### Updating Programs That Call the API

Existing calls need no change. What is new or changed:

| API | Change |
|---|---|
| `POST /api/quarantine` | Takes `"keep": true` and then answers `200` with `{"kept": true}` or `{"kept": false, "notKept": "<reason>"}`. Without the field nothing is kept and the answer is `204`, as before. With `"only": "keep"` it keeps a Pod that is quarantined already and never quarantines one |
| `GET /api/quarantine` | Has `kept` and `deployment` for each Pod |
| `GET /api/quarantine/{namespace}/{pod}` | New. Says whether the Pod can be kept |
| `GET /api/security-events/unrecorded` | New. The periods that were not recorded |
| `GET /api/ingestion/health` | Where the API servers are listed one by one, each is a source of kind `audit-apiserver`, in place of the single `audit-webhook` source |

For the details, see [Quarantine Reference](../features/quarantine-reference.md#api). Stored values and the source in the API still say `audit`.

### What Changed in This Release

- **Tetragon agents are read again at once after a restart**: K8s Sentinel watches the agent Pods and connects to a new, replaced or restarted agent as soon as it runs, and a stream that ends is connected again at once. v0.99.0 took 2 to 27 seconds
- **The time that was not recorded is shown**: Security Events has a row for each period in which a node's agent was not read, the agent cards on Event Sources have **Not recorded**, and an agent whose stream is down reads **Reconnecting** (it read Stream Down), see [Time that was not recorded](../features/notifications.md#time-that-was-not-recorded)
- **Quarantine can keep the Pod through rollouts**: "**Keep through rollouts**" in the confirmation dialog takes a Pod of a Deployment out of its Deployment. The Quarantine list has the **Kept** column and "**Keep**", see [Keeping a Quarantined Pod](../features/quarantine.md#keeping-a-quarantined-pod)
- **Event Sources lists each API server**: on a cluster with several control plane nodes, each API server that sends its audit log has its own card. One that has sent nothing for 2 minutes is red, and the Dashboard's card and banner name its node, see [A card for each API server](./audit-webhook-reference.md#a-card-for-each-api-server)
- **Where admission events come from is called API Server**: it read Audit log, like "Settings → Audit Log". This is the source filter and the source of each row on Admission Events, the heading of the block on Event Sources, and the Dashboard's card and banner. Audit Log now only means K8s Sentinel's own record of what was done in it
- **The switches under "Settings → Active Directory / LDAP" read Enable**
- **An Admission Events page with no events reads `No admission events yet`** and no longer carries setup instructions or a webhook address. While the audit log is not arriving it links to Event Sources, see [When there are no events](../features/admission-events.md#when-there-are-no-events)

Fixes:

- With the audit webhook set up on one control plane node of three, what the other two API servers refused was missing from Admission Events while Event Sources read **Receiving**. Each API server now has its own card
- A connection to an agent that died without being closed (a node that lost power, a network that drops the packets) read Connected. It is now found within about 25 seconds and connected again. An agent whose process is stopped while its node still answers is found after about 6 minutes
- The Admission Events page with no events gave a webhook address that v0.99.0 refuses

### When Applying deploy/sentinel.yaml Again

The upgrade to this version does not need `deploy/sentinel.yaml` applied again. Applying it does no harm, and puts back what the file says.

:::caution[Re-applying deploy/sentinel.yaml puts the data volume back]
Applied unmodified, `deploy/sentinel.yaml` puts the `data` volume back to `emptyDir`, which is an empty K8s Sentinel with only the `admin` / `admin` account. That holds even when the PVC was mounted with `kubectl patch`. Before applying, change `emptyDir: {}` of the `data` volume in the file to your PVC:

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

Other settings you added **by editing that file** (a pinned image tag, a `NodePort`) have to be carried into the new file as well. Environment variables added with `kubectl patch` or `kubectl set env` and a `clusterIP` you chose are kept.
:::
