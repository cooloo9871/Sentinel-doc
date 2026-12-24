---
id: admission-policy
title: Admission Policy
sidebar_position: 11
---

# Admission Policy

## About This Feature

Admission Policy provides a visual builder for Kubernetes **ValidatingAdmissionPolicy (VAP)**. Users can create resource admission rules through a graphical form without writing CEL expressions by hand. All policies created via K8s Sentinel are applied directly to the Kubernetes API Server, which validates resources in real time when they are created or updated.

---

## Page Structure

The Admission Policy page has two tabs:

- **Policies** - lists all `ValidatingAdmissionPolicy` resources in the cluster
- **Bindings** - lists all `ValidatingAdmissionPolicyBinding` resources that associate Policies with specific Namespaces or resources

![Admission Policy list](/img/features/admission-policy/list.png)

---

## Creating a New Policy

Click **"+ New Policy"** in the top-right corner to open the visual builder.

![Create Admission Policy form](/img/features/admission-policy/new-form.png)

:::note[A taken name is refused]
Creating a policy or a binding under a name that already exists is refused with `An admission policy named "..." already exists. Choose another name.` (or `A binding named ...`) instead of replacing the existing one. Editing an existing policy from the list is not affected.
:::

### Supported Rule Types

K8s Sentinel provides nineteen built-in rule types, chosen from the **Rule Type** dropdown:

![The nineteen rule types in the Rule Type dropdown](/img/features/admission-policy/rule-types.png)

| Rule Type | Description |
|---|---|
| **Label Check** | Require or forbid specific label key=value pairs; multiple rules supported |
| **Annotation Check** | Require or forbid specific annotation key=value pairs |
| **Image Policy** | Forbid the `:latest` tag and require images from named registries. It covers **initContainers and ephemeral (debug) containers**, the registry prefix compares case-insensitively, and an untagged image with a registry port (`myreg:5000/app`) is refused |
| **Replica Limit** | Cap replicas on Deployments / StatefulSets. **`kubectl scale` and HPA via the scale subresource are capped too** |
| **Resource Limits** | **Limit Type** requires CPU limits, memory limits or both, covering every workload type and initContainers. An optional **Max CPU limit** and **Max memory limit** can cap the ones required; with CPU only required the memory maximum is not shown, and the other way round. A maximum is written as Kubernetes writes quantities (`2`, `500m`, `4Gi`); with a maximum given, a container over it **or with no such limit set** is refused |
| **Security Context** | Forbid privileged containers and require runAsNonRoot (honouring pod- and container-level inheritance). Covers ephemeral (debug) containers. It can require `allowPrivilegeEscalation: false` (**No Privilege Escalation**), which has to be written out since unset means allowed |
| **Host Access** | Forbid hostNetwork, hostPID and hostIPC host-sharing options |
| **ConfigMap Size** | Cap a ConfigMap's **total size** (KB; `data` plus `binaryData`, key names included). A new object must fit the cap; an existing oversized one may stay or shrink but **not grow** |
| **Secret Size** | The same total-size cap for Secrets, with `data` measured base64-**decoded**; managed types (`kubernetes.io/service-account-token`, `bootstrap.kubernetes.io/token`, `helm.sh/release.v1`) are exempt |
| **Vulnerability Limit** | Refuse images with more Critical or High vulnerabilities than allowed, by K8s Sentinel's own scan results. See [Refusing Vulnerable Images](./vulnerability-admission.md) |
| **Blocked CVEs** | Refuse images that have any of the vulnerabilities named, whatever their severity. See [Refusing Vulnerable Images](./vulnerability-admission.md) |
| **Scanned Images** | Refuse images K8s Sentinel has no scan result for. See [Refusing Vulnerable Images](./vulnerability-admission.md) |
| **Host Path Volumes** | Forbid `hostPath` volumes: all of them (**Every hostPath volume**), or those that reach given paths. With `/var/run` given, `/var/run/docker.sock` is refused, and so are `/var` and `/`, which contain it, and a path written to dodge the comparison (`//var/run`) |
| **Environment Variables** | Require variables in every container (**Required in every container**) and forbid others (**Not allowed**), both separated by commas. A forbidden name is matched **whole and in any capitalisation** (`pass` refuses `PASS` and `Pass`, not `DB_PASS`); a required name has to be exact |
| **Capabilities** | Forbid containers from adding named capabilities (**Not allowed, separated by commas**), and require every container to drop `ALL` (**Every container must drop ALL**). A name is matched with or without `CAP_` and in any capitalisation, and adding `ALL` is refused along with the named ones. Init and ephemeral containers are checked too, so with drop `ALL` required `kubectl debug` needs `--profile=restricted` |
| **Read-only Filesystem and Seccomp** | Require `readOnlyRootFilesystem: true` in every container and init container (**Require a read-only root filesystem**), and require the `RuntimeDefault` or a `Localhost` seccomp profile (**Require the RuntimeDefault or a Localhost seccomp profile**). A container without a profile of its own has the pod's; with neither set the workload is refused, whatever the node's default is |
| **Host Ports** | Forbid `hostPort`. With **Host ports still allowed, separated by commas** left empty every host port is refused; with ports given, only those are allowed |
| **Service Account** | Forbid the `default` service account (**Forbid the default service account**), which a workload that names none runs as, and require `automountServiceAccountToken: false` in the pod spec (**Require automountServiceAccountToken: false**) |
| **Service Exposure** | Forbid Services of type `LoadBalancer`, `NodePort` or `ExternalName`, each chosen on its own, and forbid `externalIPs` (**Forbid externalIPs**). Applies to Services only |

### Form Fields

| Field | Description |
|---|---|
| **Policy Name** | The `ValidatingAdmissionPolicy` resource name - must follow Kubernetes naming conventions |
| **Rule Type** | Choose one of the nineteen rule types above from the dropdown |
| **Apply To** | Choose which resource types this policy applies to (All Workloads, Pod, Deployment, StatefulSet, DaemonSet, Job, CronJob, Namespaces); workload rules also match ReplicationControllers. The field appears for Label Check and Annotation Check only: the other rule types apply to a fixed set of resources |
| **Rule details** | Fields specific to the selected rule type appear below; a blank Violation Message uses a concrete default (previewed live as the field placeholder) |

Every rule has to be complete before **Apply** can be clicked. Rules that no resource can meet together cannot be applied either:

- Label Check, Annotation Check: one key that must be a value and must not be it
- Image Policy: two different required registries
- Environment Variables: one variable both required and not allowed

:::note[Known coverage limits]
- The size rules skip objects with more than 200 keys (a cost-budget guard, so a huge object can never become permanently unwritable under `failurePolicy: Fail`)
- The Security Context rule does not cover capabilities, the read-only root filesystem or seccomp, and Host Access does not cover `hostPort`. Each of these has a rule type of its own
- Host Ports: a pod on the host network is given a `hostPort` by the API server for every port it declares, so those count. The API server does that to the Pod and not to a workload's template: a Deployment on the host network is accepted and its pods are then refused
- The Service Account rule does not see the `automountServiceAccountToken` setting on the ServiceAccount object
- The Host Path Volumes rule does not look at other volume types, and does not follow a symbolic link on the node
- The Environment Variables rule does not see variables a container takes with `envFrom`: their names are in a ConfigMap or Secret the policy cannot read. Forbidden names are checked in init and ephemeral containers too
:::

### Live YAML Preview

The **Generated YAML** panel on the right shows the complete `ValidatingAdmissionPolicy` YAML generated from your form inputs in real time, so you can verify the CEL expressions and rule content at any point.

---

## Creating a Policy via YAML

For a rule the form cannot express, click **"+ New YAML"** to paste a complete `ValidatingAdmissionPolicy` YAML definition directly.

:::note[How Edit opens]
A policy built with the form reopens in the **form** (defaults the kube-apiserver adds on persist, such as `matchPolicy: Equivalent`, don't affect this); a policy applied with `kubectl` or carrying explicit non-default settings the form cannot represent opens in the **YAML editor**, so a form save cannot erase them. Bindings behave the same way.
:::

---

## Managing Bindings

Switch to the **"Bindings"** tab to manage `ValidatingAdmissionPolicyBinding` resources.

![Bindings tab](/img/features/admission-policy/bindings.png)

A Binding associates an existing ValidatingAdmissionPolicy with a scope and configures the action on violation (Deny / Audit / Warn). **Deny** and **Warn** cannot be chosen together (the API server refuses that pair): choosing one takes the other off. **Audit** goes with either.

A policy that a binding still uses cannot be deleted; the page shows `admission policy "..." is used by binding "..."; delete the binding first`. Delete the binding, then the policy.

The **namespace scope** offers three modes, all multi-selectable:

| Mode | Description |
|---|---|
| **All namespaces** | No filter, cluster-wide (the hint notes this includes `kube-system`) |
| **Only these namespaces** | Applies only in the selected namespaces (`matchExpressions` with `In`) |
| **All except these namespaces** | Applies everywhere but the selected ones (`NotIn`), e.g. the classic cluster-wide guardrail excluding `kube-system` / `kube-public` / `kube-node-lease` |

:::tip
The ConfigMap / Secret Size rules must be bound with "All except", excluding `kube-system` and the other system namespaces. Otherwise kubelet and controller writes over the limit are refused as well.
:::

**How it works:** K8s Sentinel creates `ValidatingAdmissionPolicy` and `ValidatingAdmissionPolicyBinding` resources via the Kubernetes API Server. For each resource request matching `matchConstraints`, the API Server evaluates the CEL expression and, based on `failurePolicy`, either rejects or warns.

## An Admin Limited to Namespaces

An Admin limited to namespaces can make policies and bindings for its own namespaces, and a limited Viewer sees them. Such a policy is marked with the namespaces it is for and held to them (the binding can only be "Only these namespaces", only namespaced resources are matched, and more); see [Limiting an Account to Namespaces](./namespace-access.md).

:::info
Admission Policy requires Kubernetes 1.26+ with the `ValidatingAdmissionPolicy` feature gate enabled (enabled by default in Kubernetes 1.28+).
:::
