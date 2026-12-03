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

![TracingPolicy list page](/img/v0.83/features/policy/list.png)

**Toolbar:**

| Element | Description |
|---|---|
| **Search by name...** | Enter a keyword to instantly filter policies by name |
| **All namespaces** | Filter by Namespace (only applies to Namespace-scoped policies) |
| **Refresh** | Re-query the latest policy list |
| **+ New Policy / + New YAML** | Create a new policy with the form editor or the YAML editor |
| **+ Lock to Image** | Choose a workload whose containers may then run only the executables their images came with, see [Lock to Image](./image-lockdown.md) |

**Table columns:**

| Column | Description |
|---|---|
| **Name** | The resource name of the TracingPolicy |
| **Scope** | Scope: `cluster` (cluster-level) or `namespaced` (Namespace-level) |
| **Mode** | Execution mode dropdown - click to switch between `Monitoring` and `Protect` directly in the list |
| **Namespace** | The Namespace a Namespace-scoped Policy belongs to; blank for Cluster-scoped |
| **Created By** | The user account that created this Policy; policies created with `kubectl apply` show `k8s-apply` |
| **Created Time** | The creation timestamp of the Policy |
| **Actions** | `Edit` and `Delete`. A policy made by [Lock to Image](./image-lockdown.md) shows `View` and opens read-only |

:::note[How Edit opens]
- **Policies created in K8s Sentinel**: open in the form editor when the form can represent them, otherwise in the YAML editor
- **Policies applied with `kubectl`** (Created By is `k8s-apply`): always open directly in the **YAML editor**, showing the YAML as its author wrote it - a save from the form would rewrite field order, quoting and comments, leaving the file in git no longer matching the cluster
:::

---

## Creating a New Policy

K8s Sentinel offers two ways to write a policy yourself (for one with nothing to fill in, see [Lock to Image](./image-lockdown.md)):

- **"+ New Policy"**: the graphical form editor, with the rules on the left and a live **Generated YAML** preview on the right (see [Form Editor](./form-editor.md))
- **"+ New YAML"**: a full-screen YAML editor for writing a complete TracingPolicy manifest (see [YAML Editor](./yaml-editor.md))

![Create Policy form](/img/v0.93/features/policy/create.png)

Common settings:

- **Policy Name** (required): Resource name of the TracingPolicy; must follow Kubernetes naming conventions (lowercase letters, numbers, and hyphens)
- **Namespace**: Select the target Namespace to create a `TracingPolicyNamespaced`, or choose **cluster-wide** to create a cluster-scoped `TracingPolicy`
- **Mode** (top-right dropdown): Select the initial execution mode; `Monitoring` mode is recommended for initial deployment so you can observe behavior before switching to `Protect`

Click **"Apply"** when done.

**How it works:** K8s Sentinel automatically generates the corresponding TracingPolicy or TracingPolicyNamespaced YAML from the form data and creates the resource in the cluster via the Kubernetes API Server. The Tetragon Agent applies the new policy within seconds.

:::note
- Creating a policy under a name that already exists is refused instead of replacing the existing policy
- A policy the form cannot fully represent opens in the YAML editor, so no field is lost on save
:::

---

## Setting Everything Back to Monitoring

Protect is turned on one policy at a time, in the **Mode** column of the list.

While any policy is in Protect, the list shows a **Set all to Monitoring** button at the top right, which stops every policy blocking at once. The header shows how many policies are in Protect (for example `2 / 4 in Protect`).

![Set all to Monitoring confirmation dialog](/img/v0.93/features/mode/set-all-monitoring.png)

See [Execution Mode](./execution-mode.md).
