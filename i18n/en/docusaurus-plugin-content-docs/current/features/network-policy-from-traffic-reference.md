---
id: network-policy-from-traffic-reference
title: Network Policy from Traffic Reference
---

# Network Policy from Traffic Reference

The steps of "**Policies → Network Policy → + From Traffic**", how peers are written, the marks on the rows, how the answers of the preview are decided, and the limits. For the procedure, see [Making a Network Policy from Traffic](./network-policy-from-traffic.md).

## Conditions

| Item | Content |
|---|---|
| Source of the flows | Cilium with Hubble. On a cluster whose flows come from the flow agents, the button is shown disabled as "**+ From Traffic (Cilium not installed)**" and the API answers `422` |
| Permission | Manage on Network |
| An account limited to some namespaces | Proposes rules for workloads in those namespaces only, and does not see the peers, labels and policies of other namespaces |
| Workload | A Deployment, StatefulSet or DaemonSet |
| Source of the data | [The connection history of Network Topology](./network-topology-reference.md#the-past) |

## Steps

| Step | Content |
|---|---|
| **1 Workload** | The namespace, the workload and the period (`Last 24 hours`, `Last 3 days`, `Last 7 days`). The page shows what was recorded for each hour of the period, the other workloads the policy would select as well, and the Cilium and Native policies already applied to this workload |
| **2 Rules** | One row for each peer and port, with the count, the days it was seen, when it was first and last seen, and whether it is ticked |
| **3 Preview** | What the ticked rules do to every connection of the period |
| **4 Policy** | The existing Network Policy form, filled in. Nothing changes in the cluster before "**Apply**". Apply is written to the Audit Log like any other policy |

## The Policy That Is Made

| Item | Content |
|---|---|
| Name | `<workload>-from-traffic` |
| Number | One. No existing policy is changed or deleted |
| Kind | A Cilium policy. When every ticked row can be written as Native, Native can be chosen in the Rules step |
| Pods selected | The selector of the workload. When the selector also selects the Pods of other workloads (`app=api` and a canary with `app=api, track=canary`), step 1 lists those workloads under **Also Selected**, every later step repeats them, and their traffic is read with that of this workload |
| Annotation | `sentinel.io/from-traffic`, whose value is the period the rules were proposed from |
| Where the labels come from | The workload object, not one Pod, so labels such as `pod-template-hash` are not written |

## How Peers Are Written

| Peer that was seen | Cilium | Native |
|---|---|---|
| The Pods of a workload | The labels of that workload's selector, with the namespace when it is in another namespace | The same, written as `podSelector` and `namespaceSelector` |
| DNS to the cluster's DNS Pods | Port 53, UDP and TCP in one rule | The same |
| The API server | Entity `kube-apiserver` | Cannot be written |
| The node of the Pod, other nodes | Entities `host`, `remote-node` | Cannot be written |
| Outside the cluster, coming in through a node (NodePort, LoadBalancer) | Entity `world` | `0.0.0.0/0`, shown on the row |
| Outside the cluster, by address | That address | That address |
| An address on the pod network that is not a Pod K8s Sentinel knows | No rule, marked **Unknown identity** | The same |
| A port of 32768 and above that a container of the Pod declares, or that is the `targetPort` of a Service (by number or by name) | That port | That port |
| A port of 32768 and above that nothing declares | Recorded as `dynamic`, so the rule has no port: **Any port**, not ticked | The same |
| Pods in a namespace the account does not see | One row **Other namespaces**, without names, labels or addresses: entity `cluster`, not ticked | Any peer, not ticked |

- External destinations are addresses. There is no FQDN rule in this release
- ICMP and the probes of the kubelet get no rule
- A peer whose workload is gone, or that has no label that lasts, gets a row and no rule

## Marks of the Rules Step

| Mark | Meaning | Ticked |
|---|---|---|
| **Also `<workload>`** | The labels of this row also match another workload that was not seen, and the rule lets it in as well (`app=db` and an admin Pod with `app=db, role=admin`) | Ticked |
| **Denied** (red) | A policy denied it the last time it was seen. Names every policy that still denies it and existed at that time | Not ticked |
| **Denied `<time>`** (amber) | It was denied and got through afterwards | Ticked only once it has been getting through for a full hour after the denial |
| **First seen `<time>`** | The history is longer than two days, and this connection was first seen in the last 24 hours. The whole history is asked, whatever the chosen period | Not ticked |
| **`n` of `m` hours** | A connection that is rarely seen | Ticked |
| **Cilium only** | A peer that only a Cilium policy can write (entities such as `host` and `kube-apiserver`) | By the other conditions |
| **Any peer** | The rule is wider than the peers that were seen | Not ticked |
| **Owner unknown** | The peer is a Pod that belongs to no workload; no rule | Not ticked |
| **Gone** | The workload of the peer no longer exists; no rule | Not ticked |
| **Unknown identity** | An address on the pod network that is not a known Pod; no rule | Not ticked |

A row whose Port column says **Any port** has no port and is not ticked. The preview and the form say **Any port** as well.

## Answers of the Preview

The preview judges every connection with all the ticked rules of the same direction. A connection whose own row is not ticked and that another, wider ticked rule covers (`0.0.0.0/0`, an entity, a rule without a port) is not listed as blocked.

| Answer | Condition |
|---|---|
| **Stays Allowed** | A ticked rule allows it, and K8s Sentinel can confirm that the present policies and labels let it through at both ends |
| **Would Be Blocked** | The new policy governs the direction of the connection and no ticked rule covers it. A direction with one rule becomes default deny for every other connection, even when no policy governed the direction before |
| **Blocked Today, Stays Blocked** | A policy denies it now |
| **Not Known** | Everything else, with the reason on the row |

- **Would Be Blocked** counts the new policy only and does not consider existing policies that allow. A connection an existing policy still allows may be listed here and still get through after the policy is applied. It misses no connection that would be blocked
- The preview speaks for the recorded hours only. Hours with no record and hours with a partial one (an hour that reached the limit of 50,000 records, and an hour written by v0.98.0) are shown as **Hours not recorded** above the list
- In the form, the numbers of the preview stay above the form until a rule is changed. After that it shows **Edited since preview**

### Reasons for Not Known

| Reason on the row | Meaning |
|---|---|
| **`<policy>` denies it** | An existing policy denies the connection |
| **`<policy>` does not allow it** | An existing policy governs the direction and does not allow the connection |
| **may deny it**, **may not allow it** | An existing policy has a rule K8s Sentinel cannot judge |
| **`<policy>` was rejected by Cilium** | Cilium rejected the policy after a change |
| **`<policy>` is not checked yet** | The policy changed in the last minute and Cilium has not marked the result |
| **Peer not running** | The peer has no running Pod now, so it cannot be judged |
| **Peer not known** | The peer cannot be identified |
| **Too many pods to check** | The selected Pods and the Pods at the other end are more than 2,500 pairs |
| **Owner unknown** and the other marks of the Rules step | The row has no rule |
| **A ticked rule may allow it** | A ticked rule may cover it, and K8s Sentinel cannot be sure |

## How Stays Allowed Is Decided

K8s Sentinel reads the present state of the cluster and judges every connection at the selected Pod and at the other end separately. It does not go by when a policy changed.

What is read:

- Every NetworkPolicy, CiliumNetworkPolicy and CiliumClusterwideNetworkPolicy, with `specs`, deny rules and `enableDefaultDeny`
- The labels of the Pods running now and of the workload templates, the labels of their namespaces, and their ServiceAccounts
- Selectors written with labels, `matchExpressions`, `k8s:` and `any:` keys, namespaces, namespace labels and ServiceAccounts; peers written with labels, entities, address blocks and ports

A rule that cannot be judged counts as "may", never as allowed: HTTP, DNS and other layer 7 rules, `toFQDNs`, `toServices`, `toGroups`, named ports, labels from a source other than Kubernetes, node selectors, ICMP rules.

| Mark in step 1 | Meaning |
|---|---|
| **May apply** | The policy selects this workload with a selector K8s Sentinel cannot judge |
| **Rejected by Cilium** | Cilium rejected the policy; the message of Cilium is shown |

A Cilium policy counts only as far as Cilium has accepted it, by the `Valid` condition of the policy:

| State of the policy | How it counts |
|---|---|
| Valid | By its content |
| Rejected, and not changed since it was created | Not counted. Cilium did not load it: its allow rules allow no connection and its deny rules deny none |
| Rejected after a change | Cilium goes on enforcing the version before the change, which cannot be read. Every connection of every Pod in its namespace is Not Known (the whole cluster for a cluster-wide policy), with the reason **was rejected by Cilium** |
| Changed in the last minute and not marked yet, or never marked after a change | The same, with the reason **is not checked yet** |
| Just created and not marked yet | By its content, as "may" |

- When Cilium does not report this condition, the connections a Cilium policy touches are Not Known
- Policies of the node firewall (cluster-wide policies with a `nodeSelector`) are not read. Where there is one, a connection that ends at a node or the API server, or comes in through a node, is Not Known with the reason **`<policy>` may deny it**
- An address rule covers a node or the API server only through the addresses they really have
- Pods are told apart only by the labels policies use, so the replicas of a StatefulSet are judged once

## Limits

| Limit | When it is exceeded |
|---|---|
| Proposals worked out at the same time: 1 | While K8s Sentinel is busy the page tries again by itself for 100 seconds, then shows `Another proposal is being worked out. Try again in a moment.`. The API answers a second request with `429` at once. Changing the workload or the period ends the request under way |
| Time for one proposal: 90 seconds | Shows `This period took too long to read. Choose a shorter period.` (`503`) |
| Peers and ports of one workload in the period: 5,000 rows | Refused (`422`) |
| The record of first sightings: 50,000 connections | Beyond that, a row that is not a new connection may show **First seen**, and that row is not ticked |
| History of each hour: 50,000 records | An hour that reaches the limit counts as partly recorded |

The record of first sightings is kept beside the history in `first-seen.json.gz`: the connection of each port between each two workloads, and the hours it was first and last seen. History that existed before this file was made is read in during the first few minutes, newest hour first.

A policy takes a few seconds to be enforced after it is written, and a port a Pod declares is read within 30 seconds of the Pod's start. A connection in those seconds is judged by what K8s Sentinel has read, not by what the node enforces.

## Known Limits

- A rule K8s Sentinel cannot judge makes a connection Not Known, not Stays Allowed. A workload under a layer 7 or FQDN policy has more Not Known rows than it needs to have. The same holds for peers with no running Pod now, and for connections a host policy may touch
- A deny rule that selects by a label Cilium leaves out of a Pod's identity (`statefulset.kubernetes.io/pod-name`, `pod-index`) is judged as denying, and does not deny in fact
- The Audit Log entry of "**Apply**" does not say that the policy came from traffic. The annotation on the policy does
- An account limited to some namespaces can write DNS only as port 53 to any peer in the cluster
- `policyEnforcementMode: always`, cluster mesh, the audit mode at agent level and IPv6 were not tested upstream
