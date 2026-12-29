---
id: without-cilium
title: 沒有 Cilium 的叢集
sidebar_position: 6
---

# 沒有 Cilium 的叢集

## 說明

叢集使用 Cilium 時，K8s Sentinel 從 Hubble 讀取網路流量。叢集**沒有 Cilium** 時，安裝程式會改為套用 `deploy/flow-agent.yaml`，由 K8s Sentinel 自己的 flow agent 提供流量，因此 Network Topology、網路阻擋事件與 Quarantine 仍然可以使用。有 Cilium 的叢集不會被安裝 flow agent。

已在 OpenShift 4.22（OVN-Kubernetes）上測試，其他 CNI 尚未測試。

[Kubernetes Job 安裝](./job-install.md)、[本機腳本安裝](./script-install.md) 與 [離線安裝](./offline-install.md) 都會自動判斷並套用。手動安裝時請自行加上：

```bash
kubectl apply -f deploy/flow-agent.yaml
```

---

## 安裝的內容

全部位於 `sentinel-system`：

| 物件 | 說明 |
|---|---|
| **DaemonSet `sentinel-flow-agent`** | 每個節點一個 Pod，內含兩個容器（見下方） |
| **Service `sentinel-flows`** | Port 9443，flow agent 傳送資料的位置。K8s Sentinel 只有在找到這個 DaemonSet 且叢集沒有 Cilium 時才會開啟這個 Port |
| **Secret `sentinel-flow-tls`、`sentinel-flow-agent-tls`** | K8s Sentinel 第一次使用時自行建立的憑證（見下方） |

**DaemonSet 的兩個容器：**

- **`agent`**：[NetObserv eBPF agent](https://github.com/netobserv/netobserv-ebpf-agent)，也就是 Red Hat Network Observability Operator 底層使用的 agent。它觀察節點上的封包，回報連線、DNS 查詢與被丟棄的封包。它**只觀察，不阻擋任何流量**。與同類的 agent 一樣，它是 privileged 並使用 host network
- **`drop-causes`**：K8s Sentinel 自己的 Image，非 privileged。agent 以數字回報封包被丟棄的原因，而每個 kernel 的編號方式依建置而不同。這個容器從 `/sys/kernel/btf` 讀取節點自己的編號並告訴 K8s Sentinel，如此才能分辨「被 Network Policy 丟棄的連線」與「只是關閉的連線」

**憑證：** 9443 Port 只接受持有 K8s Sentinel 自行簽發憑證的呼叫者。`sentinel-flow-tls` 存放簽發單位與這個 Port 的憑證，`sentinel-flow-agent-tls` 存放 agent 出示（並掛載）的憑證。使用 host network 的 agent 無法以 NetworkPolicy 單獨限定，少了這層憑證，叢集中任何 Pod 都能送出不曾發生的流量。憑證效期十年，不會自動輪替；要重新產生時，刪除這兩個 Secret 並重啟 K8s Sentinel，agent 會在五分鐘內取得新的憑證。

:::caution[sentinel-system 改為 privileged Pod Security 等級]
因為 Tetragon 與 flow agent 無法在更嚴格的等級下執行，`sentinel-system` 在**所有叢集**上都改為 enforce `privileged`。K8s Sentinel 自己的 Pod 與 Trivy Operator 的 Pod 仍以非 root、移除所有 capability 的方式執行，這是它們各自的設定。
:::

---

## 與有 Cilium 的叢集的差異

**Network Topology：**

| 項目 | 說明 |
|---|---|
| **連線、外部目的地、被 Network Policy 丟棄的連線** | 會顯示。被丟棄的連線以紅色呈現並註明 Policy，同時產生一筆 Security Event。只有 kernel 回報為 Policy 造成的丟棄才算（OVN-Kubernetes 上為 `OVS_DROP_EXPLICIT`），kernel 因其他原因丟棄的封包不會畫成阻擋 |
| **DNS 查詢** | 會顯示結果代碼。查詢的名稱不一定會回報，在某些 kernel 上完全沒有（RHEL CoreOS 9.4 與 Ubuntu 6.8 上都沒有）。有回報時，較長的名稱會被截斷，見 [DNS 查詢顯示的內容](../features/network-topology-reference.md#dns-查詢顯示的內容) |
| **HTTP 細節** | 沒有。Cilium 看得到請求是因為流量經過它的 proxy |
| **沒有人回應的連線** | 不會畫出來，與 Cilium 叢集相同。agent 對這種連線的回報，與「之後被 Policy 拒絕的連線」的第一個封包相同，而後者會在被丟棄的位置畫成拒絕。有回應的連線照常顯示 |
| **兩端都在叢集外部的流量** | 不會畫出來。agent 觀察節點的網路介面，同一個網段上其他主機之間的流量與廣播也會經過；兩端都不是 Pod 或節點的流量不屬於叢集 |
| **次數的單位** | 連線詳情的 Count 以 connections 計算（Cilium 叢集以 flows 計算），每一條連線只計算一次。不同節點上的 Pod 之間的連線會由兩個節點的 agent 各回報一次，只計算開啟連線的 Pod 所在節點的那一筆 |
| **哪一端丟棄了連線** | 無法得知，因此目的端 ingress 與來源端 egress 的 Policy 都會被列出 |
| **K8s Sentinel 啟動後約 20 秒** | 不接收任何流量。在每個節點回報自己的丟棄原因編號之前，被丟棄的連線看起來會像被允許的連線 |
| **OVN-Kubernetes 的節點位址** | 節點在 Pod 網路上的位址會以節點名稱顯示。其中一個來自 OVN 的 join network（預設 `100.64.0.0/16`），叢集若改過這個設定，這些位址會顯示為一般的外部位址 |

**Quarantine：** 以 `AdminNetworkPolicy` 隔離 Pod，見 [Quarantine](../features/quarantine.md)。

**Network Policy：** 只提供 Native（Kubernetes NetworkPolicy），見 [Network Policy](../features/network-policy.md#native)。

:::note
叢集若已經在執行 Network Observability Operator，它自己也有同一個 agent。兩者並存的情況沒有測試過。
:::

---

## 相關設定

| 項目 | 說明 |
|---|---|
| 環境變數 `FLOW_COLLECTOR_ADDR` | 預設 `:9443`。K8s Sentinel 接收自己的 agent 資料的位址：沒有 Cilium 時的 flow agent，以及 OpenShift 上的 audit forwarder。兩者都沒有安裝時不會開啟。必須與 `sentinel-flows` Service 及 agent 的 `TARGET_PORT` 一致 |
| RBAC | `deploy/flow-agent.yaml` 在 `sentinel-system` 新增一個 Role，只針對上述兩個 Secret：兩者的 `get`、agent 憑證的 `update`，以及 `create`。這是 K8s Sentinel 唯一能讀取的 Secret |
