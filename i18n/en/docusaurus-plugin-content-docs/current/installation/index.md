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

## Upgrading to v0.94

Upgrading from v0.93 has no data migration, but `deploy/sentinel.yaml` has to be re-applied: since v0.94.2 the ClusterRole has two more read-only rules (`networks` of `config.openshift.io` and `servicecidrs` of `networking.k8s.io`). They let K8s Sentinel find the pod and Service address ranges on OpenShift and on a cluster that serves `ServiceCIDR` objects, so that `${PODCIDR}` and `${SVCCIDR}` fill in for a network policy. A cluster without those APIs is not affected. Upgrading from v0.94.2 or later to v0.94.22 needs the new image and the following three steps:

- **Re-apply the ClusterRole in `deploy/sentinel.yaml`**: since v0.94.22 it grants `get` on `ciliumendpoints` in `cilium.io`, which is how K8s Sentinel says whether a quarantine is in force. Without it quarantine works as before, but Quarantine shows no Status, see [Quarantine Status](../features/quarantine.md#quarantine-status)
- **Switch off Tetragon's event log**: a Tetragon installed before v0.94.15 has to be upgraded as described in [Switching off the event log of an existing Tetragon](./tetragon-install.md#switching-off-the-event-log-of-an-existing-tetragon). Otherwise a tracing policy that watches `/var/log` makes Tetragon drop real events
- **On OpenShift, re-apply `deploy/audit-forwarder.yaml`**: since v0.94.16 it passes each forwarder pod its node's name. Without it, Event Sources shows a forwarder under its pod name

A cluster that uses Cilium must have `hubble.metrics.enableNetworkPolicyCorrelation` enabled for the Network Topology to name the policy that denied a connection. Where it is not enabled yet, add it as described in [A Cluster That Already Has Cilium](./cilium-install.md#a-cluster-that-already-has-cilium).

- **The Network Topology can show the past**, see [Network Topology](../features/network-topology.md#looking-at-the-past). The history starts with the upgrade and is kept in `topology-history/` in the data directory: with the default `emptyDir` it is lost when the pod is replaced, every later upgrade included, so keeping days of it needs a [PersistentVolume](./persistent-storage.md)
- **Templates come in three kinds** (Tracing Policy, Admission Policy, Network Policy). The page is named Templates instead of Policy Templates and sits above Quarantine in the sidebar. Existing custom templates are filed by the `kind` of their YAML and need no change
- **A role's permission over Templates follows each kind of policy**: before, Templates went with Tracing Policy alone. After the upgrade, a role that views only Network Policy or Admission Policy sees the Templates page too, with the kinds it can view, see [Roles and Permissions](../features/roles.md)
- The search box of Vulnerabilities takes a vulnerability's ID
- **The Network Topology filters by direction and tells internal networks apart**: there is a new **Traffic** menu and a new **Settings → Internal Networks** page, see [Internal Networks](../features/internal-networks.md). The list is empty by default
- **The built-in DNS Visibility template** makes the Network Topology of a Cilium cluster show the names DNS lookups asked for, see [What a DNS Lookup Shows](../features/network-topology.md#what-a-dns-lookup-shows)
- **The past no longer draws every deleted pod by default**, only those a connection was refused to or from. `Show deleted and completed pods` in the View menu draws the rest. A pod that ran to an end and has not been deleted is marked **Completed**
- **The first card on the Overview is Event Sources instead of Tetragon Agents**, counting every source that is delivering, see [Dashboard](../features/dashboard.md#statistics-cards)
- **A port in a connection's detail carries its protocol** (`53/UDP`, for example). A topology history recorded before v0.94.12 has the port number alone
- **A connection nobody answered is no longer drawn on a Cilium cluster either**, see [Viewing the Topology Graph](../features/network-topology.md#viewing-the-topology-graph)
- **Vulnerabilities shows why an image scan failed.** A cluster whose Trivy Operator is not in `sentinel-system` needs an additional grant, see [Trivy Operator in Another Namespace](./trivy-operator.md#trivy-operator-in-another-namespace)
- **The registry type is checked**: when a registry is saved or tested, a type that does not match what the registry is gets refused. An existing registry with the wrong type has to be changed to the right one the next time it is saved, see [Registry Scanning](../features/registry-scanning.md)
- **Event Sources shows lost events**: how many each source lost and when, and the audit log of each node on OpenShift, see [Lost Events](../features/namespace-view.md#lost-events)
- **Alerts and Syslog show how many messages were not delivered** (**N not delivered**)
- **The Monitor All File Access template leaves out Tetragon's own writes.** A policy made from the old template needs the exclusion added or has to be made again, see [Records Tetragon's own log](../features/tracing-policy.md#records-tetragons-own-log)
- **K8s Sentinel reads its container's memory limit** and sets the Go runtime's memory limit to nine tenths of it. Set the environment variable `GOMEMLIMIT` only to override that
- **Admission Policy has five more rule types** (Capabilities, Read-only Filesystem and Seccomp, Host Ports, Service Account, Service Exposure), see [Admission Policy](../features/admission-policy.md#supported-rule-types). Existing policies are not touched
- **The Admission Policy form no longer takes a rule left half filled or rules that contradict each other**, and a binding cannot have both **Deny** and **Warn**. A Resource Limits policy made before with CPU only required and a memory maximum (or the other way round) keeps working and opens in the YAML editor on `Edit`
- **Alert and syslog rules are checked by the server**: each needs at least one event type and one severity, and a valid webhook URL or syslog host, port and protocol. A rule saved earlier without these has to be edited before it can be switched on or off, see [Alerts](../features/alerts.md) and [Syslog](../features/syslog.md)
- **An admission policy that a binding still uses cannot be deleted**; delete the binding first
- **A tracing policy with no conditions cannot be switched to Protect**, see [Execution Mode](../features/execution-mode.md)
- **Every account can change its own password** at the top right of the page, see [User Management](../features/users.md#changing-your-own-password)
- **A custom template's name, tags and description can be edited**, see [Editing a Custom Template](../features/templates.md#editing-a-custom-template)
- **A node Hubble Relay cannot reach is named** on the Dashboard, Event Sources and Network Topology. Nodes with a firewall must open TCP 4244, see [Open the Ports Between the Nodes](./cilium-install.md#open-the-ports-between-the-nodes)
- **Quarantine says whether it is in force yet** (Isolating, Isolated, Not isolated)
- **K8s Sentinel can be opened through Rancher or the Kubernetes API server's service proxy**, and a failed sign-in says what happened, see [Sign In to K8s Sentinel](../login.md)
- **A pod's connection to outside the cluster is drawn once on Network Topology**, no longer a second time from its node
- With the default `emptyDir`, an upgrade replaces the pod and resets accounts, events, the topology history and the Internal Networks list

After re-applying `deploy/sentinel.yaml`, restart K8s Sentinel. When upgrading from a release before v0.93, also make sure Tetragon, Cilium (Hubble Relay) and Trivy Operator are set up as the pages of this chapter describe. For the upgrade notes of another release, switch to that version's docs with the version menu at the top of the page.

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
