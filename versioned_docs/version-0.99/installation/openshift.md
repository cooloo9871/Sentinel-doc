---
id: openshift
title: 在 OpenShift 上安裝
sidebar_position: 5
---

# 在 OpenShift 上安裝

## 支援範圍

K8s Sentinel 在 OpenShift 上的安裝指令與其他叢集相同：[Kubernetes Job 安裝](./job-install.md)、[本機腳本安裝](./script-install.md) 與 [離線安裝](./offline-install.md) 都可以使用。

| 項目 | 說明 |
|---|---|
| **已測試的版本** | OpenShift 4.22（Kubernetes 1.35），CNI 為 OVN-Kubernetes |
| **最低版本** | OpenShift 4.19，這是第一個使用 Kubernetes 1.32 的版本 |
| **不支援** | OpenShift 4.18：它的 Kubernetes 1.31 會拒絕安裝程式帶來的 Tetragon 1.8.0 |

---

## 與其他叢集的差異

有兩件事與其他叢集不同，安裝程式都會自動處理：

### Tetragon 以 privileged 執行

安裝程式偵測到叢集提供 OpenShift API 時，會以 `tetragon.securityContext.privileged=true` 安裝 Tetragon，`deploy/sentinel.yaml` 也會在 `sentinel-system` 把 `privileged` security context constraint 授予 Tetragon 的 ServiceAccount。沒有 privileged 時，SELinux 會讓 agent 無法存取它在節點上使用的目錄，agent 永遠不會就緒。離線套件為此多帶了一份 OpenShift 用的 Tetragon manifest（`tetragon-openshift.yaml`），`install.sh` 會自動選用。

Tetragon 若在安裝 K8s Sentinel 之前就已經存在，請自行以目前安裝的 chart 版本設定這個值：

```bash
helm -n sentinel-system upgrade tetragon cilium/tetragon --version <已安裝的版本> --reuse-values \
  --set tetragon.securityContext.privileged=true
```

### `sentinel-system` 中的 Pod 自行指定 user ID

OpenShift 會給每個 Namespace 一段 user ID 範圍，並拒絕要求範圍外 ID 的 Pod。`deploy/sentinel.yaml` 中有一個 RoleBinding **`sentinel-openshift-nonroot`**，把 `nonroot-v2` security context constraint 授予該 Namespace 的 ServiceAccount：Pod 可以指定自己的 ID，只要不是 root，除此之外沒有多出任何權限。K8s Sentinel 與 Trivy Operator 都靠它執行。

在不是 OpenShift 的叢集上，這個 RoleBinding 指向不存在的 ClusterRole，沒有任何作用。

---

## 網路功能

OpenShift 沒有 Cilium，網路相關功能由以下方式提供：

| 功能 | 說明 |
|---|---|
| **Network Topology、網路阻擋事件** | 由安裝程式在沒有 Cilium 時加上的 flow agent 提供，見 [沒有 Cilium 的叢集](./without-cilium.md)。flow agent 在 `privileged` security context constraint 下執行，由 `deploy/flow-agent.yaml` 中的 RoleBinding 只授予它的 ServiceAccount |
| **Quarantine** | 以 `AdminNetworkPolicy` 隔離 Pod（OVN-Kubernetes 提供這個 API），與 Cilium 的差異見 [Quarantine](../features/quarantine.md) |
| **Network Policy** | 只提供 Native（Kubernetes NetworkPolicy），見 [Network Policy](../features/network-policy.md#native) |
| **Route** | 透過 Route 對外的 Pod 會在 Network Topology 標示為 Exposed，見 [Network Topology](../features/network-topology-reference.md#openshift-route) |
| **Topology 的 HTTP 細節** | 沒有，這是 Cilium 的功能 |

**Admission Events** 需要 API Server 的 audit log，而 OpenShift 的 API Server 設定屬於平台，無法指向 K8s Sentinel。安裝程式會改為加上 audit forwarder：一個位於 control-plane 節點的 DaemonSet，讀取 API Server 寫在節點上的 audit log，並把被 Admission Policy 拒絕或警告的請求送給 K8s Sentinel，見 [OpenShift 的 audit forwarder](./audit-webhook-reference.md#openshift-的-audit-forwarder)。

**Vulnerabilities** 會列出所有工作負載，包含平台自己的，而這些一開始會是 Not scanned：它們的 Image 是以叢集的 pull secret 拉取的，掃描 Job 沒有這份認證。掃描它們的方式見 [只有節點能拉取的 Image](./trivy-operator.md#只有節點能拉取的-image)。

---

## 從叢集外存取 UI

建立 Route：

```bash
oc -n sentinel-system create route edge sentinel --service=sentinel --insecure-policy=Redirect
```

取得 Route 的主機名稱：

```bash
oc -n sentinel-system get route sentinel -o jsonpath='{.spec.host}'
```

以 `https://` 加上這個主機名稱開啟 K8s Sentinel，例如 `https://sentinel-sentinel-system.apps.example.com`。

edge Route 只在 HTTPS 提供服務。`--insecure-policy=Redirect` 讓 Router 把 `http://` 的請求導向 `https://`；沒有這個參數時，以 `http://` 開啟會收到 `503`。
