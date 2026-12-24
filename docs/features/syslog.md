---
id: syslog
title: 設定 Syslog 轉送
sidebar_position: 15
---

# 設定 Syslog 轉送

本頁說明如何在「**Settings → Syslog**」建立、測試、修改、停用與刪除 Syslog 轉送設定，把 Security Events、Admission Events 與 Audit Log 送到外部的 Syslog 伺服器（rsyslog、syslog-ng）。列表欄位、表單欄位與協定見 [Syslog 參考](./syslog-reference.md)。

以下操作需要 Notifications 的 Manage 權限。勾選了 `Audit Log` 的設定另外需要 System 的 View 權限。

![Syslog 頁面，三項設定以表格列出，Event type 欄列出各自轉送的內容，其中一項的 Status 欄顯示 Audit Log behind since 與時間](/img/features/syslog/overview.png)

## 建立 Syslog 設定

1. 進入「**Settings → Syslog**」，點擊頁面右上角的「**+ New Config**」。
2. 填寫 **Name**。
3. 在 **Host** 填入 Syslog 伺服器的 IP 位址或主機名稱，例如 `syslog.example.com`。
4. 在 **Port** 填入 Syslog 服務的 Port。
5. 在 **Protocol** 選擇 `UDP` 或 `TCP`。
6. 在 **Event type** 勾選 `Security Events`、`Admission Events`、`Audit Log`，至少一項。勾選 `Audit Log` 時的必要設定見 [轉送 Audit Log](#轉送-audit-log)。
7. 勾選了 `Security Events` 或 `Admission Events` 時，在 **Severity** 勾選 `Warning`、`Critical`，至少一項。
8. 只轉送部分 Namespace 的事件時，在 **Namespaces (comma-separated)** 填入 Namespace 名稱，以逗號分隔。留空時欄位顯示 `All namespaces`，表示所有 Namespace。
9. 只轉送部分 Policy 的事件時，在 **Policies (comma-separated)** 填入 Policy 名稱，以逗號分隔。留空時欄位顯示 `All policies`，表示所有 Policy。
10. 按表單右下方的「**Save**」。

只勾選 `Audit Log` 時，表單沒有 **Severity**、**Namespaces** 與 **Policies** 三個欄位。

![New Syslog Config 表單，Event type 有 Security Events、Admission Events 與 Audit Log 三個選項](/img/features/syslog/new-config.png)

儲存成功時顯示 `Syslog config created.`，並回到列表。設定被伺服器拒絕時，頁面顯示原因，表單保持開啟。

## 轉送 Audit Log

:::danger[設定的 Host 必須是 Syslog 接收端本身]
只有在 K8s Sentinel 的 TCP 連線終止於 Syslog 接收端本身時，才保證每一筆紀錄送達。經由會終止 TCP 連線的 Proxy 或負載平衡器（HAProxy 的 `mode tcp`、nginx 的 `stream`）時，沒有任何保證，頁面也不會顯示任何狀態：接收端停止或卡住期間送出的紀錄會遺失。本版不支援 RELP。見 [Audit Log 的 Syslog 轉送參考](./audit-log-syslog-reference.md)。
:::

1. 確認登入的帳號有 Notifications 的 Manage 與 System 的 View 權限。
2. 把 Syslog 接收端的訊息大小上限設為 128 KiB。rsyslog 在設定檔中載入輸入模組之前加入：

   ```text
   $MaxMessageSize 128k
   ```

3. 依 [建立 Syslog 設定](#建立-syslog-設定) 建立設定，或依 [修改 Syslog 設定](#修改-syslog-設定) 開啟既有的設定：
   - **Host** 填入 Syslog 接收端本身的位址
   - **Protocol** 選擇 `TCP`
   - **Event type** 勾選 `Audit Log`
4. 按「**Save**」。
5. 在 Syslog 接收端確認收到 app-name 為 `sentinel-audit` 的訊息。第一則是步驟 4 這次變更本身的紀錄，`action` 為 `Create syslog config` 或 `Update syslog config`。
6. 在接收端以訊息中的 `id` 去除重複。同一筆紀錄可能送達超過一次。

勾選之前已經寫入的紀錄不會送出。

設定列表的 **Status** 欄顯示 **Audit Log behind since** 時，見 [故障排除](../troubleshooting.md#syslog-設定顯示-audit-log-behind-since)。

## 測試 Syslog 設定

在列表中點擊該設定列的「**Test**」。K8s Sentinel 立即向該設定的伺服器送出一則測試訊息，頁面顯示結果。使用 UDP 時，測試無法察覺不存在的伺服器，見 [協定](./syslog-reference.md#協定)。

## 修改 Syslog 設定

1. 在列表中點擊該設定列的「**Edit**」。
2. 修改欄位。
3. 按「**Save**」。

儲存成功時顯示 `Syslog config updated.`。

## 停用與啟用 Syslog 設定

在列表中點擊該設定列的「**Disable**」。**Status** 欄變為 `Disabled`，這項設定不再轉送事件。再點擊「**Enable**」即恢復。

勾選了 `Audit Log` 的設定在啟用後收到停用期間的所有紀錄。

## 刪除 Syslog 設定

1. 在列表中點擊該設定列的「**Delete**」。
2. 在確認對話框按「**Delete**」。

刪除勾選了 `Audit Log` 的設定，或取消勾選 `Audit Log`，該設定的轉送位置不會保留，見 [停用、取消勾選與刪除](./audit-log-syslog-reference.md#停用取消勾選與刪除)。
