---
id: templates
title: Templates
sidebar_position: 7
---

# Templates

## About This Feature

**Policies → Templates** is the library of policy templates: the built-in ones and the custom ones you make. A template is stored in K8s Sentinel and reaches the cluster only when you create a policy from it.

There are three kinds of template, each under its own tab:

| Tab | YAML it holds |
|---|---|
| **Tracing Policy** | `TracingPolicy`, `TracingPolicyNamespaced` |
| **Admission Policy** | `ValidatingAdmissionPolicy`, `ValidatingAdmissionPolicyBinding` |
| **Network Policy** | `CiliumNetworkPolicy`, `CiliumClusterwideNetworkPolicy`, the Kubernetes `NetworkPolicy` |

A template is **filed by the `kind` of its YAML**, not by a choice of yours, so it is always under the kind of policy it would create. YAML of any other kind is refused.

---

## Viewing the Template List

The page shows the templates of the current tab as cards. The built-in templates are under **Tracing Policy** and **Network Policy**; the Admission Policy tab holds custom templates only.

![The Tracing Policy tab of Templates](/img/features/templates/list.png)

| Element | Description |
|---|---|
| **Name and tags** | The template's display name and its tags (for example `cluster-wide`, `process`, `monitoring`). A custom template also carries a purple **Custom** tag |
| **Description** | What the template is for |
| **YAML preview** | The first lines of the template's YAML |
| **Use Template** | Creates a policy from the template, see below |
| **View YAML** | Built-in templates: shows the whole YAML |
| **Open in Editor** / **Delete** | Custom templates: edit the template, see [Editing a Custom Template](#editing-a-custom-template), or delete it. Without Manage on that kind of policy, only **View YAML** is offered |
| **Search by name...** | Searches by name |
| **All scopes** | Filters by scope (cluster-wide or namespaced). The `kind` in the YAML decides it: `TracingPolicy` and `CiliumClusterwideNetworkPolicy` are cluster-wide, the others namespaced. An admission policy is always the cluster's, so that tab has no such filter |

![The Network Policy tab with the built-in DNS Visibility template](/img/features/templates/network.png)

The Network Policy tab has one built-in template, **DNS Visibility**: a `CiliumClusterwideNetworkPolicy` that makes every pod's DNS lookups known to Hubble, so the Network Topology can show the name asked for. It blocks nothing and needs Cilium 1.16 or later; to use it, see [Show the Names of DNS Lookups](./network-topology.md#show-the-names-of-dns-lookups).

A built-in template of a kind the cluster cannot create is not listed: DNS Visibility appears only on a cluster that has Cilium.

---

## Creating a Policy From a Template

Click **Use Template** on a card. What follows depends on the kind of template.

### Tracing Policy Templates

A dialog opens and the policy is created on the spot:

![Use Template dialog](/img/features/templates/use-dialog.png)

1. Enter a **Policy Name** that follows Kubernetes naming rules (lowercase letters, digits and hyphens)
2. Click **Create**

K8s Sentinel takes the template's YAML, replaces `metadata.name` with the name you entered, and creates the TracingPolicy in the cluster. It then appears in the Tracing Policy list.

### Admission Policy and Network Policy Templates

Nothing is created yet: you are taken to that policy's own YAML editor, opened on the template's text. Review or change it and click **Apply**; it is applied with that page's own checks.

| The template's `kind` | The page that opens |
|---|---|
| `ValidatingAdmissionPolicy` | New YAML of Admission Policy |
| `ValidatingAdmissionPolicyBinding` | New YAML of Admission Policy Bindings |
| `CiliumNetworkPolicy`, `CiliumClusterwideNetworkPolicy`, `NetworkPolicy` | New YAML of Network Policy |

![The YAML editor opened from a Network Policy template](/img/features/templates/use-network.png)

---

## Viewing a Template's YAML

Click **View YAML** at the bottom of a built-in template's card to see its whole YAML. **Cancel** goes back to the list.

![View Template page](/img/features/templates/view-yaml.png)

---

## Creating a Custom Template

Click **+ New Template** at the top right of the page.

![New Template form](/img/features/templates/new-form.png)

| Field | Required | Description |
|---|---|---|
| **Name** | ✅ | The template's display name |
| **Tags** | - | Comma-separated tags (for example `namespace, process`) |
| **Description** | - | What the template is for |
| **YAML** | ✅ | The whole policy YAML, of one of the kinds in the table above |

Click **Apply** to save. The form has no field for the kind: once saved, the page switches to the tab the template was filed under.

YAML that is none of those kinds is refused with:

```text
the YAML must be a TracingPolicy, a network policy, or a ValidatingAdmissionPolicy or its binding
```

:::tip
Create and test the policy on its own page first, and save it as a template once it is known to work.
:::

---

## Editing a Custom Template

Click **Open in Editor** on a custom template's card. It opens in the form it was made in, where **Name**, **Tags**, **Description** and the YAML can all be changed. Click **Apply** to save, or **Cancel** to discard the changes.

![Editing a custom template](/img/features/templates/edit-form.png)

Policies already made from the template are not affected.

---

## Permissions

A template's permissions follow the kind of policy it belongs to, see [Roles and Permissions](./roles.md):

- A role that can **View** a kind of policy sees that kind's tab; one that can **Manage** it can add, change and delete those templates
- A role that sees only one kind of policy is shown no tab bar
- Saving a template of a kind the role does not manage is refused with `your role does not manage this kind of policy`
- An [account limited to namespaces](./namespace-access.md) can read templates and create policies from them, but cannot add, change or delete templates

---

## Storage

Custom templates are kept in K8s Sentinel's data directory and need [Persistent Storage](../installation/persistent-storage.md) to survive a pod restart.
