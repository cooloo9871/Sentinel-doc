---
id: form-editor
title: Form Editor
sidebar_position: 3
---

# Form Editor

## Overview

The form editor provides a graphical interface for configuring the four sections of a TracingPolicy - Pod Selector, Containers, Process Rules, and File Rules - without writing YAML by hand. The **Generated YAML** panel on the right updates live as you edit the form, so you can verify the resulting TracingPolicy at any time.

Click "**+ New Policy**" on the Tracing Policy list page to open the form editor; click "**Edit**" on an existing policy to edit it in form mode. If you prefer writing YAML directly, use "**+ New YAML**" instead (see [YAML Editor](./yaml-editor.md)).

![TracingPolicy form editor](/img/features/policy/create.png)

:::note
Pod **network access rules** are not part of the TracingPolicy form - they are managed by [Network Policy](./network-policy.md) (Cilium Network Policy). The one exception: **process-bound network control** (e.g. "kill any binary outside an allow-list the moment it opens an outbound connection") cannot be expressed in CNP, which judges by workload identity and cannot distinguish processes inside a pod. Such a `tcp_connect` kprobe can be written in the [YAML editor](./yaml-editor.md); a policy carrying network kprobes opens as YAML on edit so a form save cannot drop those rules.
:::

---

## Basic Information

| Field | Required | Description |
|---|---|---|
| **Policy Name** | ✅ | TracingPolicy resource name; must follow Kubernetes naming conventions (lowercase letters, numbers, hyphens) |
| **Namespace** | ✅ | Choose a target namespace (creates a `TracingPolicyNamespaced`), or choose **cluster-wide** to create a cluster-scoped `TracingPolicy` |

**Execution mode:** the **Mode** dropdown in the top-right corner sets the policy's execution mode:

| Mode | Description |
|---|---|
| **Monitoring** | Records detected events only; nothing is blocked |
| **Protect** | Records events and actively blocks violations |

---

## Containers

The Containers section sits below the Pod Selector and names the containers of the selected pods the policy applies to.

![Containers section of the form](/img/features/policy/containers.png)

- Click **+ Add Container** and choose a container from the list; add as many as needed, and **Remove** takes one out. The list holds the containers of the pods the selector matches now, init containers among them; when it matches no pod, the name is typed instead. With every container already chosen the button is off
- With none named the section reads `All containers` and the policy applies to **every container** of the pods it selects: sidecars, containers a webhook adds, and init containers too. All of them are checked against the same rules, so a process whitelist then has to list what each of them runs
- Naming the main container leaves the others alone
- The generated YAML is a `containerSelector` matching on the container name (`name In [...]`)

A policy that selects containers some other way (by image repository, or by exclusion) is written and edited in the [YAML Editor](./yaml-editor.md).

---

## Pod Selector

The Pod Selector section narrows the policy to specific Pods instead of every Pod in the namespace.

**Steps:**

1. Click "**+ Add Label**" to add a key=value label condition
2. Multiple labels combine with AND logic (a Pod must match all labels to be governed by this policy)
3. Leave the selector empty to apply the policy to every Pod in the namespace (or the whole cluster for a cluster-wide policy)

:::tip[Live selector preview]
While editing the Pod Selector, the form shows which pods the selector matches **right now**. It turns red when nothing matches (usually a label typo) and amber when an empty selector is about to govern every pod - catching a mis-aimed selector before Apply.
:::

---

## Process Rules

Process Rules control which programs (binaries) may run inside the Pods.

**Mode options:**

| Mode | Description |
|---|---|
| **Whitelist** | Only the binaries you list are allowed to run; everything else is blocked |
| **Blacklist** | Only the binaries you list are blocked; everything else is allowed |

**Steps:**

1. Choose Whitelist or Blacklist from the Mode dropdown
2. Click "**+ Add**" and enter an executable path, e.g. `/bin/bash`, `/usr/bin/curl`
3. Add as many paths as needed

:::caution
Paths are **absolute and matched exactly** - a program name on its own (e.g. `curl`) is not accepted.
:::

**How it works:** the path compared is the one the program is **started by**, links not followed: `/bin/sh` is listed as `/bin/sh`, whatever it links to. Whitelist mode matches with the `NotEqual` operator (anything not in the list is a violation); Blacklist mode uses `Equal` (anything in the list is a violation). Monitoring mode records violations; Protect mode blocks the execution.

The comparison is made once the kernel has found the file (`security_bprm_check`), so a program that tries a command in each directory of `PATH` (`env`, `nice`, `xargs`, `timeout`, a subprocess call given a bare name) is not stopped for the directories the command is not in.

:::caution[Policies saved before v0.84.6 have to be applied again]
A policy saved before v0.84.6 compares at the `execve` call, where those tries are seen and, in Protect, killed (with `/usr/bin/ls` and `/usr/bin/env` both on a whitelist, `env ls` is still killed). Open the policy and press **Apply** to save it again. The new form uses the `resolve` attribute of a kprobe argument, measured on Tetragon 1.8.0; an older Tetragon may not accept it.
:::

---

## File Rules

File Rules control filesystem access from the Pods. They have the same **Mode** switch as Process Rules:

| Mode | Description |
|---|---|
| **Blacklist** (default) | Only the paths you list are monitored/blocked; everything else is untouched |
| **Whitelist** | Only the paths you list are excluded; **every other file access is monitored/blocked** |

The two modes present different forms:

**Blacklist: one rule per path**, each with:

| Field | Description |
|---|---|
| **Path** | The file or directory to restrict (e.g. `/etc/shadow`, `/root/.ssh`); matched by **prefix**, so a directory covers everything under it; **must be absolute** |
| **Permission** | Which access to restrict: `Read & Write` / `Read only` / `Write only` |
| **Exceptions** | Optional; absolute executable paths of processes that **bypass this rule** (e.g. a backup agent reading a restricted directory) |

**Whitelist: a single exclusion group** (opened with "+ Add"), shared by the whole set:

| Field | Description |
|---|---|
| **Excluded paths** | Paths that are not monitored; **everything else is** |
| **Monitored access** | Which access kind is monitored at all: `Read & Write` / `Read only` / `Write only` (Read only means writes are not monitored anywhere, not "reads allowed") |
| **Exception processes** | Optional; these processes' file access is not monitored at all |

**How it works:** Tetragon hooks the `security_file_permission` kprobe (an LSM hook). Blacklist emits one `Prefix` selector per path (Tetragon ORs selectors); Whitelist emits a **single** selector with one `NotPrefix` over all excluded paths and one `matchBinaries: NotIn` over all exception processes (multiple OR-ed selectors would make the exclusions silently ineffective, so they must be merged into one set).

### An exception process is the file itself

An exception process of a file rule (**Exceptions**, **Exception processes**) is named by **the file itself, not by a link to it**. This is not how a process rule or an event names a program: those give the path it was started by. The form says so too.

Where `/bin/cat` is a link to `/bin/busybox`, an exception for `/bin/cat` exempts nothing; `/bin/busybox` does, and exempts every command that is a link to it, there being one file.

### Keeping `kubectl exec` working under a file rule

The container runtime reads `/etc/passwd` and `/etc/group` on its way into a container (for the user to run as). A rule on those files in Protect makes every `kubectl exec` fail (exit code 137).

- When the runtime is stopped a Security Event is kept, naming the pod and container, with the runtime (`runc`, for example) as the process. In Monitoring the runtime's own reads are left out, as not the workload's
- To keep `kubectl exec` working, add the runtime to the rule's exceptions, by the path the event shows for it (`/usr/local/sbin/runc` on one node, `/usr/bin/crun` on another: it differs with the runtime and how it was installed)

:::note[Leave the `/sentinel/none` selector in the YAML]
For a policy with process rules and a file rule that has exception processes, the form writes one more selector at the front of the file kprobe, for `/sentinel/none`, a path nothing is under. It shows in the YAML and not in the form. Without it, whatever an exception process starts is no longer checked against the process rules (a behaviour of Tetragon 1.8.0), so it **has to stay**. Open a policy of this kind saved before v0.84.8 and press **Apply** to save it again.
:::

:::note[Hand-written YAML the form cannot represent is never rewritten]
YAML using shapes the form cannot express (mixed `Prefix` / `NotPrefix`, the `Mask` operator, multi-value permissions, etc.) keeps opening in the YAML editor on edit, so a form save cannot rewrite it.
:::

---

## Generated YAML (Live Preview)

The **Generated YAML** panel on the right shows the TracingPolicy YAML produced from the form in real time, with the resource kind (`TracingPolicy` or `TracingPolicyNamespaced`) badged in the corner. Every form change updates the preview instantly, so you can confirm the final manifest before applying.

When everything looks right, click "**Apply**" in the top-right corner to create (or update) the policy. The Tetragon Agent loads the new rules within seconds. **Apply** stays disabled while the name is empty or the form cannot produce a valid policy.
