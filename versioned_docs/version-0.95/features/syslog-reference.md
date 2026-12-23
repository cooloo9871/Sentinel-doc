---
id: syslog-reference
title: Syslog 參考
---

# Syslog 參考

「**Settings → Syslog**」頁面的列表、表單與協定。操作步驟見 [設定 Syslog 轉送](./syslog.md)。

查看這個頁面需要 Notifications 的 View 權限，內建的 Viewer 沒有這項權限，見 [角色與權限](./roles.md)。「**+ New Config**」與 **Actions** 欄需要 Notifications 的 Manage 權限。被限制在部分 Namespace 的帳號看不到這個頁面。

## 設定列表

每一項設定是表格中的一列。已停用的設定以較淡的顏色顯示。沒有任何設定時，頁面顯示 `No syslog configs.`。

| 欄位 | 內容 |
|---|---|
| **Name** | 設定的名稱 |
| **Host** | Syslog 伺服器，格式為 `<主機>:<Port>`，後面標示協定 `UDP` 或 `TCP` |
| **Severity** | 轉送的嚴重性：`Warning`、`Critical` |
| **Namespaces** | 轉送的 Namespace。沒有指定時為 `All` |
| **Policies** | 轉送的 Policy。沒有指定時為 `All` |
| **Status** | `Enabled` 或 `Disabled`，以及送達狀態，見下方 |
| **Actions** | **Test**、**Edit**、**Disable**（已停用的設定為 **Enable**）、**Delete** |

### 送達狀態

自 K8s Sentinel 啟動以來有訊息沒有送達的設定，在 **Status** 欄標示 **N not delivered**（N 為數量）。滑鼠懸停可看到最後一次的錯誤與時間，例如 Syslog 伺服器拒絕連線。

| 顏色 | 意義 |
|---|---|
| 紅色 | 最近一次送出也失敗 |
| 琥珀色 | 失敗之後已經有訊息成功送達 |

## 設定表單

「**+ New Config**」與「**Edit**」開啟的表單有獨立的網址。編輯時頁面標題為 `Edit <設定名稱>`。

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | 是 | 設定的名稱 |
| **Host** | 是 | Syslog 伺服器的 IP 位址或主機名稱 |
| **Port** | 是 | Syslog 服務的 Port，範圍 1 到 65535，預設為 `514` |
| **Protocol** | 是 | `UDP` 或 `TCP`，見 [協定](#協定) |
| **Event type** | 是 | `Security Events`（Tetragon 安全事件）、`Admission Events`（Admission Policy 違規）。至少勾選一項 |
| **Severity** | 是 | `Warning`、`Critical`。至少勾選一項 |
| **Namespaces (comma-separated)** | 否 | Namespace 名稱。留空時欄位顯示 `All namespaces`，轉送所有 Namespace 的事件 |
| **Policies (comma-separated)** | 否 | Policy 名稱。留空時欄位顯示 `All policies`，轉送所有 Policy 的事件 |

**Namespaces** 與 **Policies** 欄位中，逗號、空白、分號與換行都會被當成名稱之間的分隔。離開欄位時，欄位改為顯示以逗號分隔的清單，也就是實際儲存的內容。

**Name** 與 **Host** 未填，或 **Event type**、**Severity** 沒有勾選任何一項時，「**Save**」無法按。伺服器也會檢查設定內容，被拒絕時頁面顯示原因。

先前儲存、但不符合上述條件的設定，必須先編輯補齊，才能啟用或停用。

## 協定

| 協定 | 行為 |
|---|---|
| **UDP** | 不建立連線，不保證送達。不論成功或失敗都沒有回應，因此不存在的 Syslog 伺服器不會被察覺 |
| **TCP** | 建立連線後傳送。伺服器拒絕連線時會記錄為沒有送達 |
