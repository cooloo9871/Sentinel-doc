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
| Cilium | 1.14+ | Applies only to a cluster with Cilium as its CNI: **kube-proxy replacement**, **Hubble**, **Hubble Relay** and **policy correlation** must be enabled, see [Installing and Configuring Cilium](./installation/cilium-install.md). A cluster without Cilium gets its flows from K8s Sentinel's own flow agents, see [Clusters Without Cilium](./installation/without-cilium.md) |
| Tetragon | 1.0+ | Installed into `sentinel-system` by the installers. A Tetragon already in the cluster is used as it is; its gRPC must be bound to the pod network (`0.0.0.0:54321`), see [Installing Tetragon](./installation/tetragon-install.md) |
| Trivy Operator | - | Installed into `sentinel-system` by the installers. Provides the workload vulnerability scan results, see [Installing Trivy Operator](./installation/trivy-operator.md) |
| kubectl | 1.32+ | For local cluster operations; a valid kubeconfig must be configured |
| Access | cluster-admin | The installers create a Namespace, ClusterRoles and CRDs |

## Verify kubectl Connectivity

Confirm your local kubectl is correctly configured and can communicate with the target cluster:

```bash
kubectl cluster-info
kubectl get nodes
```

`kubectl cluster-info` should display the Kubernetes control plane endpoint address; `kubectl get nodes` should list all cluster nodes with `Ready` status.

## Verify the Cilium Settings

On a cluster with Cilium, follow the verification steps in [Installing and Configuring Cilium](./installation/cilium-install.md#step-3-verify) to confirm that every setting is in place.
