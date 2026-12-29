---
id: alerts
title: 設定告警通知（Alerts）
sidebar_position: 14
---

# 設定告警通知（Alerts）

本頁說明如何在「**Settings → Alerts**」建立、測試、修改、停用與刪除 Webhook 告警規則。Security Events 或 Admission Events 出現符合規則的事件時，K8s Sentinel 以 HTTP POST 把 Slack 格式的訊息送到規則的 Webhook URL。列表欄位、表單欄位、送出方式與支援的平台見 [Alerts 參考](./alerts-reference.md)。

以下操作需要 Notifications 的 Manage 權限。

![Alerts 頁面，規則以表格列出，每一列有 Test、Edit、Disable 與 Delete](/img/features/alerts/overview.png)

## 建立告警規則

1. 進入「**Settings → Alerts**」，點擊頁面右上角的「**+ New Rule**」。
2. 填寫 **Name**。
3. 在 **Webhook URL** 填入接收告警的 Webhook 端點，以 `http://` 或 `https://` 開頭，例如 `https://alerts.example.com/hooks/critical`。傳送到 Discord 時，在 Discord Webhook URL 的結尾加上 `/slack`。
4. 在 **Event type** 勾選 `Security Events`、`Admission Events`，至少一項。
5. 在 **Severity** 勾選 `Warning`、`Critical`，至少一項。
6. 只針對部分 Namespace 時，在 **Namespaces (comma-separated)** 填入 Namespace 名稱，以逗號分隔。留空時欄位顯示 `All namespaces`，表示所有 Namespace。
7. 只針對部分 Policy 時，在 **Policies (comma-separated)** 填入 Policy 名稱，以逗號分隔。留空時欄位顯示 `All policies`，表示所有 Policy。
8. 在 **Cooldown (minutes)** 填入同一條規則兩次送出之間的最短間隔，單位為分鐘。
9. 按表單右下方的「**Save**」。

![New Alert Rule 表單](/img/features/alerts/new-rule.png)

儲存成功時顯示 `Alert rule created.`，並回到列表。規則被伺服器拒絕時，頁面顯示原因，表單保持開啟。

## 測試告警規則

在列表中點擊該規則列的「**Test**」。K8s Sentinel 立即送出一則測試訊息到該規則的 Webhook URL。送達時顯示：

```text
Test payload sent successfully.
```

失敗時顯示錯誤原因。

## 修改告警規則

1. 在列表中點擊該規則列的「**Edit**」。
2. 修改欄位。
3. 按「**Save**」。

儲存成功時顯示 `Alert rule updated.`。

## 停用與啟用告警規則

在列表中點擊該規則列的「**Disable**」。**Status** 欄變為 `Disabled`，這條規則不再送出告警。再點擊「**Enable**」即恢復。

## 刪除告警規則

1. 在列表中點擊該規則列的「**Delete**」。
2. 在確認對話框按「**Delete**」。
