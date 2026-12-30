---
id: syslog-reference
title: Syslog 參考
---

# Syslog 參考

「**Settings → Syslog**」頁面的列表、表單與協定。操作步驟見 [設定 Syslog 轉送](./syslog.md)。Audit Log 的訊息格式、送達的保證範圍與已知限制見 [Audit Log 的 Syslog 轉送參考](./audit-log-syslog-reference.md)。

查看這個頁面需要 Notifications 的 View 權限，內建的 Viewer 沒有這項權限，見 [角色與權限](./roles.md)。「**+ New Config**」與 **Actions** 欄需要 Notifications 的 Manage 權限。建立、修改或刪除勾選了 `Audit Log` 的設定，以及在設定上勾選 `Audit Log`，另外需要 System 的 View 權限，缺少時請求以 HTTP `403` 拒絕。被限制在部分 Namespace 的帳號看不到這個頁面。

## 設定列表

每一項設定是表格中的一列。已停用的設定以較淡的顏色顯示。沒有任何設定時，頁面顯示 `No syslog configs.`。

| 欄位 | 內容 |
|---|---|
| **Name** | 設定的名稱 |
| **Host** | Syslog 伺服器，格式為 `<主機>:<Port>`，後面標示協定 `UDP` 或 `TCP` |
| **Event type** | 轉送的內容：`Security Events`、`Admission Events`、`Audit Log` |
| **Severity** | 轉送的嚴重性：`Warning`、`Critical`。只轉送 Audit Log 的設定為空白 |
| **Namespaces** | 轉送的 Namespace。沒有指定時為 `All`。只轉送 Audit Log 的設定為空白 |
| **Policies** | 轉送的 Policy。沒有指定時為 `All`。只轉送 Audit Log 的設定為空白 |
| **Status** | `Enabled` 或 `Disabled`，以及送達狀態與 Audit Log 的落後狀態，見下方 |
| **Actions** | **Test**、**Edit**、**Disable**（已停用的設定為 **Enable**）、**Delete** |

### 送達狀態

自 K8s Sentinel 啟動以來有訊息沒有送達的設定，在 **Status** 欄標示 **N not delivered**（N 為數量）。滑鼠懸停可看到最後一次的錯誤與時間，例如 Syslog 伺服器拒絕連線。

| 顏色 | 意義 |
|---|---|
| 紅色 | 最近一次送出也失敗 |
| 琥珀色 | 失敗之後已經有訊息成功送達 |

Audit Log 的紀錄不計入這個標示，另以下方的落後狀態顯示。

### Audit Log 的落後狀態

勾選了 `Audit Log` 的設定尚未收到 Audit Log 到最新一筆為止的紀錄時，**Status** 欄以紅色標示 **Audit Log behind since** 與時間，例如 `Audit Log behind since 2026/12/24 10:07:56`。

| 項目 | 內容 |
|---|---|
| 時間 | 該設定尚未收到的最舊一筆紀錄的時間 |
| 滑鼠懸停 | 最後一次的錯誤，例如連線被拒絕 |
| 出現的時間 | 一批紀錄送出超過 5 秒仍未送達 |
| 消失的時間 | 該設定收到到最新一筆為止的紀錄 |

經由會終止 TCP 連線的 Proxy 或負載平衡器轉送時，接收端停止或卡住也不會出現這個標示，見 [Audit Log 的 Syslog 轉送參考](./audit-log-syslog-reference.md)。

## 設定表單

「**+ New Config**」與「**Edit**」開啟的表單有獨立的網址。編輯時頁面標題為 `Edit <設定名稱>`。

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | 是 | 設定的名稱 |
| **Host** | 是 | Syslog 伺服器的 IP 位址或主機名稱 |
| **Port** | 是 | Syslog 服務的 Port，範圍 1 到 65535，預設為 `514` |
| **Protocol** | 是 | `UDP` 或 `TCP`，見 [協定](#協定) |
| **Event type** | 是 | `Security Events`（Tetragon 安全事件）、`Admission Events`（Admission Policy 違規）、`Audit Log`（[Audit Log](./audit-log.md) 的每一筆紀錄）。至少勾選一項 |
| **Severity** | 是 | `Warning`、`Critical`。至少勾選一項。只套用到 Security Events 與 Admission Events |
| **Namespaces (comma-separated)** | 否 | Namespace 名稱。留空時欄位顯示 `All namespaces`，轉送所有 Namespace 的事件。只套用到 Security Events 與 Admission Events |
| **Policies (comma-separated)** | 否 | Policy 名稱。留空時欄位顯示 `All policies`，轉送所有 Policy 的事件。只套用到 Security Events 與 Admission Events |

**Event type** 只勾選 `Audit Log` 時，表單不顯示 **Severity**、**Namespaces** 與 **Policies**。Audit Log 整份轉送，不經過這三個欄位篩選。

**Namespaces** 與 **Policies** 欄位中，逗號、空白、分號與換行都會被當成名稱之間的分隔。離開欄位時，欄位改為顯示以逗號分隔的清單，也就是實際儲存的內容。

**Name** 與 **Host** 未填，**Event type** 沒有勾選任何一項，或勾選了 `Security Events`、`Admission Events` 而 **Severity** 沒有勾選任何一項時，「**Save**」無法按。伺服器也會檢查設定內容，被拒絕時頁面顯示原因。

先前儲存、但不符合上述條件的設定，必須先編輯補齊，才能啟用或停用。

## 協定

Security Events 與 Admission Events 的訊息：

| 協定 | 行為 |
|---|---|
| **UDP** | 不建立連線，不保證送達。不論成功或失敗都沒有回應，因此不存在的 Syslog 伺服器不會被察覺 |
| **TCP** | 建立連線後傳送。伺服器拒絕連線時會記錄為沒有送達 |

每一個 Syslog 設定有自己的佇列，最多 4 MiB，Security Events 與 Admission Events 依進入的順序送出：

| 情況 | 行為 |
|---|---|
| 接收端緩慢或沒有回應 | 只影響這一個設定，不影響其他設定，也不影響事件列表 |
| 佇列已滿 | 先放棄等待中最舊的 Warning，再放棄 Critical。放棄的數量記錄在 K8s Sentinel 的 log |
| 設定在事件等待期間被刪除或停用 | 等待中的事件不再送出 |
| 設定在事件等待期間被變更 | 輪到送出時，以設定當時的 Severity、Namespaces、Policies 與 Event type 重新判斷每一筆等待中的事件，並送到設定當時的位址 |

Audit Log 的訊息：

| 協定 | 行為 |
|---|---|
| **UDP** | 不建立連線，送出就算送達，無法得知訊息是否到達。超過 2048 bytes 的紀錄被截短並標示 `"truncated":true` |
| **TCP** | 每一批紀錄使用一條連線，接收端讀完並關閉連線後才算送達，否則整批重新送出。只有在連線終止於 Syslog 接收端本身時才保證送達 |

完整的行為見 [Audit Log 的 Syslog 轉送參考](./audit-log-syslog-reference.md#協定)。
