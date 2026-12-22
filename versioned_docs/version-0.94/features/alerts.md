---
id: alerts
title: 告警通知（Alerts）
sidebar_position: 14
---

# 告警通知（Alerts）

## 功能說明

Alerts 頁面允許使用者設定 **Webhook 告警規則**，當 Security Events 或 Admission Events 中出現符合條件的事件時，K8s Sentinel 會自動透過 HTTP POST 將告警訊息推送至指定的 Webhook URL。訊息內容為 **Slack 格式**，可直接用於 Slack Incoming Webhook，或任何接受 Slack 格式的服務。

---

## 查看告警規則

進入「**Settings → Alerts**」頁面後，所有已設定的告警規則會以列表形式呈現。

![Alerts 頁面](/img/v0.94/features/alerts/overview.png)

自 K8s Sentinel 啟動以來有訊息沒有送達的規則，會標示 **N not delivered**（N 為數量），滑鼠懸停可看到最後一次的錯誤與時間。原因包含 Webhook 回應錯誤、Webhook 無法連線，或告警數量超過能送出的上限。顯示的錯誤不包含 Webhook URL。

| 顏色 | 意義 |
|---|---|
| 紅色 | 最近一次送出也失敗 |
| 琥珀色 | 失敗之後已經有訊息成功送達 |

Alerts 與 Syslog 需要 Notifications 權限，內建的 Viewer 無法讀取，見 [角色與權限](./roles.md)。只有 View 權限的帳號與系統 log 只會看到 Webhook URL 的**主機名稱**，完整 URL（含其中的 token）需要 Manage 權限才看得到。

---

## 建立新告警規則

點擊頁面右上角的「**+ New Rule**」按鈕，進入告警規則建立頁面。

![新增告警規則表單](/img/v0.94/features/alerts/new-rule.png)

**表單欄位說明：**

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | ✅ | 告警規則的顯示名稱，用於識別此規則的用途 |
| **Cooldown (minutes)** | ✅ | 同一規則的最小觸發間隔（分鐘），防止短時間內大量重複推送；預設為 5 分鐘 |
| **Webhook URL** | ✅ | 接收告警的 Webhook 端點，必須以 `http://` 或 `https://` 開頭並包含主機名稱，例如 Slack Incoming Webhook URL |
| **Event Type** | ✅ | 至少勾選一項觸發來源：`Security Events`（Tetragon kprobe 事件）、`Admission Events`（Admission Policy 違規） |
| **Severity** | ✅ | 至少勾選一項要觸發告警的嚴重性等級：`warning`、`critical` |
| **Namespaces** | - | 以逗號分隔的 Namespace 名稱；留空表示監控所有 Namespace |
| **Policies** | - | 以逗號分隔的 Policy 名稱；留空表示監控所有 Policy |

填寫完成後點擊「**Save**」儲存告警規則。必填欄位未填時無法儲存。伺服器也會檢查規則內容，被拒絕時頁面會顯示原因，例如 `webhook URL must start with http:// or https:// and name a host`。

先前儲存、但不符合上述條件的規則，必須先編輯補齊，才能啟用或停用。

---

## 告警推送原理

當新的安全事件進入 K8s Sentinel 且符合告警規則條件時，後端會：

1. 比對事件的 Namespace、Policy 名稱與嚴重性是否符合規則設定
2. 檢查是否在 Cooldown 期間內（避免重複推送）
3. 構建告警訊息 Payload 並以 HTTP POST 方式送出至 Webhook URL

**推送節流與重試：** 所有事件觸發的告警（Security 與 Admission）都會經過一個有界佇列，交由**單一送信程序**依序送出：

- 每個 Webhook 約**每秒一則**，事件爆量不會變成大量並發 POST 而觸發對方的速率限制
- 收到 **HTTP 429** 時依 `Retry-After` 退避並重試數次；**5xx** 也會重試（通常是暫時性錯誤）；4xx（例如 Webhook 已被刪除）不重試
- 佇列滿時丟棄並記錄 log，不會無限占用記憶體
- 手動的「**Test**」按鈕不經佇列、同步送出，UI 能立即得到成功/失敗結果

:::note[Slack 的速率限制是以 App 為單位]
兩條規則指向同一個 Slack App 的不同 Webhook URL，仍共用同一個限額。若先前已因爆量進入限流視窗，需等其自然消退。
:::

---

## 支援的 Webhook 平台

K8s Sentinel 送出的告警 Payload 為 **Slack 格式**，各平台的支援情況如下：

| 平台 | 支援 | 說明 |
|---|---|---|
| **Slack** | ✅ | 使用 Slack Incoming Webhook URL 即可接收告警訊息 |
| **Discord** | ✅ | 在 Discord Webhook URL 結尾加上 `/slack`，Discord 即會接受 Slack 格式的 Payload |
| **Microsoft Teams** | ❌ | 不支援：Teams 需要自己的卡片格式，無法解讀 Slack 格式的 Payload |
