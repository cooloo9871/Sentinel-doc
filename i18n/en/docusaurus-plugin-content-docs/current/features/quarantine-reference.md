---
id: quarantine-reference
title: Quarantine Reference
---

# Quarantine Reference

"**Keep through rollouts**" of Quarantine, the **Kept** column and "**Keep**" of the Quarantine list, what a kept Pod does, and the API. For the steps, see [Pod Quarantine](./quarantine.md).

## Keep through rollouts

| Item | Detail |
|---|---|
| Where | A checkbox in the Quarantine confirmation dialog, ticked |
| When it is there | The Pod is a Deployment's. For any other Pod there is no checkbox |
| Order | The Pod is quarantined first and kept second. Whatever happens to keeping, the Pod stays quarantined. A Pod that is kept and not quarantined does not occur |
| How a Pod is kept | Its `pod-template-hash` label is set to `quarantined`, and it gets the annotation `sentinel.io/kept-from` with the Deployment's name and the hash it had |
| Permissions | None that is new. `deploy/sentinel.yaml` does not have to be applied again |

```text
pod-template-hash: 7c9d8f6b5  →  quarantined
sentinel.io/kept-from: web/7c9d8f6b5
```

After that:

| What | Result |
|---|---|
| The ReplicaSet | No longer counts the Pod. No rollout, rollback or scale-down deletes it, and deleting the Deployment leaves it |
| The Deployment | Starts **one** replacement at once and is back at its full count. The replacement is a new Pod and is **not quarantined** |
| The Pod's other labels | All stay. The quarantine policy and every Tracing Policy and Network Policy that selected the Pod still do |
| Audit Log | When the Pod is kept, the entry of the quarantine carries `kept: yes`. When keeping was asked for and the Pod is not kept, the entry carries `notKept` and the reason |

## Which Pods can be kept

| Pod | Can it be kept | Dialog |
|---|---|---|
| A Pod of a Deployment | Yes | Has the checkbox |
| A Pod of a StatefulSet | No | No checkbox |
| A Pod of a DaemonSet | No | No checkbox |
| A Pod of a Job | No | No checkbox |
| A bare Pod without an owner | No. No controller deletes it | No checkbox |

A Pod that cannot be kept is quarantined as in v0.99.

## The Quarantine list

| Column or button | Detail |
|---|---|
| **Kept** | `Yes`: kept. `No`: a Deployment's, not kept. `-`: no Deployment's |
| **Keep** | On a row whose **Kept** is `No`, for an account with Manage on Quarantine. Keeps a Pod that is quarantined already, also one quarantined by v0.99 or earlier. It never quarantines a Pod. Who quarantined the Pod and when stay as they were. Recorded in the Audit Log as `Keep quarantined pod` |
| **Release** | Lifts the quarantine and nothing else. A kept Pod stays outside its Deployment until it is deleted. K8s Sentinel deletes no Pod and has no permission to |

A Pod whose `pod-template-hash` was set to `quarantined` by hand reads `Yes` under **Kept**.

Why Release does not put the Pod back: put back, its ReplicaSet would have one Pod too many and delete one at once, possibly a healthy one.

## Why a Pod is not kept

A Pod that cannot be kept is still quarantined. The page says `<pod> is not kept through rollouts: <reason>.` and the Audit Log entry carries the same reason.

| Reason | Meaning |
|---|---|
| `it is not a Deployment's` | The Pod is no Deployment's |
| `it is already being deleted` | The Pod is already being deleted |
| `its ReplicaSet could not be read` | The Pod's ReplicaSet could not be read |
| `it kept changing while Sentinel tried` | The Pod kept changing while K8s Sentinel tried |
| `the cluster refused the change` | The cluster refused the change |
| `it is no longer quarantined` | Only for "**Keep**": the Pod has been released. It is left as it is |

## What a kept Pod outlives

| Event | The kept Pod |
|---|---|
| A rollout of the Deployment (`rollout restart` included) | Stays |
| A rollback (`rollout undo`) | Stays |
| A scale-down, also to 0 | Stays |
| The Deployment is deleted | Stays |
| K8s Sentinel restarts or is upgraded | Stays |
| Release | Stays, outside its Deployment |
| `kubectl drain` | A kept Pod has no owner, so `kubectl drain` refuses a node with one. With `--force` the Pod is deleted |
| The node is lost | Gone |
| An eviction | Gone |
| Its container crashes | The evidence in the container is gone |
| `kubectl delete pod` | Deleted |

To list every kept Pod of the cluster, quarantined or released:

```bash
kubectl get pods -A -l pod-template-hash=quarantined
```

## What still counts a kept Pod

A kept Pod keeps the labels of its Deployment, and its probes still pass.

| What | Behaviour |
|---|---|
| A Service that selects by the Deployment's labels | Still lists it as an endpoint, as it lists any quarantined Pod. Connections sent to it fail. With two serving Pods and one kept Pod, a third of new connections fail |
| A PodDisruptionBudget that selects by those labels | Still counts it as available. With `minAvailable: 2`, two replicas and one kept Pod, a drain may evict one serving Pod |
| An autoscaler that selects by those labels | Still counts it |
| The Deployment | When the replacement cannot start (quota, no room on a node), the Deployment runs one short and says so in its own status |

## API

| API | Detail |
|---|---|
| `POST /api/quarantine` | The body is `namespace` and `pod`. With `"keep": true` the Pod is quarantined and kept, and the answer is `200` with `{"kept": true}`, or `{"kept": false, "notKept": "<reason>"}` for a Pod that is quarantined and not kept. Without `keep` nothing is kept and the answer is `204`, as in v0.99 |
| `POST /api/quarantine` with `"only": "keep"` | Keeps a Pod that is quarantined already and does nothing else. A Pod that cannot be kept, or that has been released, is answered `400` with the reason and left as it is |
| `GET /api/quarantine` | Each Pod has `kept` and `deployment`. A Pod that is no Deployment's has no `kept` |
| `GET /api/quarantine/{namespace}/{pod}` | Answers `{"keepable": true}` or `{"keepable": false}`: whether this Pod can be kept |
| `DELETE /api/quarantine/{namespace}/{pod}` | Lifts the quarantine |

## Known limits

- Only a Pod of a Deployment can be kept
- A kept Pod outlives a rollout, a rollback and a scale-down. It does not outlive a node drain, the loss of its node or an eviction
- The Service, a PodDisruptionBudget and an autoscaler still count a kept Pod
- Upstream did not verify with real Tetragon that a forbidden program is still killed in a kept Pod; it was measured only with the label change made by hand
- Upstream ran this where the quarantine is an `AdminNetworkPolicy`. Keep through rollouts on Cilium and on OpenShift was not verified
