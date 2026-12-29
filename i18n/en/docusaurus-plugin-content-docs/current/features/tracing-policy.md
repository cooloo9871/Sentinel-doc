---
id: tracing-policy
title: TracingPolicy Management
sidebar_position: 2
---

# TracingPolicy Management

## About This Page

TracingPolicy is a Custom Resource Definition (CRD) defined by Cilium/Tetragon that describes security rules to apply to Pods. K8s Sentinel provides full lifecycle management for TracingPolicies, supporting two scopes:

- **Cluster-scoped**: Applies to all Pods across the entire cluster
- **Namespace-scoped** (TracingPolicyNamespaced): Applies only to Pods within a specified Namespace

---

## Viewing the Policy List

Navigate to the **"TracingPolicy"** page to see all created Policies listed in a table.

![TracingPolicy list page](/img/features/policy/list.png)

**Toolbar:**

| Element | Description |
|---|---|
| **Search by name...** | Enter a keyword to instantly filter policies by name |
| **All namespaces** | Filter by Namespace (only applies to Namespace-scoped policies) |
| **Refresh** | Re-query the latest policy list |
| **+ New Policy / + New YAML** | Create a new policy with the form editor or the YAML editor |
| **+ Image Lockdown** | Choose a workload whose containers may then run only the executables their images came with, see [Image Lockdown](./image-lockdown.md) |

**Table columns:**

| Column | Description |
|---|---|
| **Name** | The resource name of the TracingPolicy. A long name is cut short, with the full name on hover. A policy Tetragon did not load is marked **Not active** beside its name, see [Not active](#not-active) below. An Image Lockdown policy may be marked **New image blocked, set to Monitoring**, see [New Image Blocked](./image-lockdown.md#new-image-blocked). A policy that records Tetragon's own log is marked **Records Tetragon's own log**, see [Records Tetragon's own log](#records-tetragons-own-log) |
| **Scope** | Scope: `cluster` (cluster-level) or `namespaced` (Namespace-level) |
| **Mode** | Execution mode dropdown - click to switch between `Monitoring` and `Protect` directly in the list |
| **Namespace** | The Namespace a Namespace-scoped Policy belongs to; blank for Cluster-scoped |
| **Created By** | The user account that created this Policy; policies created with `kubectl apply` show `k8s-apply` |
| **Created Time** | The creation timestamp of the Policy |
| **Actions** | `Edit` and `Delete`. A policy made by [Image Lockdown](./image-lockdown.md) shows `View` and opens read-only |

:::note[How Edit opens]
- **Policies created in K8s Sentinel**: open in the form editor when the form can represent them, otherwise in the YAML editor
- **Policies applied with `kubectl`** (Created By is `k8s-apply`): always open directly in the **YAML editor**, showing the YAML as its author wrote it - a save from the form would rewrite field order, quoting and comments, leaving the file in git no longer matching the cluster
:::

:::tip
**Mode can be switched inline**: click the dropdown in the Mode column of the list to switch between Monitoring and Protect. The Tetragon Agent applies it within seconds, without opening the edit page.
:::

A policy in Protect is out of effect for about a second on every node while it is edited or switched. For the steps that leave no gap, see [Changing a Protected Workload Without a Gap](./protected-workload-changes.md).

---

## Creating a New Policy

K8s Sentinel offers two ways to write a policy yourself (for one with nothing to fill in, see [Image Lockdown](./image-lockdown.md)):

- **"+ New Policy"**: the graphical form editor, with the rules on the left and a live **Generated YAML** preview on the right (see [Form Editor](./form-editor.md))
- **"+ New YAML"**: a full-screen YAML editor for writing a complete TracingPolicy manifest (see [YAML Editor](./yaml-editor.md))

![Create Policy form](/img/features/policy/create.png)

Common settings:

- **Policy Name** (required): Resource name of the TracingPolicy; must follow Kubernetes naming conventions (lowercase letters, numbers, and hyphens)
- **Namespace**: Select the target Namespace to create a `TracingPolicyNamespaced`, or choose **cluster-wide** to create a cluster-scoped `TracingPolicy`
- **Mode** (top-right dropdown): Select the initial execution mode. Create a new policy in `Monitoring`, and switch to `Protect` once nothing is flagged by mistake

Click **"Apply"** when done.

**How it works:** K8s Sentinel automatically generates the corresponding TracingPolicy or TracingPolicyNamespaced YAML from the form data and creates the resource in the cluster via the Kubernetes API Server. The Tetragon Agent applies the new policy within seconds. A create answers as soon as the resource is written and does not wait for Tetragon. After a save the list shows the policy at once and reads again by itself about five seconds later; a policy Tetragon did not load is then marked **Not active** by the list itself, without a reload of the page.

:::note
- Creating a policy under a name that already exists is refused instead of replacing the existing policy
- A policy the form cannot fully represent opens in the YAML editor, so no field is lost on save
:::

---

## Not active

A policy that exists in the cluster is not thereby loaded by Tetragon. When Tetragon fails to load a policy on any node, the list marks it with a red **Not active** beside its name, with Tetragon's reason on hover. Such a policy exists and **does nothing**.

![The Tracing Policy list with a red Not active beside the name of one policy](/img/features/policy/not-active.png)

| State | What the list shows |
|---|---|
| The policy is in force | No mark |
| Tetragon failed to load it on any node | **Not active** |
| The state is not known yet: the Tetragon of a node is still loading it, or has not been asked since the policy changed | No mark |

The list shows a state only once Tetragon is known to have taken the policy as it is stored now.

### The list reads again by itself

The list does not wait for Tetragon, which takes seconds to load a policy on some nodes.

| Item | Behaviour |
|---|---|
| After a save, a delete or a mode switch | The list shows the result at once and reads again by itself about five seconds later. **Not active** appears without a reload of the page and without "**Refresh**" |
| Several policies changed together | Tetragon loads one policy at a time. The list goes on reading, less and less often, for up to five minutes |
| `GET /api/policies` | A policy whose state is not known yet carries `"pending": true`. A policy that failed to load carries `inactive`, with the reason Tetragon gave |

### At most 127 Tracing Policies in a cluster

Tetragon holds 128 policies on a node, one of which it keeps for itself, and loads every policy on every node. A cluster therefore holds **at most 127 Tracing Policies**, counted over every kind together: policies written by hand, policies made from Behavior Discovery and each [Image Lockdown](./image-lockdown.md).

A policy past the limit is still created, does nothing, and is marked **Not active** in the list.

:::caution[Deleting other policies does not bring it to life]
A policy that failed to load for want of room is not loaded again when room is made. **Delete it and create it again.**
:::

The limit is fixed in Tetragon ([cilium/tetragon#4191](https://github.com/cilium/tetragon/issues/4191)) and was measured on Tetragon 1.8.0.

---

## Records Tetragon's own log

By default Tetragon writes every event to a log under `/var/log/tetragon/`. A policy that watches writes under `/var/log` records that write as a new event, which is written to the log in turn, so events never stop and real ones are dropped. The list marks a policy caught at it **Records Tetragon's own log** beside its name.

When the mark appears, do one of the following:

- Switch off Tetragon's event log, see [Switching off the event log of an existing Tetragon](../installation/tetragon-install.md#switching-off-the-event-log-of-an-existing-tetragon). A Tetragon the installers install since v0.94.15 has it off
- Exclude `/usr/bin/tetragon` in the policy:

  ```yaml
      matchBinaries:
      - operator: "NotIn"
        values:
        - "/usr/bin/tetragon"
  ```

The built-in **Monitor All File Access** template has this exclusion since v0.94.15. A policy made from the old template is not updated: add the exclusion, or make the policy again from the template.

---

## Setting Everything Back to Monitoring

Protect is turned on one policy at a time, in the **Mode** column of the list.

While any policy is in Protect, the list shows a **Set all to Monitoring** button at the top right, which stops every policy blocking at once.

![Set all to Monitoring confirmation dialog](/img/features/mode/set-all-monitoring.png)

See [Execution Mode](./execution-mode.md).
