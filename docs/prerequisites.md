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
| Cilium | 1.14+ | 僅適用於以 Cilium 作為 CNI 的叢集，必須啟用 **kube-proxy replacement**、**Hubble** 與 **Hubble Relay**；**Policy correlation** 在 Cilium 1.18 起預設開啟，見 [安裝與設定 Cilium](./installation/cilium-install.md)。沒有 Cilium 的叢集由 K8s Sentinel 自己的 flow agent 提供流量，見 [沒有 Cilium 的叢集](./installation/without-cilium.md) |
| Tetragon | 1.0+ | 由安裝程式安裝至 `sentinel-system`。叢集已有 Tetragon 時會沿用，其 gRPC 必須綁定至 Pod 網路（`0.0.0.0:54321`），見 [安裝 Tetragon](./installation/tetragon-install.md) |
| Trivy Operator | - | 由安裝程式安裝至 `sentinel-system`，提供工作負載弱點掃描結果，見 [安裝 Trivy Operator](./installation/trivy-operator.md) |
| kubectl | 1.32+ | 用於本機操作叢集，需已設定有效的 kubeconfig |
| 存取權限 | cluster-admin | 安裝程式需要建立 Namespace、ClusterRole 與 CRD |

## K8s Sentinel 的資源

`deploy/sentinel.yaml` 為 K8s Sentinel 的 Pod 設定下列資源：

| | requests | limits |
|---|---|---|
| CPU | 200m | 2 |
| 記憶體 | 128Mi | 512Mi |

requests 是 K8s Sentinel 安裝後實際使用的量：在 1000 個 Pod 的叢集上，閒置時 45 MiB，使用中最多 80 MiB，CPU 為五分之一核心。limits 對應 [Event Retention](./features/event-retention-reference.md) 的筆數上限全部設為最大值的情況。

上游量測的記憶體用量：

| 列表的內容 | 記憶體 |
|---|---|
| 每一個列表都存滿一般大小的事件（每筆約 500 bytes） | 180 MiB |
| 每一個列表都存滿 API Server 與 Tetragon 送出的最大事件（每筆約 5 KiB） | 410 MiB |

512Mi 足以容納 Event Retention 的最大設定。Pod 因記憶體不足而重啟（`OOMKilled`），而且原因是一次讀取的清單超過 Pod 的記憶體時，必須調高記憶體限制，見 [已知限制](./limits-reference.md#已知限制)。

上游量測的 CPU 用量：列表全滿時，每秒 1000 筆新事件約使用三分之一核心，沒有事件遺失。

### 仍然使用 500m 與 256Mi 的安裝

v0.98.0 以前的 limits 是 CPU 500m、記憶體 256Mi。只更新 Image 不會變更 limits。

256Mi 在 Event Retention 的預設值下足夠，在最大值下不足：每一種嚴重性存滿 5000 筆大型事件（8 KB）時，讀取一次事件頁面就讓 Pod 因記憶體不足而被終止。Pod 被終止時遺失的事件不會顯示在事件頁面上，見 [Security Events 遺失的事件](./features/notifications.md#遺失的事件)。

重新套用 `deploy/sentinel.yaml` 以取得 512Mi，套用前先讀 [重新套用 deploy/sentinel.yaml 的注意事項](./installation/index.md#重新套用-deploysentinelyaml-的注意事項)。以下列指令確認：

```bash
kubectl -n sentinel-system get deploy sentinel -o jsonpath='{.spec.template.spec.containers[0].resources.limits}{"\n"}'
```

```text
{"cpu":"2","memory":"512Mi"}
```

## 已驗證的版本

K8s Sentinel 讀取下列工具產生的資料，而這些資料的格式並不是對 K8s Sentinel 的承諾。下表是 K8s Sentinel 最近一次在實際運作的叢集上驗證過的版本，其他版本沒有驗證過。

| 元件 | 已驗證的版本 | 說明 |
|---|---|---|
| Kubernetes | 1.36（containerd 2.1）、1.35（CRI-O 1.35） | 最低需求為 1.32 |
| OpenShift | 4.22（OVN-Kubernetes） | 見 [在 OpenShift 上安裝](./installation/openshift.md) |
| Cilium 與 Hubble | 1.19.5 | DNS Visibility 範本另外在 1.20.3 上執行過 |
| Tetragon | 1.8.0 | 安裝程式安裝的版本 |
| Trivy Operator | 0.36.1（Trivy 0.76.1） | 掃描失敗的原因取自 Operator 的 log，log 的用字由 Operator 決定 |
| Flow agent | NetObserv eBPF agent 2.0.2 | 版本固定在 `deploy/flow-agent.yaml`，只用於沒有 Cilium 的叢集 |

上游另外每週把 K8s Sentinel 與 Kubernetes、Cilium、Tetragon、Trivy Operator 的最新版本一起安裝在臨時叢集上，確認仍然能顯示行程事件、連線、被拒絕的連線與 Image 掃描結果。這項檢查是 GitHub 上的 **Compatibility** workflow，每次執行都會列出當時遇到的版本；第一次通過時的版本是 Kubernetes 1.37、Cilium 1.20.3、Tetragon 1.8.0 與 Trivy Operator 0.37.0。

## 確認 kubectl 連線

確認本機 kubectl 已正確設定並能與目標叢集通訊：

```bash
kubectl cluster-info
kubectl get nodes
```

`kubectl cluster-info` 應顯示 Kubernetes control plane 的端點位址；`kubectl get nodes` 應列出叢集中所有節點，且狀態均為 `Ready`。

## 確認 Cilium 設定

使用 Cilium 的叢集，依 [安裝與設定 Cilium](./installation/cilium-install.md#步驟三驗證安裝) 的驗證步驟確認設定完整。
