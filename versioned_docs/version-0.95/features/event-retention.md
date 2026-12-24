---
id: event-retention
title: 設定事件保留（Event Retention）
sidebar_position: 16
---

# 設定事件保留（Event Retention）

本頁說明如何在「**Settings → Event Retention**」變更 Security Events、Admission Events 與 Network Topology 連線歷史的保留設定。各欄位的範圍、預設值、訊息與清除方式見 [Event Retention 參考](./event-retention-reference.md)。

變更設定需要 System 的 Manage 權限。

![Event Retention 頁面，Security Events、Admission Events 與 Network Topology 三個區塊，Save 在右下方](/img/v0.95/features/retention/overview.png)

## 變更保留設定

1. 進入「**Settings → Event Retention**」。
2. 在 **Security Events**、**Admission Events** 或 **Network Topology** 區塊修改欄位。每個欄位的名稱帶有可接受的範圍，例如 `Keep for (1–90 days)`。
3. 按頁面右下方的「**Save**」。

「**Save**」只在有欄位與已儲存的值不同時可以按，並且只送出有變更的區塊。全部儲存成功時顯示：

```text
Retention updated.
```

## 處理被拒絕的設定

其中一個區塊被拒絕時，其他區塊仍會儲存。訊息列出已儲存與未儲存的區塊，例如：

```text
Saved: Security Events. Not saved: Network Topology.
```

被拒絕的區塊保留輸入的值，並在區塊內顯示原因，例如 `Not saved: days must be 1–7`。

1. 把該區塊的值改到欄位名稱所示的範圍內。
2. 按「**Save**」。這一次只送出這個區塊。

## 處理未確認的設定

區塊顯示 `Not confirmed: <原因>` 時，儲存的請求失敗或沒有得到回應，頁面也無法向伺服器讀回這項設定，因此不知道它是否已經儲存。「**Save**」會保持可以按的狀態。

1. 等 K8s Sentinel 恢復連線。
2. 按「**Save**」。
