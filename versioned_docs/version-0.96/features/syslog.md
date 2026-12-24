---
id: syslog
title: 設定 Syslog 轉送
sidebar_position: 15
---

# 設定 Syslog 轉送

本頁說明如何在「**Settings → Syslog**」建立、測試、修改、停用與刪除 Syslog 轉送設定，把 Security Events 與 Admission Events 送到外部的 Syslog 伺服器（rsyslog、syslog-ng）。列表欄位、表單欄位與協定見 [Syslog 參考](./syslog-reference.md)。

以下操作需要 Notifications 的 Manage 權限。

![Syslog 頁面，設定以表格列出，每一列有 Test、Edit、Disable 與 Delete](/img/v0.96/features/syslog/overview.png)

## 建立 Syslog 設定

1. 進入「**Settings → Syslog**」，點擊頁面右上角的「**+ New Config**」。
2. 填寫 **Name**。
3. 在 **Host** 填入 Syslog 伺服器的 IP 位址或主機名稱，例如 `syslog.example.com`。
4. 在 **Port** 填入 Syslog 服務的 Port。
5. 在 **Protocol** 選擇 `UDP` 或 `TCP`。
6. 在 **Event type** 勾選 `Security Events`、`Admission Events`，至少一項。
7. 在 **Severity** 勾選 `Warning`、`Critical`，至少一項。
8. 只轉送部分 Namespace 的事件時，在 **Namespaces (comma-separated)** 填入 Namespace 名稱，以逗號分隔。留空時欄位顯示 `All namespaces`，表示所有 Namespace。
9. 只轉送部分 Policy 的事件時，在 **Policies (comma-separated)** 填入 Policy 名稱，以逗號分隔。留空時欄位顯示 `All policies`，表示所有 Policy。
10. 按表單右下方的「**Save**」。

![New Syslog Config 表單](/img/v0.96/features/syslog/new-config.png)

儲存成功時顯示 `Syslog config created.`，並回到列表。設定被伺服器拒絕時，頁面顯示原因，表單保持開啟。

## 測試 Syslog 設定

在列表中點擊該設定列的「**Test**」。K8s Sentinel 立即向該設定的伺服器送出一則測試訊息，頁面顯示結果。使用 UDP 時，測試無法察覺不存在的伺服器，見 [協定](./syslog-reference.md#協定)。

## 修改 Syslog 設定

1. 在列表中點擊該設定列的「**Edit**」。
2. 修改欄位。
3. 按「**Save**」。

儲存成功時顯示 `Syslog config updated.`。

## 停用與啟用 Syslog 設定

在列表中點擊該設定列的「**Disable**」。**Status** 欄變為 `Disabled`，這項設定不再轉送事件。再點擊「**Enable**」即恢復。

## 刪除 Syslog 設定

1. 在列表中點擊該設定列的「**Delete**」。
2. 在確認對話框按「**Delete**」。
