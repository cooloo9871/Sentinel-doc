---
id: event-retention-reference
title: Event Retention 參考
---

# Event Retention 參考

「**Settings → Event Retention**」頁面的欄位、範圍、訊息與清除方式。操作步驟見 [設定事件保留](./event-retention.md)。

查看這個頁面需要 System 的 View 權限。沒有 Manage 權限時欄位無法修改，頁面沒有「**Save**」。四個區塊的變更都需要 System 的 Manage 權限。

## 頁面

頁面有四個區塊，共用右下方的一個「**Save**」。

### Security Events

Tetragon 安全事件的保留設定。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–90 days)** | 事件的保留天數。超過的事件不論數量都會被清除 | 7 | 1 到 90 |
| **Max warning events (1–5000)** | Warning 等級事件的保留筆數上限 | 500 | 1 到 5000 |
| **Max critical events (1–2000)** | Critical 等級事件的保留筆數上限 | 300 | 1 到 2000 |

### Admission Events

ValidatingAdmissionPolicy 違規事件的保留設定。被拒絕的請求（`Deny`）為 Critical，在警告下放行的違規（`Audit`）為 Warning。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–365 days)** | 事件的保留天數 | 30 | 1 到 365 |
| **Max warning events (1–5000)** | Warning 等級事件的保留筆數上限 | 500 | 1 到 5000 |
| **Max critical events (1–5000)** | Critical 等級事件的保留筆數上限 | 500 | 1 到 5000 |

兩個上限都是 5000、訊息為一般長度時，列表在資料卷上約佔 8 MiB，記憶體約數十 MiB。

### Network Topology

[Network Topology 連線歷史](./network-topology-reference.md#過去的時間範圍) 的保留設定。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (1–7 days)** | 連線歷史的保留天數。超過的每小時檔案會被刪除 | 7 | 1 到 7 |

Network Topology 的時間範圍選單只列出保留天數涵蓋的選項。歷史存放在資料目錄的 `topology-history/`，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。

### Audit Log

[Audit Log](./audit-log.md) 的保留期限。

| 欄位 | 說明 | 預設值 | 範圍 |
|---|---|---|---|
| **Keep for (days, 180 or more)** | Audit Log 的保留天數。留空時欄位顯示 `Forever`，永久保留 | 留空（永久保留） | 180 以上，或留空 |

| 項目 | 行為 |
|---|---|
| 移除的單位 | 整天的檔案。一天不會只被移除一部分 |
| 移除的時間 | 儲存期限時立即移除比期限更舊的日期，之後每小時檢查一次 |
| 設定的紀錄 | 每一次變更是一筆 `Set audit log retention`，列出變更前後的天數。永久保留記錄為 `0` |
| 移除的紀錄 | 每一次移除是一筆 `Days removed, older than the retention period`，在移除任何日期之前寫入，見 [保留期限的紀錄](./audit-log.md#保留期限的紀錄)。這筆紀錄無法寫入時，那些日期不會被移除 |
| 移除途中 K8s Sentinel 被停止 | 下一次啟動時完成移除，並寫入一筆 `Removal of days finished after a restart` |
| 尚未轉送到 Syslog 的日期 | 照樣移除。移除的紀錄列出還沒有收到那些日期的 Syslog 設定，見 [進度與落後狀態](./audit-log-syslog-reference.md#進度與落後狀態) |
| 從 v0.96.0 以前的版本接收的紀錄 | 是一個檔案，在接收的那一天超過期限時移除 |
| 資料卷已滿 | 仍然可以變更，見 [資料卷已滿](../limits-reference.md#資料卷已滿) |
| 儲存的位置 | 資料目錄的 `audit/retention`，只在資料目錄掛載 PersistentVolume 時保留 |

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
| `maxWarnings must be 1–5000` | Admission Events |
| `maxCriticals must be 1–5000` | Admission Events |
| `days must be 1–7` | Network Topology |
| `The log is kept for 180 days or more, or for ever.` | Audit Log |

## 事件的清除方式

Security Events 與 Admission Events 在下列任一條件成立時清除事件，兩個條件各自獨立：

| 條件 | 清除的事件 |
|---|---|
| 超過筆數上限 | Warning 與 Critical 各自計算。已滿的嚴重性每收到一筆新事件，就刪除同一種嚴重性中最舊的一筆，不會刪除另一種嚴重性的事件 |
| 超過保留天數 | 定期掃描時，刪除建立時間超過保留天數的事件 |

調低筆數上限時，該嚴重性中最舊的事件在儲存時立即刪除。每一次變更是 [Audit Log](./audit-log.md) 的一筆紀錄，列出變更前後的每一個數字。

超過保留範圍的事件會被刪除。需要長期保存的事件，必須以 [Syslog](./syslog.md) 轉送至外部日誌系統。

## API

變更需要 System 的 Manage 權限。

| 端點 | 內容 |
|---|---|
| `GET /api/security-events/retention` | `{"maxWarnings": 500, "maxCriticals": 300, "ttlDays": 7}` |
| `PUT /api/security-events/retention` | body 與 `GET` 的格式相同 |
| `GET /api/admission-events/retention` | `{"maxWarnings": 500, "maxCriticals": 500, "ttlDays": 30}` |
| `PUT /api/admission-events/retention` | body 與 `GET` 的格式相同。body 只有 `maxEvents` 時，它的值同時作為 `maxWarnings` 與 `maxCriticals` |

## Admission Events 在 v0.98.0 以前的單一上限

v0.98.0 以前，Admission Events 只有一個筆數上限。

| 情況 | 結果 |
|---|---|
| 升級到 v0.99.0 | Warning 與 Critical 的上限都是原本設定的數字。已保留的事件不會被移除，兩種嚴重性都滿時，列表的長度是原本的兩倍 |
| 降回 v0.98.0 以前的版本 | 資料目錄中的檔案仍然帶有一個數字，是兩個上限的總和，因此降版後保留全部的事件 |
| 降版後再升級 | 兩個上限都是那個總和，最多各 5000 |
