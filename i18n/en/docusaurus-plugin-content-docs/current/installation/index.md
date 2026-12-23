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

1. [Persistent Storage (PV / PVC)](./persistent-storage.md): the default `emptyDir` wipes all accounts, rules and event data whenever the Pod restarts
2. [Wiring Up the API Server Audit Log](./audit-webhook.md): Admission Events needs the API server's audit log to record requests rejected straight from `kubectl apply`. On OpenShift the installers take care of it

## Upgrading to v0.95

Upgrading from v0.94.23 needs only the new K8s Sentinel image. There is no data migration, no manifest change, and no new image or pod:

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.95.6
```

A cluster installed offline is upgraded as described in [Offline Installation](./offline-install.md#upgrading). The image list is the same as v0.94.23's except for K8s Sentinel's own tag.

An installation upgraded from v0.95.0 or v0.95.1 that had already cleared Bind account while Active Directory sign-in was switched off still holds the old bind password. After the upgrade, click "**Save**" once more under "Settings → Active Directory" to delete it, see [Deleting the Saved Bind Password](../features/active-directory.md#deleting-the-saved-bind-password).

What changed in this release:

- **People can sign in with Active Directory accounts.** It is off until it is set up under "Settings → Active Directory", see [Connecting to Active Directory](../features/active-directory.md). The K8s Sentinel pod has to reach the domain controller on TCP 636
- **The Users page and the Audit Log mark accounts from Active Directory**, and the Audit Log's CSV has a new `Account` column, see [Users Page Reference](../features/users-reference.md) and [Audit Log Reference](../features/audit-log.md)
- **The sidebar group Notifications is renamed Events** and holds Security Events and Admission Events. Audit Log moves to Settings, after Active Directory. The addresses of the pages are unchanged. The permission area Notifications (Alerts, Syslog) keeps its name, see [Roles and Permissions](../features/roles.md)
- **The seven Settings pages share one layout**: a list is a table, a form is one card, and the button that saves is at the bottom right. The lists of Users, Alerts and Syslog were cards. What each page does, its address and who may open it are unchanged
- **Event Retention is one page with one Save.** It was three tabs, each with its own Save, see [Setting Event Retention](../features/event-retention.md)
- **Network Topology says which workload a pod belongs to.** A node carries the workload's name, Pod Detail has a **Workload** field, and each Exposure card lists the way in, the route objects, the Service and the workload in that order; the layer that was labelled Backend is now Service. The search box finds a pod by the name of its workload and of its Services, see [Network Topology Reference](../features/network-topology-reference.md). For anything that reads `GET /api/network-topology`: in `exposures[].hops[]` the Service hop's `kind` is now `Service`, where it was `Backend`, and a pod node gains `workload` and `services`
- **A role that an Active Directory group is mapped to cannot be deleted**, see [Roles and Permissions Reference](../features/roles.md#rules-for-roles)
- The Active Directory settings are kept in `directory.json` in the data directory. With the default `emptyDir` they are lost when the pod is replaced (every later upgrade included); keeping them takes a [PersistentVolume](./persistent-storage.md)
- With the default `emptyDir`, an upgrade replaces the pod and resets accounts, events, the topology history and the Internal Networks list

Upgrading from v0.94.22 or earlier also requires re-applying `deploy/sentinel.yaml`, restarting K8s Sentinel, and completing the items listed under "Upgrading to v0.94" in the v0.94 docs. Switch to the v0.94 docs with the version menu at the top of the page.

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
