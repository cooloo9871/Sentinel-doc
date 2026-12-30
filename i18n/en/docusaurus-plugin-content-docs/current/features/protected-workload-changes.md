---
id: protected-workload-changes
title: Changing a Protected Workload Without a Gap
sidebar_position: 8
---

# Changing a Protected Workload Without a Gap

This page shows how to edit a policy, roll out a new version, change labels and containers, and maintain nodes for a workload that a Tracing Policy in Protect already protects, without the protection stopping.

The steps follow from two facts:

- **Editing a policy directly takes it out of effect for a moment.** Tetragon applies a change by unloading the old policy and then loading the new one. Each "**Apply**" and each switch of **Mode** leaves that policy out of effect for about a second on every node: nothing is blocked and no event is produced. Adding or deleting a policy does not disturb the other policies
- **A process has to be on every whitelist that selects its pod.** When several policies select one pod, a process that any one of them does not allow is killed

Network Policy needs none of this: while a Network Policy is added or edited, connections that are allowed are not interrupted.

---

## Editing a Policy That Is in Protect

To change the rules (Process Rules, File Rules) or to switch the Mode, first create a temporary policy that holds the result of the change, then change the original. During the second in which the original reloads, the temporary policy stays in effect.

1. On the "**Tracing Policy**" page click "**+ New Policy**" and create the temporary policy:

   | Field | Content |
   |---|---|
   | **Policy Name** | A name not in use, for example `<original policy name>-temp` |
   | **Namespace**, **Pod Selector**, **Containers** | The same as the original |
   | **Process Rules**, **File Rules** | What the policy is to hold **after the change** |
   | **Mode** (top right of the page) | The mode after the change. A new form starts in `Monitoring` |

   Click "**Apply**".

2. Check that Tetragon on every node has loaded the temporary policy:

   ```bash
   for pod in $(kubectl -n sentinel-system get pods -l app.kubernetes.io/name=tetragon -o name); do
     echo "$pod"
     kubectl -n sentinel-system exec "$pod" -c tetragon -- tetra tracingpolicy list
   done
   ```

   The output of every node must list the temporary policy with `STATE` `enabled`. Note the `ID` of the original policy as well, for step 4:

   ```text
   pod/tetragon-gjg8w
   ID   NAME             DOMAIN   STATE     FILTERID   NAMESPACE   SENSORS          KERNELMEMORY   MODE      NPOST   NENFORCE   NMONITOR
   3    web-allow        k8s      enabled   3          shop        generic_kprobe   874.02 kB      enforce   37      37         0
   4    web-allow-temp   k8s      enabled   4          shop        generic_kprobe   874.02 kB      enforce   0       0          0
   ```

   In the `MODE` column `enforce` is Protect and `monitor_only` is Monitoring.

3. Change the original policy:
   - To change the rules: click "**Edit**" on the original, make its content the same as the temporary policy, and click "**Apply**"
   - To switch the mode only: choose the mode in the **Mode** column of the list and click "**Switch to Protect**" or "**Switch to Monitoring**" in the dialog

4. Run the command of step 2 again. On every node the original policy must have `STATE` `enabled` and an `ID` different from the one noted in step 2, which shows that the new content is loaded.

5. Click "**Delete**" on the temporary policy and confirm. Run the command of step 2 once more and check that no node lists it.

Where Tetragon is in another namespace, put that namespace in place of `sentinel-system` in the command. A policy the list marks **Not active** has not been loaded. The mark appears by itself after a save, without "**Refresh**", see [Not active](./tracing-policy.md#not-active).

The parts of a change take effect at different steps:

| Change | Takes effect |
|---|---|
| Tightening: a path removed from a whitelist, a program added to a blacklist, Monitoring to Protect | At step 1, once the temporary policy is loaded |
| Loosening: a path added to a whitelist, a program removed from a blacklist, Protect to Monitoring | At step 3, when the original reloads |

### A Policy That Opens in the YAML Editor

When "**Edit**" opens the original in the [YAML Editor](./yaml-editor.md), step 1 becomes: click "**+ New YAML**", paste the YAML the policy is to have after the change, and set `metadata.name` to the temporary name. In YAML the mode is the `action`: `Sigkill` is Protect and `Post` is Monitoring. The other steps are the same.

---

## Rolling Out a Version That Runs Different Programs

When the new version runs programs that are not on the whitelist, those programs are killed in the new pods. Add the new paths to the whitelist before the rollout.

1. **Find the paths of the new version.** Run the new version in a test environment, open the [Behavior Discovery](./behavior-discovery.md) page and read the process list on the workload's card (hover for the full path). The paths that are not on the present whitelist are the ones to add.

2. **Add the new paths to the whitelist.** Follow [Editing a Policy That Is in Protect](#editing-a-policy-that-is-in-protect); the whitelist of the temporary policy is the paths of the old version plus the paths of the new one.

3. **Set `minReadySeconds` and `maxUnavailable` on the Deployment:**

   ```yaml
   spec:
     minReadySeconds: 10
     strategy:
       rollingUpdate:
         maxUnavailable: 0
   ```

   Tetragon puts a new container under a policy a moment after it starts, so a new pod that runs a program missing from the whitelist becomes Ready first, and the program is killed one to three seconds after the start. Without `minReadySeconds` the Deployment counts that pod as available, `kubectl rollout status` reports success, the old pods are deleted, the new pods restart over and over, and the service is down. With `minReadySeconds: 10` the old pods stay and keep serving, and the rollout does not complete.

4. **Roll out the new version and wait for it to complete:**

   ```bash
   kubectl -n <namespace> rollout status deployment/<name>
   ```

   When the rollout does not complete, "**Events → Security Events**" lists the programs killed in the new pods. The Tracing Policy list shows no mark.

   The paths of the old version are still on the whitelist, so the old version can be brought back:

   ```bash
   kubectl -n <namespace> rollout undo deployment/<name>
   ```

5. **Once going back to the old version is no longer wanted, remove the old paths.** Follow [Editing a Policy That Is in Protect](#editing-a-policy-that-is-in-protect) again; the whitelist of the temporary policy holds only the paths of the new version.

A policy selects pods by label, not by Deployment. The steps are the same for a canary Deployment whose pods carry the labels the policy selects: step 2 comes before the canary is rolled out, and step 5 after every pod runs the new version.

---

## Moving an Image Lockdown Workload to an Image With New Files

[Image Lockdown](./image-lockdown.md) reads its list again only after a container of the new image is running. When the new image runs files the old one did not have as soon as it starts, let a whitelist made by hand take over the protection before the lock leaves Protect.

1. **Create the whitelist by hand.** On the "**Tracing Policy**" page click "**+ New Policy**":

   | Field | Content |
   |---|---|
   | **Policy Name** | A name not in use, for example `<workload name>-rollout` |
   | **Namespace** | The namespace of the workload |
   | **Pod Selector** | The labels of the workload's selector |
   | **Containers** | The containers of the workload |
   | **Process Rules** | `Whitelist`, listing the paths that the old and the new version run. Get the paths as in step 1 of [Rolling Out a Version That Runs Different Programs](#rolling-out-a-version-that-runs-different-programs) |
   | **Mode** (top right of the page) | `Protect` |

   Click "**Apply**", and check that every node has loaded it with the command in step 2 of [Editing a Policy That Is in Protect](#editing-a-policy-that-is-in-protect).

2. **Set the lock to Monitoring.** In the list, choose `Monitoring` in the **Mode** column of `image-lock-<workload name>`.

3. **Roll out the new image and wait for it to complete:**

   ```bash
   kubectl -n <namespace> rollout status deployment/<name>
   ```

4. **Wait until K8s Sentinel has read the list again.** The lock's policy records in an annotation which images its list was read from:

   ```bash
   kubectl -n <namespace> get tracingpolicynamespaced image-lock-<name> \
     -o jsonpath='{.metadata.annotations.sentinel\.io/image-lock-built-from}{"\n"}'
   ```

   The list has been read again when the output names the digest of the new image. This command shows the digests of the running pods:

   ```bash
   kubectl -n <namespace> get pods -l <label> \
     -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.containerStatuses[*].imageID}{"\n"}{end}'
   ```

5. **Set the lock back to Protect**, and check with the same command as in step 1 that on every node `image-lock-<name>` has `STATE` `enabled` and `MODE` `enforce`.

6. **Delete the whitelist created in step 1.**

A whitelist matches the path a program was started with; Image Lockdown matches the file itself. In an image whose commands are all links to one file (an image based on busybox, for example), the whitelist has to list the paths of the commands (`/bin/sh`), not the file the links point to. Behavior Discovery lists the paths programs were started with.

---

## Before Changing Labels or Container Names, or Adding a Container

A policy selects what it governs by the labels under **Pod Selector** and the container names under **Containers**. Once a workload changes either, the policy no longer selects the new pods or containers and the protection ends, and K8s Sentinel **does not say so**: the Tracing Policy list still shows `Protect`, with no mark.

| Change | Result when nothing is done first |
|---|---|
| A pod label is changed, and the policy's Pod Selector uses that label | The new pods are not protected by this policy at all |
| A container is renamed, and the policy's Containers name the old name | The new pods are not protected by this policy at all |
| A sidecar or an init container is added, and the policy's Containers name other containers | The added container is not protected by this policy |
| A sidecar or an init container is added, and the policy's Containers read `All containers` | The added container is checked against the same whitelist, and its programs are killed when they are not on it |

Before the change:

1. **Check what the policy selects now.** Click "**Edit**" on the policy. Under Pod Selector the form lists the pods selected, for example `Selects 2 pods in shop: web-567797d7b6-bjs5c, web-567797d7b6-w7x4t`. The Containers section lists the containers named, or reads `All containers` when none is named.

2. **Give the new pods and containers a policy before they are rolled out:**

   | Change | Before the rollout |
   |---|---|
   | A label is changed | Create another policy with the same rules and Mode, whose Pod Selector uses the new label |
   | A container is renamed, or a container is added and the policy names containers | Create another policy that selects the new container name, with rules for the programs that container runs and the same Mode |
   | A container is added and the policy reads `All containers` | Add the paths the new container runs to the whitelist, following [Editing a Policy That Is in Protect](#editing-a-policy-that-is-in-protect) |

   The Containers list of the form offers only the containers of the pods selected at present. To create a policy for a container name that does not exist yet, click "**+ New YAML**", paste the YAML of the original policy, change `metadata.name`, and set the value of `containerSelector` to the new container name:

   ```yaml
     containerSelector:
       matchExpressions:
       - key: name
         operator: In
         values:
         - <new container name>
   ```

   Check that every node has loaded the new policy with the command in step 2 of [Editing a Policy That Is in Protect](#editing-a-policy-that-is-in-protect).

3. **Roll out the change.**

4. **Check that the new pods are selected.** Click "**Edit**" on the new policy; the new pods must be listed under Pod Selector.

5. **Once every old pod has been replaced, delete the original policy that no longer selects anything.** After a label change, the original policy shows `Selects no pods in <namespace> right now. A typo in a label selects nothing, silently.` under Pod Selector.

---

## Adding or Restarting a Node

A pod that starts on a node before Tetragon there is ready and has loaded the policies is not protected until Tetragon is ready. When a node joins the cluster or a node is restarted, keep to this order:

1. Stop the node from taking new pods. For a new node, do this as soon as it has joined; for a node that is to be restarted, before the restart:

   ```bash
   kubectl cordon <node>
   ```

2. Wait until Tetragon on that node is ready:

   ```bash
   kubectl -n sentinel-system rollout status daemonset/tetragon
   kubectl -n sentinel-system get pods -l app.kubernetes.io/name=tetragon -o wide \
     --field-selector spec.nodeName=<node>
   ```

3. Check that Tetragon on that node has loaded the policies (every policy has `STATE` `enabled`):

   ```bash
   kubectl -n sentinel-system exec <tetragon pod of that node> -c tetragon -- tetra tracingpolicy list
   ```

4. Let the node take pods again:

   ```bash
   kubectl uncordon <node>
   ```

`kubectl cordon` holds back only pods scheduled to the node afterwards. Pods of a DaemonSet, pods with `nodeName` set, and containers restarted in place are not held back.

### Restarting Tetragon

While Tetragon restarts, every policy on that node is out of effect for four to five seconds, Process Rules and File Rules alike. When Tetragon is back it loads every policy again by itself; nothing has to be done by hand.

```bash
kubectl -n sentinel-system rollout restart daemonset/tetragon
kubectl -n sentinel-system rollout status daemonset/tetragon
```

The DaemonSet restarts one node at a time and moves to the next only when the one before is done, so two nodes are never without protection at the same time.

Tetragon blocks again as soon as it is back. K8s Sentinel watches the Tetragon Pods and connects to a new one as soon as it is Running: nothing has to be done by hand, and there is nothing to wait for.

What is blocked while K8s Sentinel is not reading the node does not appear in Security Events and cannot be filled in. That time does not have to be worked out:

- "**Events → Security Events**" has a row for each period of a second or more, where it happened in time, for example `demo-worker · not recorded · 2026/12/30 08:36:02 – 08:36:07 · 5 s`, see [Time that was not recorded](./notifications.md#time-that-was-not-recorded)
- Under "**Cluster → Event Sources**" the node's card reads **Reconnecting** while the connection is made again, and shows the last period as **Not recorded**

---

## Keeping a Quarantined Pod Before a Rollout

A [Quarantine](./quarantine.md) is recorded on the pod, not on the workload. When a Deployment rolls out, a quarantined pod that is not kept is deleted together with the other old pods, the evidence in its containers is gone, and the pod that replaces it is not quarantined.

The pod's label does not have to be changed by hand:

- When a pod is quarantined, "**Keep through rollouts**" in the confirmation dialog is ticked. A pod quarantined that way has been taken out of its Deployment already
- For a pod that is quarantined and not kept, open "**Policies → Quarantine**" before the rollout and click "**Keep**" on its row. Roll out once its **Kept** column reads `Yes`

A kept pod:

- No longer belongs to the Deployment's ReplicaSet, so neither a rollout, a rollback nor a change of the replica count deletes it
- Keeps its other labels, so the Tracing Policies that select it stay in effect, and so does the quarantine
- Is replaced in the Deployment by a new pod at once, and the replica count stays the same

Only a pod of a Deployment can be kept. A kept pod is still lost when its node is drained or lost or when it is evicted, and the Service and a PodDisruptionBudget still count it, see [Quarantine Reference](./quarantine-reference.md).

Delete the pod when the investigation is finished:

```bash
kubectl -n <namespace> delete pod <pod-name>
```
