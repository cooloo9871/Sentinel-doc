---
id: event-retention
title: 設定事件保留（Event Retention）
sidebar_position: 16
---

# 設定事件保留（Event Retention）

本頁說明如何在「**Settings → Event Retention**」變更 Security Events、Admission Events、Network Topology 連線歷史與 Audit Log 的保留設定。各欄位的範圍、預設值、訊息與清除方式見 [Event Retention 參考](./event-retention-reference.md)。

變更設定需要 System 的 Manage 權限。

![Event Retention 頁面，Security Events、Admission Events、Network Topology 與 Audit Log 四個區塊，Save 在右下方](/img/features/retention/overview.png)

## 變更保留設定

1. 進入「**Settings → Event Retention**」。
2. 在 **Security Events**、**Admission Events** 或 **Network Topology** 區塊修改欄位。Security Events 與 Admission Events 的 Warning 與 Critical 各有一個筆數上限。每個欄位的名稱帶有可接受的範圍，例如 `Keep for (1–90 days)`。**Audit Log** 區塊見 [設定 Audit Log 的保留期限](#設定-audit-log-的保留期限)。
3. 按頁面右下方的「**Save**」。

「**Save**」只在有欄位與已儲存的值不同時可以按，並且只送出有變更的區塊。全部儲存成功時顯示：

```text
Retention updated.
```

:::caution[調低筆數上限時立即刪除]
調低 **Max warning events** 或 **Max critical events** 並按下「**Save**」時，該嚴重性中超過新上限的最舊事件立即被刪除，無法復原。
:::

## 設定 Audit Log 的保留期限

Audit Log 預設永久保留。設定保留期限後，超過期限的日期會被移除。

:::caution[儲存時立即移除]
按下「**Save**」時，比新的期限更舊的日期立即被移除，無法復原。尚未 [轉送到 Syslog](./syslog.md#轉送-audit-log) 的日期也會被移除。
:::

1. 進入「**Settings → Event Retention**」。
2. 在 **Audit Log** 區塊的 **Keep for (days, 180 or more)** 填入天數，最小為 `180`。
3. 按「**Save**」。
4. 進入「**Settings → Audit Log**」，確認有一筆 `Set audit log retention`，明細的 `days` 列出變更前後的天數。有日期被移除時，另有一筆 `Days removed, older than the retention period`，見 [保留期限的紀錄](./audit-log.md#保留期限的紀錄)。

要恢復永久保留時，清空 **Keep for (days, 180 or more)**，欄位顯示 `Forever`，再按「**Save**」。

資料卷已滿時仍然可以變更這項設定。

## 處理被拒絕的設定

其中一個區塊被拒絕時，其他區塊仍會儲存。訊息列出已儲存與未儲存的區塊，例如：

```text
Saved: Security Events. Not saved: Network Topology.
```

被拒絕的區塊保留輸入的值，並在區塊內顯示原因，例如 `Not saved: days must be 1–7`。Audit Log 的天數小於 180 時，原因為 `Not saved: The log is kept for 180 days or more, or for ever.`。

1. 把該區塊的值改到欄位名稱所示的範圍內。
2. 按「**Save**」。這一次只送出這個區塊。

## 處理未確認的設定

區塊顯示 `Not confirmed: <原因>` 時，儲存的請求失敗或沒有得到回應，頁面也無法向伺服器讀回這項設定，因此不知道它是否已經儲存。「**Save**」會保持可以按的狀態。

1. 等 K8s Sentinel 恢復連線。
2. 按「**Save**」。
