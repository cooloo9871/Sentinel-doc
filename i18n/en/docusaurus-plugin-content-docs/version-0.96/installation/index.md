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

## Upgrading to v0.96

To upgrade from v0.95, complete the steps below in order. The manifests are unchanged and no new permission is needed.

### Checking the Data Volume

The Audit Log is kept on the data volume and has no entry limit. It is only kept if that volume is a PersistentVolume.

- An install on the default `emptyDir`: the Audit Log is lost whenever the pod is replaced, this upgrade included. Mount a PersistentVolume before upgrading, as [Persistent Storage](./persistent-storage.md) shows
- An install that already has a PersistentVolume: nothing has to be moved, and the entries in `audit.json` are copied into the new files on the first start. Check the volume's free space before upgrading: changes are refused (HTTP `507`) below 64 MiB free

When the PVC is smaller than `10Gi`, expand it to `10Gi`. The StorageClass has to allow expansion (`allowVolumeExpansion: true`):

```bash
kubectl -n sentinel-system patch pvc sentinel-data \
  -p '{"spec":{"resources":{"requests":{"storage":"10Gi"}}}}'
```

### Updating the Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.96.1
```

A cluster installed offline is upgraded as described in [Offline Installation](./offline-install.md#upgrading). The image list is the same as v0.95.6's except for K8s Sentinel's own tag.

After the upgrade, the top right of "**Settings → Audit Log**" shows how much the log takes and how much of the data volume is free.

### Switching Off the Version Check of Trivy Operator's Scans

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

### What Changed in This Release

- **The Audit Log records what was changed.** Every entry holds the address the request came from, the kind and name of the object, and each field's value before and after. The page has search, filters and entry details, and "**Export CSV**" writes one row for each changed field, see [Audit Log Reference](../features/audit-log.md)
- **Secrets are not written to the Audit Log.** A field that holds a credential is recorded as changed, without its value
- **The Audit Log has no entry limit.** The limit was 5,000 entries. The log is one file a day under `audit/` in the data directory, and K8s Sentinel does not delete entries
- **Changes are refused when the data volume is full.** With less than 64 MiB free, a change is refused with HTTP `507`, see [Request Limits and Status Codes Reference](../limits-reference.md#the-data-volume-is-full)
- **Requests, connections and event streams have limits**, answered beyond them with `408`, `413`, `429` or `503`, see [Request Limits and Status Codes Reference](../limits-reference.md)
- **Event streams end with the session.** When an account is deleted, signs out, has its password set, or has its role or its namespaces changed, its open live streams end at once. Through v0.95 a stream that was already open went on receiving events until the page was closed
- **Trivy no longer contacts `check.trivy.dev`**, see [What Trivy Contacts Reference](./trivy-network.md)
- The sign-out of an Active Directory account is recorded as a sign-out
- A filter's list that is longer than the window scrolls
- For programs that call the API: `GET /api/audit` is paged with a cursor and no longer carries what each entry changed. `GET /api/audit?id=` returns what one entry changed, and `GET /api/audit/export` streams the CSV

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
