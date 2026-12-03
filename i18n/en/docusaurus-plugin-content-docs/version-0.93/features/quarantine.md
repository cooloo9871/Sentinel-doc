---
id: quarantine
title: Pod Quarantine
sidebar_position: 18
---

# Pod Quarantine

## Overview

Quarantine gives you one-click Pod network isolation for incident response. When a Pod shows suspicious behavior in Security Events, you can isolate it immediately: **the Pod is cut off from the network but keeps running** - its process, memory and open files stay intact for forensic investigation.

---

## How It Works

![Quarantine page](/img/v0.93/features/quarantine/page.png)

Quarantine behaves as follows:

- **All traffic in and out is blocked, except the kubelet's health probes.** Keeping the probes alive is deliberate - without them the Pod would be restarted and replaced by a fresh, uncontained one, destroying the evidence and giving the threat its network back.
- **The state is the Pod's `sentinel.io/quarantine=true` label**, so it survives a K8s Sentinel restart.
- Isolation is enforced by one cluster-wide Cilium policy, **`sentinel-quarantine`**, which selects that label. It is created the first time it is needed. It is read-only in the Network Policy list and cannot be edited from there.
- **On a cluster without Cilium** the policy is an `AdminNetworkPolicy` of the same name, where the cluster serves that API (OVN-Kubernetes on OpenShift does), see [Quarantine Without Cilium](#quarantine-without-cilium) below. With neither, Quarantine is refused and says why.
- **A Pod that is deleted and recreated comes back without the label**, and so without the quarantine. If the threat may return with the recreated workload, combine quarantine with other policies.

---

## Quarantine Without Cilium

On a cluster without Cilium that serves the `AdminNetworkPolicy` API, `sentinel-quarantine` is an `AdminNetworkPolicy` at priority 0, which nothing overrides. It denies the quarantined pod every pod, the cluster's DNS and API server, and addresses outside the cluster, including where a NetworkPolicy allows the traffic. A node is not a pod, so health probes still arrive. Tested on OpenShift 4.22.

A Kubernetes NetworkPolicy would not do: its rules only add up, so a pod that another policy allows traffic to would stay reachable.

Two things differ from Cilium's:

- **A process on another node's host network still reaches the pod**, since the policy can name pods and namespaces but not nodes
- Another `AdminNetworkPolicy` at priority 0 that allows the same traffic leaves the outcome to the CNI. Keep priority 0 for this one

The ClusterRole in `deploy/sentinel.yaml` grants `adminnetworkpolicies` in `policy.networking.k8s.io` (`get`, `create`) for this.

:::note[Pods created directly on OpenShift]
A pod an administrator created directly (not through a Deployment or another controller) may refuse the quarantine label: OpenShift checks a changed pod against the security context constraints its ServiceAccount and K8s Sentinel may use, and such a pod runs under the administrator's.
:::

---

## Quarantining a Pod

There are two ways in: the detail of a Security Event, and a pod on the Network Topology. Quarantining from the "**Notifications → Security Events**" page comes first.

1. Find the security event for the suspicious behavior and click the row to expand its detail panel
2. Click the "**Quarantine this pod**" button at the bottom right of the panel

![Quarantine button in a Security Event detail](/img/v0.93/features/quarantine/event-quarantine.png)

3. A confirmation dialog restates the impact: the Pod loses all network access; the container keeps running, so anything it serves stops

![Quarantine confirmation dialog](/img/v0.93/features/quarantine/confirm-dialog.png)

4. Click "**Quarantine**" to confirm - the Pod is isolated immediately

### Quarantine From the Network Topology

There is no need to wait for a Security Event to name a pod. Click a pod on the [Network Topology](./network-topology.md) and its **Pod Detail** panel offers the same **Quarantine this pod** button: for a pod seen connecting out, or being reached from outside.

![Pod Detail panel on the Network Topology with the Quarantine this pod button](/img/v0.93/features/quarantine/topology-quarantine.png)

- It asks first, naming the namespace and pod
- Once confirmed, the node turns red with a lock at once, and the panel says "This pod is quarantined. Release it from the Quarantine page."
- It needs Manage on Quarantine (the built-in Admin, or a role of your own that has it, see [Roles and Permissions](./roles.md)); external addresses and nodes cannot be quarantined
- An Admin limited to namespaces can quarantine only pods in its own namespaces (see [Limiting an Account to Namespaces](./namespace-access.md))
- Releasing works as before, see the next section

---

## How Soon It Takes Effect

On a cluster without Cilium that quarantines with an `AdminNetworkPolicy` (OVN-Kubernetes), the pod is cut off within a second or two of the label.

**On Cilium it takes between 5 and 35 seconds, a different time on each occasion.** This is Cilium's doing and K8s Sentinel cannot shorten it. A Cilium policy selects pods by *identity*, a number that stands for a set of labels, so a pod given the quarantine label must first be given a new identity. Cilium waits twice on the way:

| Cilium setting | Default | What it waits for |
|---|---|---|
| `identity-max-jitter` | `30s` | After a pod's labels change, a random time up to this before the new identity is worked out. It spreads the load when many pods change labels at once, a relabelled namespace for one |
| `identity-change-grace-period` | `5s` | Before the new identity is used, so that every other node has learnt of it and does not drop the pod's traffic as unknown |

Until both have passed, the pod is labelled and listed as quarantined while its connections still go through. In the Cilium agent's log the wait lies between `Resolving identity labels (non-blocking)` and `Identity of endpoint changed`, and `cilium-dbg endpoint list` shows the endpoint as `waiting-for-identity` for the length of it. Upstream measured 28 and 35 seconds on Cilium 1.19 with the defaults. Release is delayed the same way.

### Shortening the Wait

To shorten it, lower the first of the two. It is the cluster's Cilium configuration, and the agents read it when they start:

```bash
# The random wait before a pod whose labels changed is given its new identity:
# at most 1 second, in place of the default 30
kubectl -n kube-system patch configmap cilium-config --type merge \
  -p '{"data":{"identity-max-jitter":"1s"}}'

# The agents read the ConfigMap at start. Traffic keeps flowing while they
# restart, one node at a time
kubectl -n kube-system rollout restart daemonset/cilium
kubectl -n kube-system rollout status daemonset/cilium
```

Quarantine should then take effect about 5 seconds after the label, the grace period that remains. Upstream worked that figure out from Cilium's source and has not measured it.

- **What it costs**: with little jitter, every pod whose labels change at the same moment asks for its identity at the same moment. On a large cluster, relabelling a namespace with many pods puts that load on the agents and the API server at once. On a small cluster it is not noticeable
- **A Cilium installed with Helm** has the ConfigMap written again on every `helm upgrade`, and a patch made by hand is lost. Set it in the release instead, with the chart's `extraConfig` value: `--set extraConfig.identity-max-jitter=1s` (upstream has not tried this)
- **Leave `identity-change-grace-period` as it is**: shortened, a pod's own traffic can be dropped by nodes that have not yet learnt its new identity, on every label change and not only a quarantine

---

## Viewing and Releasing

Open "**Policies → Quarantine**" to see all currently quarantined Pods, including **who asked and when**. When nothing is quarantined, the page shows "Nothing is quarantined".

Once the investigation is complete, **Release** the Pod from this page (which removes the `sentinel.io/quarantine` label) and it regains normal network connectivity. Because the state lives on the Pod's label, a release also works without the UI:

```bash
kubectl label pod <pod-name> -n <namespace> sentinel.io/quarantine-
```

:::note[Manual only]
Automatic quarantine on a policy violation is **deliberately not provided**: the Tracing Policy form defaults to whitelist mode, where anything *not* listed fires, so one mis-scoped policy could contain an entire Deployment in seconds.
:::

---

:::warning
Quarantine interrupts everything the Pod serves. If the Pod belongs to a multi-replica workload such as a Deployment, the remaining replicas keep serving - isolating a single replica usually does not cause a full outage - but confirm the blast radius before you proceed.
:::

:::tip
Quarantine works best as a "**contain first, investigate second**" move: the Pod's processes and memory stay intact after isolation, so you can safely `kubectl exec` or `kubectl debug` into the container to collect evidence without worrying about further lateral movement.
:::
