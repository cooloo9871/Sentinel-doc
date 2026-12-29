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

## Upgrading to v0.99

To upgrade from v0.98, complete the steps below in order. The order is: the token first, then K8s Sentinel, then the flow agent.

This release requires applying `deploy/sentinel.yaml` again; updating the image alone is not enough. The new manifest carries the new resource limits (2 CPU, 512Mi) and the mount of the token Secret. Without that mount K8s Sentinel has no token and refuses all of the audit log.

No data has to be converted. The format of the event files is unchanged.

### Step 1: Set the Token of the Audit Webhook

In this release the audit webhook takes only requests that carry the token. What to do depends on the cluster:

| The cluster | What to do before the upgrade |
|---|---|
| The audit webhook was never set up | Nothing |
| OpenShift | Nothing. The audit forwarder uses a certificate, not the token |
| The API server already sends a token, and the token is in the Secret `sentinel-audit-webhook`, read through the environment variable `AUDIT_WEBHOOK_TOKEN` (the setup of the v0.98 documentation) | Nothing. The new manifest mounts the same Secret |
| The API server already sends a token, and the token is a value written in your `deploy/sentinel.yaml` or comes from a Secret of another name | Put the token in the Secret `sentinel-audit-webhook`, see below |
| The API server sends its audit log to K8s Sentinel without a token | Complete the steps under "a cluster without a token" below |

**On a cluster whose token is written in the manifest or comes from another Secret**, put the same value in the Secret before the upgrade. Otherwise the variable is removed when the new manifest is applied, and the audit log is refused:

```bash
kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
  --from-literal=token='<value of AUDIT_WEBHOOK_TOKEN>'
```

**On a cluster without a token**, complete the following steps before the upgrade, and no audit log is missed before or after it. The earlier version also takes a URL that ends in the token:

1. Create the Secret while the earlier version is still running. When the command answers `already exists`, the Secret is there; go on to the next step:

   ```bash
   kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
     --from-literal=token="$(openssl rand -hex 24)"
   ```

2. Read the token:

   ```bash
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

3. On every control plane node, add the token at the end of the `server` URL in `/etc/kubernetes/audit-webhook.yaml`, making it `…/api/admission-events/webhook/<token>`, and [restart the API server](./audit-webhook.md#restart-the-api-server).

On a cluster where K8s Sentinel was upgraded first, complete these three steps now. Until then the audit log the API server sends is not recorded, Admission Events has only the violations that produce a Warning Event, and the API server writes every audit event it could not send to its own log.

### Step 2: Apply deploy/sentinel.yaml Again

A cluster installed offline is upgraded as described in [Offline Installation](./offline-install.md#upgrading); its `install.sh` applies the manifests in the right order and keeps the existing token. On other clusters, perform the following steps.

1. Get the manifest of v0.99.0 and pin the image to this version:

   ```bash
   git clone https://github.com/cooloo9871/K8s_Sentinel.git
   cd K8s_Sentinel
   git checkout v0.99.0
   sed -i 's|ghcr.io/cooloo9871/sentinel:latest|ghcr.io/cooloo9871/sentinel:v0.99.0|' deploy/sentinel.yaml
   ```

2. Carry your changes to the Deployment and the Service into this file. Applying the file unmodified puts those settings back to what the file says:

   - The PersistentVolumeClaim of the `data` volume, see [the caution below](#when-applying-deploysentinelyaml-again). Without it, K8s Sentinel is back to an empty state with only the `admin` / `admin` account
   - Changes to the Service such as a `NodePort`

3. Apply it:

   ```bash
   kubectl apply -f deploy/sentinel.yaml
   kubectl -n sentinel-system rollout status deployment/sentinel
   ```

### Step 3: Upgrade the Flow Agent

Only [clusters without Cilium](./without-cilium.md) need this step. Apply it after the upgrade of K8s Sentinel has finished:

```bash
kubectl apply -f deploy/flow-agent.yaml
kubectl -n sentinel-system rollout status daemonset/sentinel-flow-agent
```

The order cannot be reversed. When the new flow agent sends its data to the earlier K8s Sentinel, some connections that went through address translation are recorded as allowed traffic.

### Step 4: Confirm the Upgrade

1. The bottom of the sidebar shows `v0.99.0`.
2. The resource limits are the new values:

   ```bash
   kubectl -n sentinel-system get deployment sentinel \
     -o jsonpath='{.spec.template.spec.containers[0].resources.limits}'
   ```

   The output is `{"cpu":"2","memory":"512Mi"}`.

3. On a cluster with the audit webhook set up, open "**Cluster → Event Sources**": the **API server** card in the **Audit log** block shows **Receiving**. When it shows **Refused**, follow [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md#refused).

### Updating Programs That Call the API

| API | Change |
|---|---|
| `PUT /api/settings/directory`, `PUT /api/settings/ldap` and the `/test` of both | A group that is given the whole cluster must carry `"wholeCluster": true`. An empty or omitted `namespaces` alone is refused with `400`. `GET` returns the field. Saved settings need no change by hand |
| `PUT /api/admission-events/retention` | Takes `maxWarnings` and `maxCriticals`. The old `maxEvents` is still taken, as the value of both. `GET` returns the two numbers and no longer returns `maxEvents` |
| `GET /api/policies` | A policy whose state on the Tetragon of each node is not known yet carries `pending: true` |

### What Changed in This Release

- **A Network Policy from traffic**: "**+ From Traffic**" on the Network Policy list proposes a policy for one workload from the history of Network Topology, on clusters with Cilium and Hubble only, see [Making a Network Policy from Traffic](../features/network-policy-from-traffic.md)
- **The audit webhook requires a token**: a request without it is refused, see [Wiring Up the API Server Audit Log](./audit-webhook.md)
- **Event Sources shows whether the audit log arrives**: **Receiving**, **Refused**, **Stopped** or **Nothing Received**, see [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md)
- **Security Events are no longer lost while K8s Sentinel is busy**, and when events were lost the Security Events and Admission Events pages say so in one line, see [Lost events](../features/notifications.md#lost-events) and [Audit requests not read in full](../features/admission-events.md#audit-requests-not-read-in-full)
- **Alerts and Syslog get every event that is recorded**: each webhook and each syslog destination has a queue of its own, and one that is slow or away does not affect the others
- **Long texts in events are cut**: 5,120 bytes for an admission message and 4,096 bytes for a binary, its arguments and a file path, ending in `… [truncated]`
- **The number of Admission Events kept is two numbers**: Warning and Critical are counted separately, see [Event Retention Reference](../features/event-retention-reference.md#admission-events). The one number that was set becomes the value of both, and no event that was kept is removed
- **The resource limits of K8s Sentinel are 2 CPU and 512Mi**, with the requests still 200m and 128Mi, see [Prerequisites](../prerequisites.md#resources-of-k8s-sentinel)
- **The Active Directory and LDAP settings are one page**, "Settings → Active Directory / LDAP", with a tab for each. **Get from server** fetches the certificate the server presents, and the namespaces of **Group access** are ticked, see [Connecting to Active Directory](../features/active-directory.md) and [Connecting to an LDAP Directory](../features/ldap.md)
- **Clusters without Cilium**: the flow agent records connections through a Service to Pods on other nodes (Calico IP-in-IP) and connections to the Service of the API server and of host network Pods, and each node handles about 1000 new connections a second. Connections a policy dropped or rejected are no longer recorded as allowed, see [Clusters Without Cilium](./without-cilium.md)
- **The Tracing Policy list is shown at once after a save**, the page reads again by itself, and the **Not active** mark appears without a reload, see [Not active](../features/tracing-policy.md#not-active)
- **When K8s Sentinel is stopped or restarted in the ordinary way, it keeps the Security Events it had received**

### The Admission Events Numbers After a Downgrade to v0.98 and Back

v0.98 stores one number and this release stores two. After a downgrade to v0.98, it reads the two numbers added together. On the way back up, that sum becomes the value of both, at most 5000 each. For example, 800 is 800 and 800 after the upgrade, 1600 after the downgrade to v0.98, and 1600 and 1600 after the next upgrade. No event is lost through this; the numbers are larger than what was set.

### Upgrading from v0.97

When upgrading from v0.97, also complete "Telling Active Directory Accounts to Sign In Again" and "Checking the Active Directory Group Access" under "Upgrading to v0.98" in the v0.98 documentation. What changed in v0.98 is listed there too; switch to it with the version menu at the top of the page.

### Upgrading from v0.96

When upgrading from v0.96, also complete the items of the previous section and "Checking the Roles That Manage Syslog Configs" under "Upgrading to v0.97" in the v0.97 documentation. What changed in v0.97 is listed there too; switch to it with the version menu at the top of the page.

### Upgrading from v0.95 or Earlier

To upgrade from v0.95, complete [Checking the Data Volume](#checking-the-data-volume) before [step 2](#step-2-apply-deploysentinelyaml-again), and the items of the two previous sections and [Switching Off the Version Check of Trivy Operator's Scans](#switching-off-the-version-check-of-trivy-operators-scans) after it. What changed in v0.96 is listed under "Upgrading to v0.96" in the v0.96 documentation; switch to it with the version menu at the top of the page.

An installation upgraded from v0.95.0 or v0.95.1 that had already cleared Bind account while Active Directory sign-in was switched off still holds the old bind password. After the upgrade, click "**Save**" once more on the Active Directory tab of "Settings → Active Directory / LDAP" to delete it, see [Deleting the Saved Bind Password](../features/active-directory.md#deleting-the-saved-bind-password).

Upgrading from v0.94.23 takes the same steps as upgrading from v0.95. Upgrading from v0.94.22 or earlier also requires re-applying `deploy/sentinel.yaml`, restarting K8s Sentinel, and completing the items listed under "Upgrading to v0.94" in the v0.94 docs. Switch to the v0.94 docs with the version menu at the top of the page.

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

#### When Applying deploy/sentinel.yaml Again

:::caution[Re-applying deploy/sentinel.yaml puts the data volume back]
Applied unmodified, `deploy/sentinel.yaml` puts the `data` volume back to `emptyDir`, which is an empty K8s Sentinel with only the `admin` / `admin` account. That holds even when the PVC was mounted with `kubectl patch`. Before applying, change `emptyDir: {}` of the `data` volume in the file to your PVC:

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

Other settings you added **by editing that file** (a pinned image tag, a `NodePort`) have to be carried into the new file as well. Environment variables added with `kubectl patch` (`AUDIT_WEBHOOK_TOKEN`, for example) and a `clusterIP` you chose are kept.
:::

#### Checking the Data Volume

The Audit Log is kept on the data volume and has no entry limit. It is only kept if that volume is a PersistentVolume.

- An install on the default `emptyDir`: the Audit Log is lost whenever the pod is replaced, this upgrade included. Mount a PersistentVolume before upgrading, as [Persistent Storage](./persistent-storage.md) shows
- An install that already has a PersistentVolume: nothing has to be moved, and the entries in `audit.json` are copied into the new files on the first start. Check the volume's free space before upgrading: changes are refused (HTTP `507`) below 64 MiB free

When the PVC is smaller than `10Gi`, expand it to `10Gi`. The StorageClass has to allow expansion (`allowVolumeExpansion: true`):

```bash
kubectl -n sentinel-system patch pvc sentinel-data \
  -p '{"spec":{"resources":{"requests":{"storage":"10Gi"}}}}'
```

#### Switching Off the Version Check of Trivy Operator's Scans

Once the new K8s Sentinel image runs, registry scans no longer contact `check.trivy.dev`. Trivy Operator's scans still contact `check.trivy.dev` and send usage data at every scan until the commands below are run, see [What Trivy Contacts Reference](./trivy-network.md).

1. Confirm that Trivy Operator has no Trivy config file yet. When the command below prints nothing, go on to the next step:

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   When it prints something, step 2 must not be run: it would replace the existing config file. Add `skip-version-check: true` and `disable-telemetry: true` under `scan:` in the existing file instead.

2. Write the setting:

   ```bash
   kubectl -n sentinel-system patch configmap trivy-operator-trivy-config --type merge \
     -p '{"data":{"trivy.configFile":"scan:\n  skip-version-check: true\n  disable-telemetry: true\n"}}'
   ```

3. Confirm that it is in effect:

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   It prints the two settings, both `true`. The next scan runs without the call, and nothing needs a restart.

For a Trivy Operator in another namespace, replace `sentinel-system` in the commands with its namespace.
