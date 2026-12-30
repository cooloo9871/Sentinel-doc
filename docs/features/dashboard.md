---
id: dashboard
title: Dashboard 總覽
sidebar_position: 1
---

# Dashboard 總覽

## 功能說明

Dashboard 是登入 K8s Sentinel 後的首頁，以「**Overview**」頁面呈現叢集安全狀態的即時快照。您可以快速掌握事件來源是否正常送出資料、安全事件數量與 Admission 違規情況，以及處於 Protect 模式的 Policy 數量，並預覽最新的 Tracing Policy、Admission Policy、Network Policy、Quarantine 隔離狀態與弱點掃描摘要。

---

## 統計卡片總覽

登入後，Dashboard 頂部會顯示四個統計卡片：

![Dashboard 統計卡片](/img/features/dashboard/overview.png)

| 卡片名稱 | 說明 |
|---|---|
| **Event Sources** | 正在送出資料的事件來源數量與總數（例如 `3 / 3`），每一種來源計算一次：Tetragon、流量串流（Hubble 或 flow agent）、API Server（它的 audit log）與 Trivy Operator。叢集沒有的流量串流或 Trivy Operator 不計入，API Server 在每一個叢集上都計入。任一來源沒有送出資料時以紅色顯示，只有 API Server 最近 24 小時沒有送出任何批次時以灰色顯示 `No API server events`。串流（Tetragon 或流量串流）中斷、audit log 被拒絕或已停止、某一台 API Server 沒有送出 audit log，或 Hubble Relay 連不到某個節點時，Dashboard 另外會出現紅色警示 banner。各來源的詳細狀態在「Cluster → Event Sources」頁面 |
| **Security Events** | Tetragon 偵測到的 kprobe 安全事件總數，細分 `Critical: N / Warning: N` |
| **Admission Events** | ValidatingAdmissionPolicy 違規事件總數，細分 `Critical: N / Warning: N` |
| **Policies in Protect** | 處於 Protect 模式的 Tracing Policy 數量與總數（例如 `2 / 4`）；有任何 Policy 處於 Protect 時以紅色顯示 |

Event Sources 卡片判斷各來源是否正在送出資料的方式：

| 來源 | 視為正在送出資料的條件 |
|---|---|
| **Tetragon** | 每一個節點的 agent 都已就緒、事件串流已連線，而且最近五分鐘內沒有遺失事件。不符合時，卡片會列出有問題的節點 |
| **流量串流** | Hubble Relay 或 flow agent 的串流已連線，最近五分鐘內沒有遺失 flow，而且 Hubble Relay 連得到每一個節點。連不到時，卡片會列出節點名稱 |
| **API Server** | API Server 的批次正在送達。逐台列出 API Server 的叢集，條件是每一台的批次都在送達。在有 audit forwarder 的叢集（OpenShift）上，條件是每一個節點的 forwarder 都在回報，而且最近五分鐘內沒有放棄事件 |
| **Trivy Operator** | 報告可以讀取，且最近 7 天內有寫出新的報告 |

API Server 沒有送出資料時，卡片顯示的內容：

| 卡片顯示 | 顏色 | 意義 |
|---|---|---|
| `API Server refused` | 紅色 | 請求因為 Token 被拒絕，沒有任何批次被收下 |
| `API Server stopped` | 紅色 | 批次曾經送達，之後停止了 |
| `API Server on <節點>` | 紅色 | 部分 API Server 的批次送達，所列節點上的 API Server 沒有送出。有 audit forwarder 的叢集上，所列節點的 forwarder 沒有回報 |
| `No API server events` | 灰色 | 最近 24 小時沒有送出任何批次。此時 Admission Events 不完整 |

批次仍然送達時，被拒絕的請求不會讓卡片變成紅色。

![Dashboard 顯示紅色警示 banner，Event Sources 卡片顯示 API Server refused](/img/features/dashboard/api-server-refused.png)

紅色警示 banner 只在 Agent 的串流失敗之後才列出該 Agent。K8s Sentinel 啟動後一直沒有啟動的 Agent Pod 列在 Event Sources 卡片與 Event Sources 頁面，不在 banner 中。

各狀態的處理步驟見 [排除 Audit Log 沒有送達的問題](../installation/audit-webhook-troubleshooting.md)。

各來源遺失的數量與時間顯示在 Event Sources 頁面，見 [遺失的事件](./namespace-view.md#遺失的事件)。

Dashboard 只會顯示帳號的 [角色](./roles.md) 可以查看的卡片與清單。

---

## Vulnerabilities 卡片

![Dashboard 的 Vulnerabilities 卡片](/img/features/dashboard/vulnerabilities-card.png)

Dashboard 會顯示 **Vulnerabilities** 卡片，資料來自 Trivy Operator 的掃描報告（見 [工作負載弱點](./vulnerabilities.md)）：

- **Critical 與 High 弱點總數**
- 同時具有 Critical 弱點且**對外暴露**的工作負載數（大於 0 時以紅色顯示）
- **未完整掃描**的工作負載數
- 最該優先修補的 **5 個工作負載**，欄位為 `Workload`、`Namespace`、`Critical`、`High`、`Fixable`，對外暴露者帶 `Exposed` 徽章

此卡片**一律顯示**：沒有掃描器時會寫明「Scanning is not enabled」，不會呈現一張可能被誤認為「叢集很乾淨」的空表格。點擊卡片右上角的按鈕可跳轉至 Vulnerabilities 頁面。

---

## Tracing Policy 預覽

Dashboard 中段會顯示最新建立的 Tracing Policy（最多 4 筆），包含 Name、Scope、Mode、Namespace 與建立時間。點擊右上角「**View all →**」可跳轉至完整的 Tracing Policy 列表頁。

若叢集中尚未建立任何 TracingPolicy，該區塊會顯示「**Create your first policy**」引導按鈕。

![Create your first policy 按鈕](/img/features/dashboard/create-first-policy.png)

---

## Admission Policy 預覽

Dashboard 下段會顯示 Admission Policy 的摘要（Policy 數與 Binding 數）。若尚未建立，會顯示「No admission policies」提示。點擊「**View all →**」可跳轉至 Admission Policy 頁面。

---

## Network Policy 預覽

顯示叢集內 Cilium Network Policy 的數量摘要。若尚未建立，會顯示「No network policies」提示。點擊「**View all →**」可跳轉至 [Network Policy](./network-policy.md) 頁面。

---

## Quarantine 隔離狀態

顯示目前被隔離的 Pod 概況。有 Pod 的隔離尚未生效時，卡片顯示 `N pods quarantined, M still on the network`，見 [隔離狀態](./quarantine.md#隔離狀態)。若沒有任何 Pod 被隔離，會顯示「Nothing is quarantined」。點擊「**View all →**」可跳轉至 [Quarantine](./quarantine.md) 頁面。

---

## 資料更新

Dashboard 統計數據由後端定期向 Kubernetes API Server 查詢後快取。點擊頁面右上角的「**Refresh**」按鈕可手動觸發即時查詢，確保數據反映叢集當前狀態。
