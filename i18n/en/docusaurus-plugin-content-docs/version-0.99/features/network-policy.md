---
id: network-policy
title: Network Policy
sidebar_position: 17
---

# Network Policy

## Overview

The Network Policy page manages two families of network policy in one list, and the **Kind** column says which each one is:

| Kind | Resource | Description |
|---|---|---|
| **Cilium** | `CiliumNetworkPolicy`, `CiliumClusterwideNetworkPolicy` | Needs Cilium as the CNI |
| **Native** | Kubernetes' own `NetworkPolicy` (`networking.k8s.io/v1`) | Enforced by whichever CNI the cluster runs. On a cluster without Cilium it is the only kind offered |

Two policies of one name in one namespace, one of each kind, are two policies: each is edited and deleted as itself, and an edit cannot turn one into the other.

This page describes the Cilium form first; what differs for Native is under [Native](#native).

You can define Ingress and Egress network access rules between Pods through a graphical form - no hand-written YAML required. K8s Sentinel automatically generates the corresponding `CiliumNetworkPolicy` resource from the form and applies it to the cluster.

Pod-level network access control belongs to Network Policy, and the TracingPolicy form has no network rules: TracingPolicy focuses on process- and file-level security, while network-level allow/deny rules are managed here.

---

## Viewing the Policy List

Open "**Policies → Network Policy**" to see all existing Network Policies in a table.

![Network Policy list page](/img/features/network-policy/list.png)

**Table columns:**

| Column | Description |
|---|---|
| **Name** | Resource name of the policy |
| **Kind** | `Cilium` or `Native` |
| **Scope** | Shows the namespace for namespaced policies; cluster for cluster-wide policies |
| **Applies to** | The Pod label selector this policy governs (e.g. `app=backend`) |
| **Rules** | Rule count summary: `in N` for N ingress rules, `out N` for N egress rules |
| **Default Deny** | The direction(s) where this policy causes a default deny (`Ingress` / `Egress`); in Whitelist mode, traffic not listed in any rule is rejected |
| **Created By** | The user account that created this policy |
| **Created Time** | Full creation timestamp |
| **Actions** | `Edit` (open the edit page) and `Delete` (with a confirmation dialog). An account without Manage on Network Policy gets `View` instead, which opens the YAML read-only |

"**+ From Traffic**" at the top of the page makes a policy from the connections a workload was seen to make, see [Making a Network Policy from Traffic](./network-policy-from-traffic.md).

The toolbar at the top also provides a "**Search by name...**" box, an "**All namespaces**" filter and, to its right, a kind filter (**All kinds**, **Cilium**, **Native**). The kind filter appears only when both kinds are available on the cluster. Kubernetes NetworkPolicies already in the cluster are listed too.

The `cluster` scope and the Default Deny directions are gray badges: they describe how a policy is set, not something that happened. Red is left for what was actually blocked or has failed.

---

## Creating a Policy (Form)

Click "**+ New Policy**" to open the graphical builder and choose the **Kind** first: `Cilium` or `Native`. The form is on the left, with a live **Generated YAML** preview on the right (the two stack on a narrow window). What follows is the Cilium form.

![New Network Policy form](/img/features/network-policy/new-form.png)

### Basic fields

| Field | Required | Description |
|---|---|---|
| **Name** | ✅ | Policy resource name, must follow Kubernetes naming rules |
| **Scope** | ✅ | `Namespaced` (the selector only matches pods in that namespace, generates `CiliumNetworkPolicy`) or `Cluster-wide` (generates `CiliumClusterwideNetworkPolicy`) |
| **Namespace** | Required when namespaced | The namespace the policy belongs to |
| **Comment** | - | Free-form note to help your team understand the policy's purpose |
| **Applies to** | ✅ | key=value labels selecting the target Pods this policy governs (`endpointSelector`); at least one label is required |

:::tip[Live selector preview]
While editing **Applies to**, the form shows which pods the selector matches **right now** (e.g. `Selects 3 pods in demo: web-1, web-2, db-1`). It turns **red** when the selector matches nothing (usually a label typo) and **amber** when an empty selector is about to govern every pod - catching the most damaging policy mistake before Apply.
:::

### Ingress / Egress rules

The Ingress and Egress sections are configured independently and share the same structure. **A direction with no rules is left out of the policy** (traffic in that direction is unaffected).

**Mode (set per direction):**

| Mode | Description |
|---|---|
| **Whitelist** | Only traffic listed in the rules is allowed; everything else is rejected (creating a default deny for that direction) |
| **Blacklist** | Only traffic listed in the rules is blocked; everything else is allowed |

**Per-rule settings:**

| Field | Description |
|---|---|
| **From / To - kind** | Peer type: `Labels` (select peers by Pod label), `Entity` (a reserved Cilium identity), `IP / CIDR`, or `FQDN` (egress whitelist only) |
| **From / To** | Labels: one or more key=value labels; Entity: choose from `world`, `cluster`, `host`, `remote-node`, `all`, `init`, `health`, `unmanaged`; IP / CIDR: an address or subnet (a bare IP is written as a single-host CIDR); FQDN: a domain name, wildcards supported (`github.com`, `*.github.com`) |
| **Peer namespace** | (Labels only) the namespace the peer Pods live in. **A peer in another namespace has to name it**: a namespaced policy's label selector only matches its own namespace, so allowing egress to CoreDNS in `kube-system` without naming the namespace selects nothing and the traffic is dropped by the whitelist's default deny |
| **Ports** | Optional; click "**+ Add Port**" to add a port and protocol (TCP / UDP). Leave empty for no port restriction |
| **L7 - HTTP rules** | Optional; click "**+ Add HTTP rule**" to filter by HTTP method and path. An HTTP rule requires at least one port. **The L7 fields are disabled under Blacklist**: Cilium deny rules match on L3/L4 only, so "deny POST /admin" has to be expressed as a whitelist of what is allowed |

:::note[FQDN limits and the DNS rule]
- **FQDN exists on the egress allow (whitelist) side only**: Cilium learns a name's addresses from the DNS answers the pod receives, so there is nothing to match on ingress or in a deny rule - the form says so instead of generating a rule that cannot fire.
- When an FQDN peer is used, the **DNS visibility rule** the matching depends on rides along automatically - a whitelist egress section would otherwise block DNS itself and the names would never resolve. It is folded out of the form on read and re-emitted on save; hand-written variants open as YAML rather than being rewritten.
:::

A validation checklist below the form lists anything still missing; the "**Apply**" button is enabled once everything passes. Clicking Apply creates the policy and applies it to the cluster.

### A Whitelist Blocks More Than It Names

:::caution
A whitelist switches that direction to default-deny, **which also drops the kubelet's probes and Cilium's health checks**, so the Pod gets restarted repeatedly.
:::

In Cilium, an allow section switches the selected endpoint to default-deny for that direction. An ingress whitelist permitting only `app=frontend` also drops the kubelet's liveness / readiness probes (they come from the node and match no Pod label) and Cilium's own health checks. Add two Entity rules alongside the one you wanted:

| Rule | Peer | Why |
|---|---|---|
| 1 | Labels `app=frontend` | the traffic you wanted |
| 2 | Entity `host` | kubelet probes |
| 3 | Entity `health` | Cilium health checks |

Traffic denied by a policy becomes a [Security Event](./notifications.md), fires Alerts / Syslog, and shows as a red dashed edge on the [Network Topology](./network-topology.md).

**How it works:** K8s Sentinel generates the `CiliumNetworkPolicy` (or `CiliumClusterwideNetworkPolicy`) YAML from the form and creates the resource through the Kubernetes API Server. The Cilium CNI enforces it in the data plane immediately; L7 HTTP rules are handled by Cilium's Envoy proxy.

---

## Native

With **Native** as the kind the form has the same shape as Cilium's (**Applies to** above the rules of each direction) and is narrower where Kubernetes is:

| Item | Description |
|---|---|
| **Always namespaced** | There is no cluster-wide `NetworkPolicy` |
| **Applies to** | May be left without a label, which selects every pod in the namespace. That is how a namespace-wide default deny is written |
| **Allow rules only** | Kubernetes has no deny rule, so there is no Blacklist and no Mode. A direction with rules permits what they name and drops the rest |
| **A direction with no rules** | Either **Unrestricted** (the direction is left out of the policy) or **Deny all** (named in `policyTypes` with nothing allowed). The form always writes `policyTypes` |
| **Peer** | **Labels** (with an optional **Peer namespace**), an **IP / CIDR**, or **Any**. Labels and a namespace in one rule mean pods with those labels in that namespace; the namespace is written as `kubernetes.io/metadata.name`, the label every namespace carries. **Any** writes a rule with no peer: every source or destination, on the ports given |
| **No Entity, FQDN or L7 HTTP rule** | Those are Cilium's |

- Policies built with the form carry `sentinel.io/builder: "true"`, so **Edit** reopens the form
- Anything the form cannot show opens as YAML: `matchExpressions`, a namespace chosen by other labels, `ipBlock.except`, a named port, a port range, several peers in one rule, or `policyTypes` left out

:::note[What is shown depends on the CNI]
Under Cilium, what a Kubernetes NetworkPolicy drops is a flow like any other: it becomes a [Security Event](./notifications.md) naming the policy, fires alerts, and shows as a red edge in Network Topology. A cluster that already has such policies will start to see their denials. Under another CNI the policies are managed here and enforced there, and K8s Sentinel does not see what they drop.
:::

:::caution[Needs networkpolicies in the ClusterRole]
The ClusterRole in `deploy/sentinel.yaml` grants `networkpolicies` in `networking.k8s.io`. Without it the page still works, shows Cilium policies only, and the Native kind reads **no access**.
:::

---

## Creating a Policy from YAML

Click "**+ New YAML**" to switch to a full-screen YAML editor and write or paste a complete manifest of either kind, Cilium or Native.

Scope is determined by the manifest kind - `CiliumNetworkPolicy` is namespaced, `CiliumClusterwideNetworkPolicy` is not, and `NetworkPolicy` is namespaced. Click "**Apply**" when done.

Creating a policy from YAML under a name that already exists is refused instead of overwriting the existing policy.

:::note[The quarantine policy is read-only in the list]
The `sentinel-quarantine` policy used by [Quarantine](./quarantine.md) appears in the Network Policy list but can only be viewed there, not edited. Otherwise an account that manages Network Policy but not Quarantine could have changed it and put every quarantined pod back on the network while the pages still showed them as quarantined.
:::

---

:::info
Network Policy requires **Cilium** as the cluster CNI. If the cluster was deployed with K8s Sentinel's install script, Cilium is already included.
:::

:::tip
Before writing whitelist rules, check the actual connections between Pods (source, destination and ports) on the "**Network Topology**" page, and write the rules from what it shows. A connection the rules leave out is blocked once the policy is applied, which breaks the service.
:::
