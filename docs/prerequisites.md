---
id: prerequisites
title: 前置需求
sidebar_position: 3
---

# 前置需求

在部署 K8s Sentinel 之前，請確認您的環境已符合以下所有需求。

## 環境需求

| 元件 | 最低版本 | 說明 |
|---|---|---|
| Kubernetes | 1.32+ | 叢集需正常運作，且能透過 kubeconfig 存取。OpenShift 需 4.19 以上，見 [在 OpenShift 上安裝](./installation/openshift.md) |
| Cilium | 1.14+ | 僅適用於以 Cilium 作為 CNI 的叢集，必須啟用 **kube-proxy replacement**、**Hubble**、**Hubble Relay** 與 **Policy correlation**，見 [安裝與設定 Cilium](./installation/cilium-install.md)。沒有 Cilium 的叢集由 K8s Sentinel 自己的 flow agent 提供流量，見 [沒有 Cilium 的叢集](./installation/without-cilium.md) |
| Tetragon | 1.0+ | 由安裝程式安裝至 `sentinel-system`。叢集已有 Tetragon 時會沿用，其 gRPC 必須綁定至 Pod 網路（`0.0.0.0:54321`），見 [安裝 Tetragon](./installation/tetragon-install.md) |
| Trivy Operator | - | 由安裝程式安裝至 `sentinel-system`，提供工作負載弱點掃描結果，見 [安裝 Trivy Operator](./installation/trivy-operator.md) |
| kubectl | 1.32+ | 用於本機操作叢集，需已設定有效的 kubeconfig |
| 存取權限 | cluster-admin | 安裝程式需要建立 Namespace、ClusterRole 與 CRD |

## 確認 kubectl 連線

確認本機 kubectl 已正確設定並能與目標叢集通訊：

```bash
kubectl cluster-info
kubectl get nodes
```

`kubectl cluster-info` 應顯示 Kubernetes control plane 的端點位址；`kubectl get nodes` 應列出叢集中所有節點，且狀態均為 `Ready`。

## 確認 Cilium 設定

使用 Cilium 的叢集，依 [安裝與設定 Cilium](./installation/cilium-install.md#步驟三驗證安裝) 的驗證步驟確認設定完整。
