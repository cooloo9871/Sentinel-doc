---
id: namespace-view
title: 事件來源（Event Sources）
sidebar_position: 9
---

# 事件來源（Event Sources）

## 功能說明

Event Sources 頁面回答一個安全主控台最關鍵的問題：**K8s Sentinel 現在真的收得到事件嗎？** 頁面同時呈現事件來源的即時狀態：每個節點的 Tetragon Agent、Hubble Relay，以及 API Server（它的 audit log）。另外也列出弱點掃描器 **Trivy Operator** 的狀態。

已連線的來源仍然可能丟棄事件，因此頁面也顯示每個來源自 K8s Sentinel 啟動以來**遺失的事件數量**，見 [遺失的事件](#遺失的事件)。

Pod 的 Kubernetes readiness 只能說明 Agent 活著，**不代表事件串流是通的**：NetworkPolicy 擋住、gRPC 位址設錯、TLS 不符，都會讓 Agent 看似健康卻一筆事件也進不來。本頁顯示的是**串流連線的真實狀態**，避免「看起來在監控、實際上是瞎的」這種最糟的失效模式。

---

## 查看 Event Sources

進入「**Cluster → Event Sources**」頁面：

![Event Sources 頁面](/img/features/namespace/event-sources.png)

### Tetragon agents 區塊

**整體統計卡片**：`Healthy` / `Unhealthy` / `Total Agents`（Tetragon 以 DaemonSet 部署，總數通常等於節點數）。

**各節點卡片欄位**：

| 欄位 | 說明 |
|---|---|
| **Node 名稱** | Agent 所在節點，右上角顯示徽章：`Healthy`、`Reconnecting`、`Losing Events`、`Not Ready`，Pod 不是 Running 時顯示 Pod 的 phase |
| **Pod** | 該節點上的 Tetragon Pod 名稱 |
| **Restarts** | Pod 重啟次數；有重啟紀錄時以橙色顯示 |
| **Ingestion** | **事件串流狀態**：`Connected` 代表 K8s Sentinel 與此 Agent 的 gRPC 串流正常；`Reconnecting`（琥珀色）代表 Pod 雖 Ready 但串流中斷，K8s Sentinel 正在重新連線，卡片另外顯示 **Consecutive failures**（連續失敗次數）與最後錯誤訊息 |
| **Last event** | 最後一筆事件實際抵達的時間（僅供參考，健康與否取決於**連線活性**而非事件量，安靜的叢集不會被誤判為故障） |
| **Started** | Pod 最近一次啟動時間 |
| **Events lost** / **Last loss** | 只在有遺失事件時出現：遺失的數量與最後一次遺失的時間 |
| **Not recorded** | 這個節點最近一段沒有被記錄的時間，例如 `2026/12/30 08:36:02 – 08:36:07`。仍在持續時只有開始的時間，以琥珀色顯示。節點沒有這種時間時不顯示這一列，見 [沒有被記錄的時間](#沒有被記錄的時間) |

![Tetragon agent 卡片顯示 Reconnecting、Consecutive failures 與 Not recorded](/img/features/namespace/agent-reconnecting.png)

#### 沒有被記錄的時間

K8s Sentinel 與某個節點的 Agent 之間沒有串流的時間，是該節點一段沒有被記錄的時間。這段時間內 Policy 在該節點阻擋或記錄的行為不在任何列表中，也無法補回：Agent 的串流不會重送。

| 項目 | 內容 |
|---|---|
| 重新連線 | K8s Sentinel 監看 Agent 的 Pod。新的、被取代的或重啟的 Agent 一進入 Running 就連線，結束的串流立即重新連線 |
| 沒有被關閉就中斷的連線（節點斷電、網路丟棄封包） | 約 25 秒內發現並重新連線 |
| 行程被暫停、節點仍然回應的 Agent | 約 6 分鐘後發現 |
| 卡片上的 **Not recorded** | 該節點最近的一段 |
| 每一段的位置 | [Security Events](./notifications.md#沒有被記錄的時間) 頁面依時間列出一秒以上的每一段 |

哪些情況會產生一段、保存多久與已知限制，見 [Security Events 沒有被記錄的時間](./notifications.md#沒有被記錄的時間)。
### Hubble 區塊

顯示 **Hubble Relay** 的連線狀態卡片：連線狀態、最後一筆 flow 的時間、連續失敗次數與最後錯誤。這是 Network Topology 的資料來源。Hubble 送出遺失事件的通知時，卡片顯示 **Flows lost** 與 **Last loss**，最近五分鐘內有遺失時徽章為 `Losing Flows`。

**Nodes** 顯示 Hubble Relay 連得到的節點數與節點總數（例如 `2 of 2`），每 30 秒向 Relay 查詢一次。Relay 連不到某個節點時，它的串流仍然維持連線，只是少了該節點的 flow。此時徽章為 `Nodes Missing`，卡片列出連不到的節點，Dashboard 與 Network Topology 也會顯示同一段訊息。必須確認該節點的 Cilium agent 正在執行，而且節點之間的 TCP 4244 已開放，見 [開放節點之間的 Port](../installation/cilium-install.md#開放節點之間的-port)。

叢集未安裝 Cilium 時，此區塊顯示中性的「Not detected」，那是組態事實，不是故障，不會以紅色警示呈現。

### API Server 區塊

**API Server** 區塊顯示 kube-apiserver 的 audit log 是否送達 [Audit Webhook](../installation/audit-webhook.md)。Admission Events 中來源為 `API Server` 的事件來自這裡。

API Server 可以逐台辨識的叢集，每一台 API Server 有一張卡片，標題是它所在節點的名稱：

![Event Sources 頁面的 API Server 區塊，三台 control plane 節點各有一張卡片，都顯示 Receiving](/img/features/namespace/api-server-receiving.png)

| 狀態 | 顏色 | 說明 |
|---|---|---|
| **Receiving** | 綠色 | 這一台 API Server 的批次正在送達：最近 2 分鐘內收到屬於它的批次 |
| **Stopped** | 紅色 | 它的批次曾經送達，已經 2 分鐘沒有收到，而其他 API Server 的批次仍然送達 |
| **Nothing Received** | 紅色 | 從來沒有收到它的批次，或已經一天沒有收到，而其他 API Server 的批次仍然送達 |
| **Nothing Received** | 灰色 | 還沒有收到它的批次，而且還在 2 分鐘的等待時間內：K8s Sentinel 或這一台 API Server 剛啟動 |

卡片另外顯示 `Last batch`（最後一個屬於它的批次的時間），以及 `Last refused`（它的最後一個批次之後，有請求因為 Token 被拒絕的時間）。紅色與灰色的 **Nothing Received** 只有顏色不同。

API Server 無法逐台辨識的叢集，以及沒有任何批次被收下的時候，區塊只有一張 **API server** 卡片，代表整個叢集的 audit log：

| 狀態 | 說明 |
|---|---|
| **Receiving** | 帶有 Token 的批次正在送達 |
| **Refused** | 請求帶著不正確的 Token 或沒有 Token 送達，沒有任何批次被收下 |
| **Stopped** | 批次曾經送達，之後停止了 |
| **Nothing Received** | 最近 24 小時沒有任何批次，或從來沒有 |

這張卡片另外顯示 `Last batch`（最後一個被收下的批次的時間）與 `Last refused`（最後一個被拒絕的請求的時間）。狀態為 **Refused** 時，最後一行顯示原因。

哪些叢集逐台列出、哪些叢集維持一張卡片，見 [各台 API Server 的卡片](../installation/audit-webhook-reference.md#各台-api-server-的卡片)。各狀態的處理步驟見 [排除 Audit Log 沒有送達的問題](../installation/audit-webhook-troubleshooting.md)，判斷的規則見 [Audit log 的狀態](../installation/audit-webhook-reference.md#audit-log-的狀態)。

有 [audit forwarder](../installation/audit-webhook-reference.md#openshift-的-audit-forwarder) 的叢集（OpenShift）為每個 control-plane 節點顯示一張 forwarder 的卡片，不顯示各台 API Server 的卡片：

| 狀態 | 說明 |
|---|---|
| **Reporting** | forwarder 正常回報 |
| **Losing Events** | 最近五分鐘內，forwarder 因為連不上 K8s Sentinel 而放棄了事件 |
| **Not Reporting** | forwarder 已經 90 秒沒有回報 |

forwarder 的卡片另外顯示 `Last heard`（最後一次回報的時間），有遺失時顯示 **Events lost** 與 **Last loss**。

### Vulnerability scanner 區塊

頁面下方的 **Vulnerability scanner** 區塊以一張 **Trivy Operator** 卡片顯示弱點掃描器的狀態（資料來源為 `VulnerabilityReport` 資源）：

| 狀態 | 說明 |
|---|---|
| **Reporting** | Trivy Operator 正常產出報告 |
| **Not detected** | 叢集內找不到 Trivy Operator（未安裝屬於組態事實，不是故障） |
| **No reports yet** | 已安裝，但尚未寫出任何報告 |
| **Not permitted** | K8s Sentinel 的 ClusterRole 缺少讀取報告的規則，需重新套用 `deploy/sentinel.yaml` |
| **Error** | 讀取報告時發生錯誤 |
| **Stale** | 已有 7 天沒有寫出新報告；以 Operator 預設每日重新掃描來看，代表它已經停止運作 |

卡片另外顯示 `Reports`（報告數量）、`Newest report`（最新報告時間）與 `Workloads not fully scanned`（未完整掃描的工作負載數）。安裝與排查方式見 [安裝 Trivy Operator](../installation/trivy-operator.md)。

---

## 遺失的事件

來源已連線不代表每一筆事件都送到了。各來源在自 K8s Sentinel 啟動以來有遺失事件時，卡片顯示遺失的數量與最後一次遺失的時間；最近五分鐘內有遺失的來源標示為 `Losing Events`（Hubble 為 `Losing Flows`），Dashboard 的 Event Sources 卡片同時轉為紅色並列出該來源。

| 來源 | 計算的內容 |
|---|---|
| **Tetragon** | 各 agent 自己的丟棄計數：kernel buffer 或 agent 的佇列已滿，或 K8s Sentinel 讀取得太慢。從 agent 的 metrics Port 讀取（2112，可用環境變數 `TETRAGON_METRICS_PORT` 變更）。讀不到 metrics 的 agent 不顯示數量 |
| **Hubble** | Hubble 送出的遺失事件通知 |
| **K8s Sentinel 本身** | 等待寫入 Security Events 列表的事件超過 16 MiB 時放棄的事件。Security Events 頁面另外以一行顯示遺失的數量，見 [Security Events 遺失的事件](./notifications.md#遺失的事件) |
| **API Server** | forwarder 連不上 K8s Sentinel 時，超過保留上限（5000 筆）而放棄的事件 |

遺失的事件不在任何列表中，也無法復原。這個數量代表該節點在該時間的事件列表不完整。

---

## 串流異常時的行為

- 下列任一情況，Dashboard 立即出現紅色警示 banner：Tetragon 或流量串流中斷、**API server** 卡片的狀態為 Refused 或 Stopped、某一台 API Server 沒有送出 audit log、Hubble Relay 連不到某個節點
- Tetragon 統計卡片反映的是串流狀態，不是單純的 Pod readiness
- 單一 Tetragon Agent 無法連線**不會中斷其他節點的事件收集**，之後才加入的節點也會自動連上；已下線縮編的節點會自動從清單移除
- 串流恢復後，該來源的失敗計數自動歸零
- 程式化存取：`GET /api/ingestion/health` 回傳所有來源的即時狀態。逐台列出 API Server 時，每一台是一個 kind 為 `audit-apiserver` 的來源，取代單一的 `audit-webhook` 來源

:::warning
節點的卡片顯示 `Reconnecting` 時，K8s Sentinel 沒有收到該節點的事件，這段時間不會被記錄。Agent 的 Pod 沒有執行時，該節點上的 Tracing Policy 不生效。依序檢查：該節點的 Tetragon Pod 是否正在執行、Tetragon gRPC 位址（`0.0.0.0:54321`，見[安裝 Tetragon](../installation/tetragon-install.md)）、NetworkPolicy 是否擋住 K8s Sentinel 到節點的連線、TLS 設定是否相符。
:::
