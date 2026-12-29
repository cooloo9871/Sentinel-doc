---
id: without-cilium
title: 沒有 Cilium 的叢集
sidebar_position: 6
---

# 沒有 Cilium 的叢集

## 說明

叢集使用 Cilium 時，K8s Sentinel 從 Hubble 讀取網路流量。叢集**沒有 Cilium** 時，安裝程式會改為套用 `deploy/flow-agent.yaml`，由 K8s Sentinel 自己的 flow agent 提供流量，因此 Network Topology、網路阻擋事件與 Quarantine 仍然可以使用。有 Cilium 的叢集不會被安裝 flow agent。

已測試的環境：

| 環境 | CNI |
|---|---|
| OpenShift 4.22 | OVN-Kubernetes |
| kind | OVN-Kubernetes |
| kind | Calico 3.30（IP-in-IP 與 VXLAN），kube-proxy 為 iptables 模式 |
| kind | kindnet，kube-proxy 為 iptables 模式與 nftables 模式 |
| kind | Flannel，kube-proxy 為 iptables 模式 |

各個 CNI 能分辨與不能分辨的內容見 [Policy 丟棄的連線如何顯示](#policy-丟棄的連線如何顯示)。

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

- **`agent`**：[NetObserv eBPF agent](https://github.com/netobserv/netobserv-ebpf-agent)，也就是 Red Hat Network Observability Operator 底層使用的 agent。它觀察節點上的封包，回報連線、DNS 查詢、被丟棄的封包，以及 Service 的位址被轉換成的位址。它**只觀察，不阻擋任何流量**。與同類的 agent 一樣，它是 privileged 並使用 host network。位址轉換取自 kernel 自己的位址轉換（`nf_nat`），執行 kube-proxy 或 OVN-Kubernetes 的節點都有。節點沒有 `nf_nat`，或 agent 無法判斷（讀不到 `/proc/kallsyms`）時，agent 在沒有位址轉換的情況下執行，並在 log 中說明是哪一種情況一次，該節點連到 API Server 與 host network Pod 的 Service 的連線不會被記錄。agent 只在啟動時檢查：`nf_nat` 是之後才載入時，重啟 DaemonSet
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
| **連線、外部目的地、被 Network Policy 丟棄的連線** | 會顯示。被丟棄的連線以紅色呈現並註明 Policy，同時產生一筆 Security Event。只有 kernel 回報為 Policy 造成的丟棄才算，見下一列。kernel 因其他原因丟棄的封包不會畫成阻擋 |
| **視為 Policy 造成的丟棄** | OVN-Kubernetes 上為 `OVS_DROP_EXPLICIT`。Calico 與其他以 iptables 或 nftables 丟棄封包的 CNI 上為封包過濾器的丟棄（`NETFILTER_DROP`），對象是開啟連線的封包，或一次 UDP 交換的每一個封包。kernel 對封包過濾器的每一條規則都回報這個原因，因此只有至少一端是 Pod 時才算 |
| **經由 Service 的連線** | 記錄為連到 Service 背後的 Pod 的連線，Port 是 Pod 自己的 Port，不論 Pod 在哪一個節點。連到 API Server，或連到 host network Pod 的 Service 的連線，記錄為連到它最後抵達的節點。kube-proxy 為 IPVS 模式時，後面這兩種不會被記錄 |
| **NodePort** | 是兩條連線：用戶端連到它呼叫的節點與 Port，以及節點連到 Pod |
| **kube-proxy 拒絕的連線** | 不會畫出來，不論是允許或阻擋。包含沒有就緒 Pod 的 Service 的 NodePort，以及 `externalTrafficPolicy: Local` 的 Service 在沒有它的 Pod 的節點上的 NodePort。K8s Sentinel 每半分鐘讀取一次這些 Port，Service 失去最後一個就緒的 Pod 之後最多半分鐘內，kube-proxy 在那裡拒絕的連線仍然依外觀畫出：Pod 被拒絕的連線為阻擋，UDP 為允許 |
| **兩端都不是 Pod 的封包過濾器丟棄** | 不會被記錄。Policy 管理的是 Pod |
| **DNS 查詢** | 會顯示結果代碼。查詢的名稱不一定會回報，在某些 kernel 上完全沒有（RHEL CoreOS 9.4 與 Ubuntu 6.8 上都沒有）。有回報時，較長的名稱會被截斷，見 [DNS 查詢顯示的內容](../features/network-topology-reference.md#dns-查詢顯示的內容) |
| **HTTP 細節** | 沒有。Cilium 看得到請求是因為流量經過它的 proxy |
| **沒有人回應的 TCP 連線** | 不會畫出來，與 Cilium 叢集相同。agent 對這種連線的回報，與「之後被 Policy 拒絕的連線」的第一個封包相同，而後者會在被丟棄的位置畫成拒絕。有回應的連線照常顯示 |
| **沒有人回應的 UDP** | 畫成被允許的流量。UDP 沒有可以等待的回應 |
| **兩端都在叢集外部的流量** | 不會畫出來。agent 觀察節點的網路介面，同一個網段上其他主機之間的流量與廣播也會經過；兩端都不是 Pod 或節點的流量不屬於叢集 |
| **次數的單位** | 連線詳情的 Count 以 connections 計算（Cilium 叢集以 flows 計算），每一條連線只計算一次。兩個節點之間的連線會由兩個節點的 agent 各回報一次，只計算先回報的那一筆 |
| **哪一端丟棄了連線** | 無法得知，因此目的端 ingress 與來源端 egress 的 Policy 都會被列出 |
| **K8s Sentinel 啟動後約 20 秒** | 不接收任何流量。在每個節點回報自己的丟棄原因編號之前，被丟棄的連線看起來會像被允許的連線 |
| **節點在 Pod 網路上的位址** | OVN-Kubernetes 與 Calico 上以節點名稱顯示。其中一個來自 OVN 的 join network（預設 `100.64.0.0/16`），叢集若改過這個設定，這些位址會顯示為一般的外部位址 |

### Policy 丟棄的連線如何顯示

kernel 沒有回報原因的丟棄，無法與沒有回應區分。被 Policy 丟棄而 agent 看不到的 UDP 會畫成被允許的流量，或完全不畫出來：

| CNI | Policy 丟棄連線的位置 | TCP | UDP |
|---|---|---|---|
| OVN-Kubernetes | 任一節點 | 阻擋 | 從第二個封包起為阻擋。只有第一個封包時**畫成允許** |
| Calico，VXLAN | 開啟連線的節點 | 阻擋 | 阻擋 |
| Calico，VXLAN | 接收連線的節點 | 阻擋 | 阻擋，傳送端的節點**另外記錄為允許** |
| Calico，IP-in-IP | 開啟連線的節點 | 阻擋 | 阻擋 |
| Calico，IP-in-IP | 接收連線的節點，連到 Pod 的位址 | 不畫出來 | **畫成允許** |
| Calico，IP-in-IP | 接收連線的節點，經由 Service | 不畫出來 | 不畫出來 |
| kindnet | 任一節點 | 不畫出來 | **畫成允許** |

- 同一對端點同時有允許與阻擋的紀錄時，拓撲圖把它畫成阻擋
- 節點之間以 IP-in-IP 通道連接時（Calico 的預設），agent 讀不到節點經由通道收到的內容，因此看不到 Policy 丟棄從其他節點來的連線。使用 VXLAN 或不封裝時，兩端都看得到
- Flannel 不執行任何 Policy
- 表中粗體的列裡的 UDP 連線，不能當作 Policy 允許它通過的證明
- Pod 連到另一個節點上 `Local` NodePort 的 UDP 可能被 kube-proxy 丟棄，會畫成允許。Pod 連到節點而被封包過濾器的其他規則（主機防火牆）丟棄的連線，會畫成阻擋
- 上表是上游在 kind 上量測的結果，kind 的節點是共用一個 kernel 的容器。「傳送端的節點另外記錄為允許」這一列是由程式碼與重播紀錄推得的，沒有在各節點有自己 kernel 的叢集上量測

### 每個節點可以記錄的連線數量

agent 每 5 秒送出一次資料，兩次之間最多保存 `CACHE_MAX_FLOWS` 筆 flow（`deploy/flow-agent.yaml` 中為 `30000`），一條連線是數筆 flow。放不下的不會被記錄。

| `CACHE_MAX_FLOWS` | 上游量測的結果（經由 Service、跨兩個節點的短連線） |
|---|---|
| `30000`（`deploy/flow-agent.yaml` 的值） | 每秒 975 條連線全部被記錄，agent 使用約 120Mi（限制為 800Mi） |
| `25000` | 記錄 99% |
| `20000` | 記錄 91% |
| `100000` | 同樣的負載下約 140Mi |

一個節點每秒的新連線超過約 1000 條時，調高 `deploy/flow-agent.yaml` 中的 `CACHE_MAX_FLOWS`。

**Quarantine：** 以 `AdminNetworkPolicy` 隔離 Pod，見 [Quarantine](../features/quarantine.md)。

**Network Policy：** 只提供 Native（Kubernetes NetworkPolicy），見 [Network Policy](../features/network-policy.md#native)。

:::note
叢集若已經在執行 Network Observability Operator，它自己也有同一個 agent。兩者並存的情況沒有測試過。
:::

---

## 升級的順序

升級沒有 Cilium 的叢集時，先套用 `deploy/sentinel.yaml`，再套用 `deploy/flow-agent.yaml`。新的 agent 把資料送到舊的 K8s Sentinel 時，它新回報的內容（Service 的位址轉換）會被當成被允許的流量。

---

## 相關設定

| 項目 | 說明 |
|---|---|
| agent 的環境變數 `CACHE_MAX_FLOWS` | `deploy/flow-agent.yaml` 中為 `30000`，見 [每個節點可以記錄的連線數量](#每個節點可以記錄的連線數量) |
| 環境變數 `FLOW_COLLECTOR_ADDR` | 預設 `:9443`。K8s Sentinel 接收自己的 agent 資料的位址：沒有 Cilium 時的 flow agent，以及 OpenShift 上的 audit forwarder。兩者都沒有安裝時不會開啟。必須與 `sentinel-flows` Service 及 agent 的 `TARGET_PORT` 一致 |
| RBAC | `deploy/flow-agent.yaml` 在 `sentinel-system` 新增一個 Role，只針對上述兩個 Secret：兩者的 `get`、agent 憑證的 `update`，以及 `create`。這是 K8s Sentinel 唯一能讀取的 Secret |
