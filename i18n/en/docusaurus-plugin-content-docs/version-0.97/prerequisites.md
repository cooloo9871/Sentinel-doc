---
id: prerequisites
title: Prerequisites
sidebar_position: 3
---

# Prerequisites

Before deploying K8s Sentinel, confirm your environment meets all of the following requirements.

## Environment Requirements

| Component | Minimum Version | Notes |
|---|---|---|
| Kubernetes | 1.32+ | Cluster must be running and accessible via kubeconfig. OpenShift needs 4.19 or later, see [Installing on OpenShift](./installation/openshift.md) |
| Cilium | 1.14+ | Applies only to a cluster with Cilium as its CNI: **kube-proxy replacement**, **Hubble** and **Hubble Relay** must be enabled; **policy correlation** is on by default since Cilium 1.18, see [Installing and Configuring Cilium](./installation/cilium-install.md). A cluster without Cilium gets its flows from K8s Sentinel's own flow agents, see [Clusters Without Cilium](./installation/without-cilium.md) |
| Tetragon | 1.0+ | Installed into `sentinel-system` by the installers. A Tetragon already in the cluster is used as it is; its gRPC must be bound to the pod network (`0.0.0.0:54321`), see [Installing Tetragon](./installation/tetragon-install.md) |
| Trivy Operator | - | Installed into `sentinel-system` by the installers. Provides the workload vulnerability scan results, see [Installing Trivy Operator](./installation/trivy-operator.md) |
| kubectl | 1.32+ | For local cluster operations; a valid kubeconfig must be configured |
| Access | cluster-admin | The installers create a Namespace, ClusterRoles and CRDs |

## Tested Versions

K8s Sentinel reads what the following tools produce, and none of those formats is promised to it. The releases in this table are the ones K8s Sentinel was last verified against, on running clusters. Other releases are not verified.

| Component | Tested with | Notes |
|---|---|---|
| Kubernetes | 1.36 (containerd 2.1) and 1.35 (CRI-O 1.35) | 1.32 is the minimum |
| OpenShift | 4.22 with OVN-Kubernetes | See [Installing on OpenShift](./installation/openshift.md) |
| Cilium and Hubble | 1.19.5 | The DNS Visibility template was also run on 1.20.3 |
| Tetragon | 1.8.0 | The release the installers install |
| Trivy Operator | 0.36.1, with Trivy 0.76.1 | Why a scan failed is read from the operator's log, whose wording is the operator's own |
| Flow agent | NetObserv eBPF agent 2.0.2 | Pinned in `deploy/flow-agent.yaml`; only on a cluster without Cilium |

Once a week, upstream also installs K8s Sentinel on a throwaway cluster beside the newest release of Kubernetes, Cilium, Tetragon and Trivy Operator, and checks that it still shows a process event, a connection, a refused connection and an image scan. The check is the **Compatibility** workflow on GitHub, and each run lists the releases it met. It first passed with Kubernetes 1.37, Cilium 1.20.3, Tetragon 1.8.0 and Trivy Operator 0.37.0.

## Verify kubectl Connectivity

Confirm your local kubectl is correctly configured and can communicate with the target cluster:

```bash
kubectl cluster-info
kubectl get nodes
```

`kubectl cluster-info` should display the Kubernetes control plane endpoint address; `kubectl get nodes` should list all cluster nodes with `Ready` status.

## Verify the Cilium Settings

On a cluster with Cilium, follow the verification steps in [Installing and Configuring Cilium](./installation/cilium-install.md#step-3-verify) to confirm that every setting is in place.
