---
id: alerts-reference
title: Alerts 參考
---

# Alerts 參考

「**Settings → Alerts**」頁面的列表、表單、送出方式與支援的平台。操作步驟見 [設定告警通知](./alerts.md)。

查看這個頁面需要 Notifications 的 View 權限，內建的 Viewer 沒有這項權限，見 [角色與權限](./roles.md)。「**+ New Rule**」與 **Actions** 欄需要 Notifications 的 Manage 權限。被限制在部分 Namespace 的帳號看不到這個頁面。

只有 View 權限的帳號與系統 log 只會看到 Webhook URL 的**主機名稱**。完整 URL（含其中的 token）需要 Manage 權限才看得到。

## 規則列表

每一條規則是表格中的一列。已停用的規則以較淡的顏色顯示。沒有任何規則時，頁面顯示 `No alert rules.`。

| 欄位 | 內容 |
|---|---|
| **Name** | 規則的名稱 |
| **Webhook URL** | 接收告警的端點 |
| **Severity** | 規則涵蓋的嚴重性：`Warning`、`Critical` |
| **Namespaces** | 規則涵蓋的 Namespace。沒有指定時為 `All` |
| **Policies** | 規則涵蓋的 Policy。沒有指定時為 `All` |
| **Cooldown** | 兩次送出之間的最短間隔，例如 `5 min`。為 0 時顯示 `None` |
| **Status** | `Enabled` 或 `Disabled`，以及送達狀態，見下方 |
| **Actions** | **Test**、**Edit**、**Disable**（已停用的規則為 **Enable**）、**Delete** |

### 送達狀態

自 K8s Sentinel 啟動以來有訊息沒有送達的規則，在 **Status** 欄標示 **N not delivered**（N 為數量）。滑鼠懸停可看到最後一次的錯誤與時間。原因包含 Webhook 回應錯誤、Webhook 無法連線，或告警數量超過能送出的上限。顯示的錯誤不包含 Webhook URL。

| 顏色 | 意義 |
|---|---|
| 紅色 | 最近一次送出也失敗 |
| 琥珀色 | 失敗之後已經有訊息成功送達 |

## 規則表單

「**+ New Rule**」與「**Edit**」開啟的表單有獨立的網址。編輯時頁面標題為 `Edit <規則名稱>`。

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | 是 | 規則的名稱 |
| **Webhook URL** | 是 | 接收告警的端點。必須以 `http://` 或 `https://` 開頭並包含主機名稱 |
| **Event type** | 是 | `Security Events`（Tetragon 安全事件）、`Admission Events`（Admission Policy 違規）。至少勾選一項，預設兩項都勾選 |
| **Severity** | 是 | `Warning`、`Critical`。至少勾選一項，預設兩項都勾選 |
| **Namespaces (comma-separated)** | 否 | Namespace 名稱。留空時欄位顯示 `All namespaces`，規則涵蓋所有 Namespace |
| **Policies (comma-separated)** | 否 | Policy 名稱。留空時欄位顯示 `All policies`，規則涵蓋所有 Policy |
| **Cooldown (minutes)** | 否 | 同一條規則兩次送出之間的最短間隔，單位為分鐘。預設為 `5` |

**Namespaces** 與 **Policies** 欄位中，逗號、空白、分號與換行都會被當成名稱之間的分隔。離開欄位時，欄位改為顯示以逗號分隔的清單，也就是實際儲存的內容。

必填欄位未填時「**Save**」無法按。伺服器也會檢查規則內容，被拒絕時頁面顯示原因，例如 `webhook URL must start with http:// or https:// and name a host`。

先前儲存、但不符合上述條件的規則，必須先編輯補齊，才能啟用或停用。

## 告警的送出方式

新的事件進入 K8s Sentinel 時，對每一條已啟用的規則：

1. 比對事件的種類、嚴重性、Namespace 與 Policy 名稱是否符合規則。
2. 檢查規則是否仍在 Cooldown 期間內。在期間內時不送出。
3. 組成 Slack 格式的訊息，以 HTTP POST 送到 Webhook URL。

每一個 Webhook 有自己的佇列，最多 4 MiB，依事件進入的順序送出。一個沒有回應的 Webhook 只影響它自己，不影響其他 Webhook，也不影響事件列表：

| 情況 | 行為 |
|---|---|
| 送出速率 | 每個 Webhook 大約每秒一則 |
| 收到 HTTP 429 | 依 `Retry-After` 等待後重試數次 |
| 收到 HTTP 5xx | 重試 |
| 收到其他 HTTP 4xx | 不重試 |
| 佇列已滿 | 先放棄等待中最舊的 Warning，再放棄 Critical。放棄的數量記錄在 K8s Sentinel 的 log，並在 Alerts 頁面計為送出失敗 |
| 大量事件 | 數千則告警依上述速率送達接收端，最後一則延後相同的秒數 |
| 規則在告警等待期間被刪除或停用 | 等待中的告警不再送出 |
| 規則在告警等待期間被變更 | 輪到送出時，以規則當時的 Severity、Namespace、Policy 與事件種類重新判斷每一則等待中的告警，並送到規則當時的 Webhook URL。送出的告警帶有它產生時的規則名稱 |
| 「**Test**」 | 不經過佇列，同步送出，頁面立即顯示成功或失敗 |

Slack 的速率限制以 App 為單位：兩條規則指向同一個 Slack App 的不同 Webhook URL 時，共用同一個限額。

## 支援的 Webhook 平台

送出的訊息為 Slack 格式。

| 平台 | 支援 | 說明 |
|---|---|---|
| **Slack** | 是 | 使用 Slack Incoming Webhook URL |
| **Discord** | 是 | 在 Discord Webhook URL 的結尾加上 `/slack` |
| **Microsoft Teams** | 否 | Teams 需要自己的卡片格式，無法解讀 Slack 格式的訊息 |
