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
2. [Wiring Up the API Server Audit Log](./audit-webhook.md): Admission Events needs the API server's audit log to record requests rejected straight from `kubectl apply`. On OpenShift the installers take care of it

## Upgrading to v0.97

To upgrade from v0.96, complete the steps below in order. The manifests are unchanged and no new permission is needed. The Audit Log's retention period and its forwarding to syslog are both off after the upgrade: the Audit Log is kept for ever as before and is not forwarded, until you set them.

### Updating the Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.97.1
```

A cluster installed offline is upgraded as described in [Offline Installation](./offline-install.md#upgrading). The image list is the same as v0.96.1's except for K8s Sentinel's own tag.

After the upgrade, the bottom of the sidebar shows `v0.97.1`.

### Checking the Roles That Manage Syslog Configs

Creating, changing or deleting a syslog config that has `Audit Log` ticked takes Manage on Notifications and View on System. A role with Manage on Notifications only cannot change such a config: the request is refused with HTTP `403`.

For a role that is to manage configs that forward the Audit Log, set System to View for that role under "**Settings → Roles**", see [Managing Roles](../features/roles-manage.md).

### What Changed in This Release

- **The Audit Log can be forwarded to syslog.** A config under "Settings → Syslog" can have `Audit Log` ticked, and every entry is sent as an RFC 5424 message with the app-name `sentinel-audit`. Delivery is guaranteed only when the TCP connection ends at the syslog receiver itself, see the [Audit Log Syslog Forwarding Reference](../features/audit-log-syslog-reference.md)
- **A retention period for the Audit Log.** "Settings → Event Retention" has an **Audit Log** card. The smallest number of days is 180, and left empty the log is kept for ever. Once it is set, days older than the period are removed at once, see [Setting the Retention Period of the Audit Log](../features/event-retention.md#setting-the-retention-period-of-the-audit-log)
- **Quarantine entries list what was put on the pod**: the label, the account and the time. The first quarantine on a cluster also records the `sentinel-quarantine` policy it created, see [Quarantine Entries](../features/audit-log.md#quarantine-entries)
- **Sign-ins checked at once are limited.** An address has one sign-in under way at a time, and three passwords are checked at once for all addresses together. Beyond that the answer is `429`, or `503` with `Retry-After`, and such a sign-in does not count among the 5 attempts a minute, see [Sign-in](../limits-reference.md#sign-in)
- **Lists and single policies go through a gate.** An account has one list request under way at a time. When K8s Sentinel is busy the answer is `429` or `503` with `Retry-After`, and the page reads again by itself, twice, see [Lists](../limits-reference.md#lists)
- **Each connection has a send buffer of 32 KiB**, and a write the other side does not take within 30 seconds ends the connection
- **A change to what a role may do ends event streams.** The streams of every account that has the role end at once, and the page opens them again after about 3 seconds
- A line in the Audit Log's files that is not an entry no longer stops forwarding
- **The time range on the Audit Log is typed** (v0.97.1). The two fields take `YYYY/MM/DD HH:mm`, a day alone means the whole day, and there is no calendar popup, see [Time Range](../features/audit-log.md#time-range)
- **One date and time format** (v0.97.1): `2026/12/28 14:07:08`, 24-hour, Taipei time, whatever the browser's language and time zone are. **Created** on the Users list reads `2026/12/28`
- **The pages are in English** (v0.97.1), whatever the browser's language is. What the browser draws itself is still in the browser's language, for example the dialog a CSV export is saved with and the right-click menu
- The data volume has two more files: `audit/retention` and `audit-forward.json`. Like the Audit Log, both are kept only when the data volume is a PersistentVolume
- For programs that call the API: the lists, a single policy and a sign-in can answer `429` or `503` with `Retry-After`; wait that many seconds and send again. `PUT /api/audit/retention` takes the body `{"days": <days>}`, with `0` for ever

### Upgrading from v0.95 or Earlier

To upgrade from v0.95, complete [Checking the Data Volume](#checking-the-data-volume) before [Updating the Image](#updating-the-image), and [Switching Off the Version Check of Trivy Operator's Scans](#switching-off-the-version-check-of-trivy-operators-scans) after it. What changed in v0.96 is listed under "Upgrading to v0.96" in the v0.96 documentation; switch to it with the version menu at the top of the page.

An installation upgraded from v0.95.0 or v0.95.1 that had already cleared Bind account while Active Directory sign-in was switched off still holds the old bind password. After the upgrade, click "**Save**" once more under "Settings → Active Directory" to delete it, see [Deleting the Saved Bind Password](../features/active-directory.md#deleting-the-saved-bind-password).

Upgrading from v0.94.23 takes the same steps as upgrading from v0.95. Upgrading from v0.94.22 or earlier also requires re-applying `deploy/sentinel.yaml`, restarting K8s Sentinel, and completing the items listed under "Upgrading to v0.94" in the v0.94 docs. Switch to the v0.94 docs with the version menu at the top of the page.

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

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
