---
id: event-retention-reference
title: Event Retention 參考
---

# Event Retention 參考

「**Settings → Event Retention**」頁面的欄位、範圍、訊息與清除方式。操作步驟見 [設定事件保留](./event-retention.md)。

查看這個頁面需要 System 的 View 權限。沒有 Manage 權限時欄位無法修改，頁面沒有「**Save**」。

## 頁面

頁面有三個區塊，共用右下方的一個「**Save**」。

### Security Events

Tetragon 安全事件的保留設定。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–90 days)** | 事件的保留天數。超過的事件不論數量都會被清除 | 7 | 1 到 90 |
| **Max warning events (1–5000)** | Warning 等級事件的保留筆數上限 | 500 | 1 到 5000 |
| **Max critical events (1–2000)** | Critical 等級事件的保留筆數上限 | 300 | 1 到 2000 |

### Admission Events

ValidatingAdmissionPolicy 違規事件的保留設定。筆數上限不分嚴重性。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–365 days)** | 事件的保留天數 | 30 | 1 到 365 |
| **Max events (1–5000)** | 事件的保留筆數上限 | 500 | 1 到 5000 |

### Network Topology

[Network Topology 連線歷史](./network-topology-reference.md#過去的時間範圍) 的保留設定。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–7 days)** | 連線歷史的保留天數。超過的每小時檔案會被刪除 | 7 | 1 到 7 |

Network Topology 的時間範圍選單只列出保留天數涵蓋的選項。歷史存放在資料目錄的 `topology-history/`，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。

## Save

| 行為 | 說明 |
|---|---|
| 可以按的條件 | 至少一個欄位與已儲存的值不同，或有區塊處於 `Not confirmed` |
| 送出的內容 | 只送出有變更的區塊，每個區塊各自儲存 |
| 儲存期間 | 所有欄位無法修改，按鈕顯示 `Saving…` |
| 請求失敗或沒有回應 | 頁面先向伺服器讀回該區塊的設定，再顯示結果。讀回的值與送出的值相同時視為已儲存 |

## 訊息

| 訊息 | 位置 | 意義 |
|---|---|---|
| `Retention updated.` | 頁面訊息 | 送出的區塊全部儲存成功 |
| `Saved: <區塊>. Not saved: <區塊>. Not confirmed: <區塊>.` | 頁面訊息 | 至少一個區塊沒有儲存成功。只列出有區塊的部分 |
| `Not saved: <原因>` | 區塊內 | 這個區塊被拒絕。欄位保留輸入的值，已儲存的設定沒有變更。修改欄位後這行訊息消失 |
| `Not confirmed: <原因>` | 區塊內 | 請求失敗，且無法向伺服器讀回設定 |
| `Failed to load retention settings.` | 區塊內 | 這個區塊的設定讀取失敗。按「**Retry**」重新讀取 |

伺服器拒絕時回覆的原因：

| 原因 | 區塊 |
|---|---|
| `ttlDays must be 1–90` | Security Events |
| `maxWarnings must be 1–5000` | Security Events |
| `maxCriticals must be 1–2000` | Security Events |
| `ttlDays must be 1–365` | Admission Events |
| `maxEvents must be 1–5000` | Admission Events |
| `days must be 1–7` | Network Topology |

## 清除方式

Security Events 與 Admission Events 在下列任一條件成立時清除事件，兩個條件各自獨立：

| 條件 | 清除的事件 |
|---|---|
| 超過筆數上限 | 從最舊的事件開始刪除，直到回到上限以內。Security Events 的 Warning 與 Critical 各自計算 |
| 超過保留天數 | 定期掃描時，刪除建立時間超過保留天數的事件 |

調低筆數上限或縮短保留天數後，超出範圍的既有事件不會在儲存時立即刪除，而是在下一次定期清除時刪除。

超過保留範圍的事件會被刪除。需要長期保存的事件，必須以 [Syslog](./syslog.md) 轉送至外部日誌系統。
