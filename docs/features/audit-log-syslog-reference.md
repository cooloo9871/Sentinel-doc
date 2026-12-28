---
id: audit-log-syslog-reference
title: Audit Log 的 Syslog 轉送參考
---

# Audit Log 的 Syslog 轉送參考

「**Settings → Syslog**」的設定在 **Event type** 勾選 `Audit Log` 時，K8s Sentinel 把 [Audit Log](./audit-log.md) 的每一筆紀錄送到該設定的 Syslog 伺服器。本頁列出訊息的格式、TCP 與 UDP 的行為、送達的保證範圍、進度的保存與已知限制。操作步驟見 [轉送 Audit Log](./syslog.md#轉送-audit-log)。

:::danger[送達的保證範圍]
只有在 K8s Sentinel 的 TCP 連線終止於 Syslog 接收端本身時，才保證每一筆紀錄送達：設定的 **Host** 是接收端自己的位址，或是經由只在第 4 層轉送、並把連線的關閉從一端帶到另一端的路徑（NodePort、Service、路由器、防火牆、只轉送封包的負載平衡器）。

經由會終止 TCP 連線、再自行向接收端開啟連線的 Proxy 或負載平衡器（HAProxy 的 `mode tcp`、nginx 的 `stream`）時，**沒有任何保證，頁面也不會顯示任何狀態**：接收端停止或卡住期間送出的紀錄會遺失，該設定不會顯示為落後。K8s Sentinel 無法分辨這類 Proxy 與接收端。

本版不支援 RELP。
:::

## 訊息格式

每一筆紀錄是一則訊息，格式為 RFC 5424：

```text
<PRI>1 <紀錄的時間> <主機名稱> sentinel-audit - - - <紀錄>
```

| 欄位 | 內容 |
|---|---|
| Facility | `local0`（16） |
| Severity | `notice`（5）。被拒絕或失敗的請求（HTTP 狀態碼 400 以上）為 `warning`（4） |
| `<PRI>` | Facility 乘以 8 加上 Severity：`<133>` 或 `<132>` |
| 時間 | 紀錄本身的時間（UTC），不是送出的時間 |
| 主機名稱 | K8s Sentinel Pod 的主機名稱 |
| app-name | `sentinel-audit` |
| 訊息內容 | Audit Log 檔案中的那一筆紀錄，原樣送出，是一個 JSON 物件 |

Security Events 與 Admission Events 的訊息格式是 RFC 3164，tag 為 `sentinel`。

範例：

```text
<133>1 2026-12-24T02:07:56Z sentinel-7cb6bd6654-t5czg sentinel-audit - - - {"id":"2026-12-24T02:07:56Z-6087","time":"2026-12-24T02:07:56Z","user":"admin","action":"Set audit log retention","target":"Audit log","method":"PUT","path":"/api/audit/retention","status":200,"ip":"192.0.2.10","kind":"Event retention","verb":"Change","name":"Audit log","changes":[{"path":"days","before":"0","after":"365"}],"before":"days: 0\n","after":"days: 365\n","objects":"kept"}
```

### JSON 的欄位

沒有值的欄位不會出現。

| 欄位 | 內容 |
|---|---|
| `id` | 紀錄在 Audit Log 中的識別碼，與 CSV 的 `Entry` 欄相同 |
| `time` | 請求的時間（UTC） |
| `user` | 提出請求的帳號。K8s Sentinel 自己寫入的紀錄為 `(Sentinel)` |
| `source` | Active Directory 帳號為 `ad`，LDAP 帳號為 `ldap`。本機帳號沒有這個欄位 |
| `action` | 操作名稱，與頁面的 **Action** 欄相同 |
| `target` | 物件，與頁面的 **Target** 欄相同 |
| `method`、`path` | HTTP 方法與 API 路徑 |
| `status` | HTTP 狀態碼 |
| `ip` | 請求的來源位址 |
| `kind`、`verb` | 物件的種類與操作的類別 |
| `namespace`、`name` | 物件的 Namespace 與名稱 |
| `reason` | 被拒絕或失敗的原因 |
| `count`、`until` | 合併的拒絕次數與最後一次的時間 |
| `changes` | 變更的欄位，每一個欄位有 `path`、`before` 與 `after` |
| `changesOmitted` | 沒有列出的變更欄位數量 |
| `before`、`after` | 變更前與變更後的完整物件，格式為 YAML |
| `objects` | `kept` 表示 `before` 或 `after` 有內容。`too large` 表示物件超過一筆紀錄的大小，只保留變更的欄位。`not read` 表示變更後無法讀回物件 |
| `resourceVersion` | 叢集物件在變更後的 `resourceVersion` |
| `truncated` | `true` 表示這則訊息在 UDP 上被截短，見 [訊息大小](#訊息大小) |

[不寫入紀錄的機密](./audit-log.md#不寫入紀錄的機密) 從未寫入 Audit Log，因此也不在訊息中。

## 轉送的範圍

| 項目 | 行為 |
|---|---|
| 轉送的內容 | 整份 Audit Log。**Severity**、**Namespaces** 與 **Policies** 只篩選 Security Events 與 Admission Events，不篩選 Audit Log |
| 順序 | Audit Log 的順序 |
| 新的設定 | 從勾選 `Audit Log` 之後寫入的紀錄開始，第一筆是這次變更本身的紀錄。勾選之前的紀錄不會送出 |
| 從 v0.96.0 以前的版本接收的紀錄 | 不會送出 |
| 午夜（UTC）過後 | 前一天的檔案關閉之前，新一天的紀錄最多延遲兩分鐘送出 |

## 協定

| 協定 | 行為 |
|---|---|
| **TCP** | 一批紀錄（最多 256 KiB）使用一條自己的連線。K8s Sentinel 送完後關閉自己這一端，等接收端關閉連線，最多等五分鐘。接收端正常關閉，而且沒有未確認的資料時，這一批才算送達。接收端重設連線、提早關閉、五分鐘內沒有回應或不存在時，整批在新的連線上重新送出 |
| **UDP** | 每一筆紀錄是一個 datagram，送出就算送達。沒有任何方式得知訊息是否到達 |

TCP 的行為帶來下列結果：

- 一筆紀錄可能送達超過一次，各次的 `id` 相同。接收端必須以 `id` 去除重複
- 接收端停止讀取後被重啟，或沒有關閉連線就消失（斷電、路由中斷）後被取代，都會重新收到它沒有讀取的所有紀錄
- 重試的間隔從 1 秒開始，每次加倍，最長 30 秒

## 訊息大小

| 協定 | 大小 |
|---|---|
| **TCP** | 紀錄完整送出，一行，以換行字元結尾。一筆紀錄最大 128 KiB，接收端的訊息大小上限必須是 128 KiB 以上。rsyslog 的預設值 8k 會截斷較長的紀錄 |
| **UDP** | 一則訊息最多 2048 bytes（RFC 5426）。較長的紀錄被截短並標示 `"truncated":true` |

UDP 截短的順序：

1. 移除 `before` 與 `after` 的完整物件。
2. 從 `changes` 的最後開始移除，每次移除一半，`changesOmitted` 記錄移除的數量。
3. 移除 `reason` 與 `target`。

Audit Log 中同一個 `id` 的紀錄保有完整內容。

## 進度與落後狀態

K8s Sentinel 從 Audit Log 的檔案讀取紀錄送出，不另外建立佇列。每一個設定送到哪裡，記錄在資料卷的 `audit-forward.json`。

| 情況 | 行為 |
|---|---|
| 接收端中斷後恢復 | 從記錄的位置繼續，不論中斷多久 |
| K8s Sentinel 重啟或當掉 | 從記錄的位置繼續。進度只在資料目錄掛載 PersistentVolume 時保留，見 [設定永久儲存](../installation/persistent-storage.md) |
| 一批紀錄送出超過 5 秒仍未送達 | 設定列表的 **Status** 欄顯示 **Audit Log behind since** 與時間，時間是該設定尚未收到的最舊一筆紀錄的時間。滑鼠懸停顯示最後一次的錯誤 |
| [保留期限](./event-retention-reference.md#audit-log) 移除了尚未送出的日期 | 略過那些日期，從仍然保留的最舊日期繼續。移除的紀錄在 `notSentTo` 列出該設定的名稱 |
| 檔案中有一行不是紀錄 | 略過這一行並繼續，Audit Log 多一筆 `Line passed over, not an entry`，記錄日期、位置與長度 |

## 停用、取消勾選與刪除

| 變更 | 該設定收到的最後一筆 | 之後 |
|---|---|---|
| **Disable** | 停用這次變更本身的紀錄 | 保留位置。啟用後收到停用期間的所有紀錄 |
| 取消勾選 `Audit Log` | 取消勾選這次變更本身的紀錄，K8s Sentinel 嘗試送出最多 30 秒 | 不保留位置。重新勾選時從那時開始，兩者之間的紀錄不會送出 |
| **Delete** | 刪除這次變更本身的紀錄，K8s Sentinel 嘗試送出最多 30 秒 | 不保留位置 |

三種變更本身都是 Audit Log 中的紀錄。

## 權限

| 操作 | 需要的權限 |
|---|---|
| 建立、修改或刪除勾選了 `Audit Log` 的設定 | Notifications 的 Manage 與 System 的 View |
| 在沒有勾選 `Audit Log` 的設定上勾選它 | Notifications 的 Manage 與 System 的 View |
| 其他設定的建立、修改與刪除 | Notifications 的 Manage |

缺少 System 的 View 時，請求以 HTTP `403` 拒絕，原因為 `this account's role does not allow sending the Audit Log on: it takes System`，這次拒絕也是一筆紀錄。

## 已知限制

- 經由會終止 TCP 連線的 Proxy 或負載平衡器時，沒有保證，也沒有狀態，見本頁開頭。上游的量測：接收端在 HAProxy 後方停止 25 秒，43 筆紀錄遺失 42 筆。接收端在 nginx `stream` 後方停止讀取，43 筆遺失 41 筆
- 直接送到接收端時，接收端的程式已經從連線讀取、但在停止前尚未儲存的紀錄可能遺失。rsyslog 把讀取到的訊息放在記憶體佇列，設定 disk-assisted queue 之後才會寫入磁碟
- 上述兩項都需要逐則確認訊息的協定才能排除。RELP 是這樣的協定，本版不支援
- UDP 的訊息被截短到 2048 bytes，而且無法得知是否到達
- 在送出端關閉連線時從不關閉連線的接收端，大約每五分鐘重新收到同一批紀錄，不會收到之後的紀錄，並顯示為落後
- 保留期限在送出之前移除的日期會被略過
- 移除之前時鐘往未來跳動的情況沒有防護。寫入已經關閉的日期的紀錄不會被轉送

上游沒有驗證的項目：

- 真實的午夜換日。轉送與保留期限是以過去日期的檔案與測試中設定的時鐘驗證
- 128 KiB 的紀錄經由 Syslog 送出。送到真實接收端的最大紀錄是 16 KiB
