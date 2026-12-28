---
id: audit-log
title: Audit Log 參考
sidebar_position: 19
---

# Audit Log 參考

「**Settings → Audit Log**」頁面列出透過 K8s Sentinel 提出的每一個變更請求：誰、在什麼時候、從哪個位址、對哪一個物件、做了什麼、結果如何，以及每一個欄位變更前後的值。

查看這個頁面需要 System 的 View 權限，見 [角色與權限](./roles.md)。有這個權限的帳號可以讀取整份紀錄，包含每一個被變更的 Policy 的內容，不受角色其他權限的限制。內建的 Viewer 與被限制在部分 Namespace 的帳號看不到這個選單項目。

![Audit Log 頁面，上方是搜尋與篩選，右上方是紀錄的大小與資料卷的剩餘空間](/img/features/audit/list.png)

## 記錄的內容

每一個變更請求是一筆紀錄，成功的變更在回應之前就已經寫入磁碟。

| 類別 | 內容 |
|---|---|
| Policy | Tracing Policy、Network Policy、Admission Policy 與 binding 的建立、修改、刪除，Tracing Policy 的模式切換（含 Set all to Monitoring），自訂 Templates |
| Quarantine | Pod 的隔離與解除，見 [Quarantine 的紀錄](#quarantine-的紀錄) |
| 帳號 | 使用者與角色的管理、密碼變更 |
| 設定 | Alerts、Syslog、Event Retention（包含 Audit Log 的保留期限）、Internal Networks、Session Timeout、Active Directory 與 LDAP 的設定 |
| 弱點掃描 | Registry 的新增、修改、刪除與掃描，Behavior Discovery 結果的清除 |
| 登入與登出 | 每一次登入嘗試（成功與失敗）與登出 |
| Audit Log 本身 | 保留期限移除的日期，以及檔案中被略過的行。**User** 為 `(Sentinel)`，見 [保留期限的紀錄](#保留期限的紀錄) |

- 建立的紀錄列出建立時的每一個值，刪除的紀錄列出被移除的內容，修改的紀錄列出每一個變更的欄位在變更前後的值
- 被拒絕或失敗的請求也是一筆紀錄，並帶有原因，包含因角色或 Namespace 限制而被拒絕的請求
- 同一個帳號的同一種拒絕在一分鐘內重複時，重複的部分合併為一筆，**Action** 旁顯示次數，例如 `×2`
- 讀取（GET）不記錄，查看 Audit Log 本身也不產生紀錄
- 同一個物件的變更一次只執行一個，因此同一個物件的紀錄順序就是變更生效的順序

### 不記錄的內容

- 在 K8s Sentinel 以外做的變更（例如 `kubectl`）沒有紀錄。叢集物件的每一筆紀錄帶有變更後的 `resourceVersion`，下一筆紀錄的 `resourceVersion` 出現跳號，表示中間有 K8s Sentinel 以外的變更
- K8s Sentinel 先執行變更，再寫入紀錄，然後才回應。程序在兩者之間被終止時，該變更沒有紀錄，也沒有收到成功的回應
- Audit Log 不會送到 Alerts。轉送到 Syslog 見 [轉送到 Syslog](#轉送到-syslog)

## 列表欄位

| 欄位 | 說明 |
|---|---|
| **Time** | 請求的時間，格式為 `2026/12/28 14:07:08`，24 小時制，台北時間 |
| **User** | 提出請求的帳號。登入嘗試記錄的是嘗試登入的名稱，包含不存在的名稱。Active Directory 帳號的紀錄在名稱旁帶有 **AD** 標記，LDAP 帳號的紀錄帶有 **LDAP** 標記 |
| **Action** | 操作名稱，例如 `Create network policy`、`Set user role`、`Sign in` |
| **Target** | 物件的 Namespace 與名稱，例如 `shop / web-allow-frontend`。沒有名稱的物件顯示 `—` |
| **From** | 請求的來源位址 |
| **Status** | 結果，見下表 |

**Status** 的文字：

| 文字 | HTTP 狀態碼 |
|---|---|
| `Success` | 200 到 299 |
| `Rejected` | 400 |
| `Unauthorized` | 401 |
| `Denied` | 403 |
| `Not found` | 404 |
| `Conflict` | 409 |
| `Rate limited` | 429 |
| `Error` | 500 以上 |
| `Failed` | 其他 |

## 紀錄的明細

點擊列表中的一列，該列下方展開這筆紀錄的明細。

![展開的兩筆紀錄，各有 Field、Before 與 After 三欄，Webhook URL 的那一列標示 secret changed](/img/features/audit/entry.png)

| 項目 | 說明 |
|---|---|
| **Reason** | 被拒絕或失敗的原因。成功的紀錄沒有這一項 |
| **Times** | 合併的拒絕次數與最後一次的時間，例如 `2, until 2026/12/23 17:33:19`。只有合併的紀錄有這一項 |
| **Kind** | 物件的種類，例如 `Network policy`、`Alert rule`、`User` |
| **Request** | HTTP 方法與 API 路徑 |
| **Resource version** | 叢集物件在變更後的 `resourceVersion`。K8s Sentinel 自己的設定沒有這一項 |
| **Field**、**Before**、**After** | 每一個變更的欄位一列：欄位的路徑、變更前的值與變更後的值。建立的紀錄 **Before** 為 `—`，刪除的紀錄 **After** 為 `—` |
| **Full object** | 展開後顯示變更前（**Before**）與變更後（**After**）的完整物件 |

一筆紀錄最多列出 100 個變更的欄位，其餘以 `N more changed fields are not listed.` 表示數量。

## Quarantine 的紀錄

`Quarantine pod` 與 `Release pod` 的明細列出 K8s Sentinel 放在 Pod 上的內容。

![展開的 Quarantine pod 紀錄，Field 欄有 label、policy、quarantinedAt 與 quarantinedBy 四列，Before 都是空的](/img/features/audit/quarantine-entry.png)

| Field | 內容 |
|---|---|
| `label` | 隔離的 label，`sentinel.io/quarantine=true` |
| `quarantinedBy` | 執行隔離的帳號 |
| `quarantinedAt` | 隔離的時間。頁面上的格式與其他時間相同，`2026/12/28 14:07:08`，台北時間 |
| `policy` | 叢集層級的隔離 Policy 的種類與名稱，例如 `CiliumClusterwideNetworkPolicy sentinel-quarantine`。只在這次隔離建立了該 Policy 時出現，也就是叢集上的第一次隔離 |

| Action | Before | After |
|---|---|---|
| `Quarantine pod` | `—`。Pod 已經被隔離時為原本的值 | 這次隔離放上的值 |
| `Release pod` | 解除之前的值 | `—` |

隔離的作用見 [Quarantine](./quarantine.md)。

## 保留期限的紀錄

Audit Log 的保留期限在「**Settings → Event Retention**」設定，見 [Event Retention 參考](./event-retention-reference.md#audit-log)。下列紀錄除了第一項以外，都由 K8s Sentinel 自己寫入，**User** 為 `(Sentinel)`，**From** 為 `—`。

| Action | 何時記錄 |
|---|---|
| `Set audit log retention` | 帳號變更保留期限。**User** 是變更的帳號，明細的 `days` 列出變更前後的天數，`0` 表示永久保留 |
| `Days removed, older than the retention period` | 保留期限移除了日期。在移除任何日期之前寫入 |
| `Removal of days finished after a restart` | K8s Sentinel 在移除途中被停止，啟動時完成了移除。前一筆 `Days removed, older than the retention period` 已經計入所有被移除的日期 |
| `Line passed over, not an entry` | Syslog 轉送在檔案中讀到不是紀錄的一行並略過它。**Status** 為 `Error`，明細的 `day`、`offset` 與 `bytes` 是那一行的日期、位置與長度 |

![展開的 Days removed, older than the retention period 紀錄，User 為 (Sentinel)，明細列出 days、files、entries、retentionDays 與 setBy](/img/features/audit/removal-entry.png)

`Days removed, older than the retention period` 的明細：

| Field | 內容 |
|---|---|
| `days` | 被移除的日期，例如 `2025-11-29 to 2025-12-01` |
| `files` | 被移除的檔案數量 |
| `entries` | 這些檔案中的紀錄筆數 |
| `retentionDays` | 套用的保留天數 |
| `setBy` | 設定這個期限的帳號 |
| `notSentTo` | 還沒有收到這些日期的 Syslog 設定。沒有這樣的設定時沒有這一列 |

## 轉送到 Syslog

「**Settings → Syslog**」的設定勾選 `Audit Log` 時，每一筆紀錄以 RFC 5424 的訊息送到該設定的 Syslog 伺服器，app-name 為 `sentinel-audit`，內容是紀錄的 JSON。只有在 TCP 連線終止於 Syslog 接收端本身時才保證送達。訊息格式、協定與限制見 [Audit Log 的 Syslog 轉送參考](./audit-log-syslog-reference.md)，操作步驟見 [轉送 Audit Log](./syslog.md#轉送-audit-log)。

## 不寫入紀錄的機密

存放認證資訊的欄位只記錄它被設定、變更或移除，不記錄它的值。明細中顯示為 `secret set`、`secret changed` 或 `secret removed`，被保留的文字顯示為 `(withheld)`。

| 依據 | 不寫入的內容 |
|---|---|
| 欄位的位置 | K8s Sentinel 自己的設定中存放認證資訊的每一個欄位：密碼，以及 Webhook URL 中主機以後的部分。Manifest 中名稱像認證資訊的 key（`password`、`token`、`secret`、`apiKey`、`authorization` 等）底下的值，`env[].value` 的值，HTTP header 的比對條件與 header，`data`、`stringData` 與 `binaryData` 的內容 |
| 文字的形狀 | 私鑰（PEM、base64 編碼的 PEM、SSH2、PuTTY），URL 中的帳號，`帳號:密碼@主機`，已知格式的 token（GitHub、GitLab、Slack、AWS、JWT、`sk-`），32 個字元以上的英數混合字串，`Bearer` 或 `Basic` 之後 8 個字元以上的 token，`Authorization`、`Cookie` 與 `Set-Cookie` header 的值，以及寫成 `名稱=值`、`"名稱": "值"` 或 `--名稱 值` 且名稱是認證資訊名稱的值 |

名稱、label、selector、Image 位置、命令列參數、電子郵件位址、URL 路徑（Webhook 的除外）與 CEL expression 照原樣記錄。

下列內容沒有可辨識的形狀，仍然會被記錄：

- 寫在句子裡的機密，例如 `password is X`
- `password:` 之後沒有加引號、由數個單字組成的通關密語，只有第一個單字不寫入
- 放在非密碼名稱底下、本身是小寫單字的密碼，例如 `token=hunter`
- 放在中性名稱底下的短機密，例如 annotation 的值、CEL expression 中的字面值、Tracing Policy 比對的參數
- 十六進位或 UUID 形式的金鑰

Policy 的自由文字欄位不可填入機密。

## 搜尋與篩選

搜尋與篩選在伺服器上套用到整份紀錄，列表一次讀取一頁。

| 項目 | 說明 |
|---|---|
| **Search account, action, name...** | 依帳號、操作或物件名稱搜尋 |
| **All namespaces** | 只顯示指定 Namespace 的物件的紀錄 |
| **Account** | 只顯示勾選的帳號的紀錄 |
| **Filter** | 依 **Kind**（物件種類）、**Action**（`Change`、`Clear`、`Create`、`Delete`、`Disable`、`Enable`、`Quarantine`、`Release`、`Scan`、`Sign in`、`Sign out`、`Test`）與 **Result**（`Success`、`Failed`）篩選 |
| 兩個時間範圍欄位（`YYYY/MM/DD HH:mm`） | 只顯示這段時間內的紀錄，見 [時間範圍](#時間範圍) |
| **Refresh** | 重新讀取列表 |

### 時間範圍

第一個欄位是範圍的開始，第二個欄位是範圍的結束。兩個欄位以鍵盤輸入，沒有日曆選單，時間是台北時間。只填其中一個欄位時，另一端沒有限制。

| 輸入 | 意義 |
|---|---|
| `2026/12/28 14:07` | 日期與時間，24 小時制 |
| `2026/12/28` | 整天：在第一個欄位是該日的第一分鐘，在第二個欄位是該日的最後一分鐘 |
| `2026-12-28 14:07` | 連字號視為斜線 |
| 不是日期與時間的內容 | 欄位以紅色標示，不套用到列表。列表與匯出維持原狀，直到內容成為日期與時間 |

第一個欄位的時間晚於第二個欄位時，列表沒有任何紀錄，頁面不會提示。

## Export CSV

「**Export CSV**」把目前搜尋與篩選條件下的所有紀錄匯出為 `audit-log.csv`。每一個變更的欄位一列，沒有欄位變更的紀錄（例如登入）一列。

| 欄位 | 內容 |
|---|---|
| `Time` | 時間 |
| `User` | 帳號 |
| `Account` | `Active Directory`、`LDAP` 或 `Local` |
| `From` | 來源位址 |
| `Action` | 操作名稱 |
| `Kind` | 物件種類 |
| `Namespace` | 物件的 Namespace |
| `Name` | 物件的名稱 |
| `Result` | 結果的文字，與列表的 **Status** 相同 |
| `Reason` | 被拒絕或失敗的原因 |
| `Times` | 合併的拒絕次數 |
| `Until` | 合併的拒絕中最後一次的時間 |
| `Field` | 變更的欄位 |
| `Before` | 變更前的值 |
| `After` | 變更後的值。機密欄位為 `(secret set)`、`(secret changed)` 或 `(secret removed)` |
| `More changes` | 這筆紀錄中沒有列出的變更欄位數量 |
| `Method` | HTTP 方法 |
| `Path` | API 路徑 |
| `Entry` | 紀錄的識別碼。同一筆紀錄的每一列相同 |
| `Resource version` | 叢集物件在變更後的 `resourceVersion` |

每個帳號同時只能執行一個匯出，所有帳號合計四個。沒有空位時，「**Export CSV**」顯示原因，不下載檔案。

## 登入的紀錄

| Action | 何時記錄 |
|---|---|
| `Sign in` | 以本機帳號檢查的登入嘗試。Active Directory 登入與 LDAP 登入同時啟用時，無法判斷屬於哪一個目錄的登入嘗試也記錄為 `Sign in`，沒有標記，見 [兩個目錄同時啟用時的登入](./ldap-reference.md#兩個目錄同時啟用時的登入) |
| `Sign in (Active Directory)` | 向 Active Directory 檢查的登入嘗試，帶有 **AD** 標記 |
| `Sign in (LDAP)` | 向 LDAP 目錄檢查的登入嘗試，帶有 **LDAP** 標記 |
| `Sign out` | 登出，包含 Active Directory 帳號與 LDAP 帳號的登出 |

`Sign in (Active Directory)` 與 `Sign in (LDAP)` 的 **Status**：

| Status | 意義 |
|---|---|
| `Success` | 登入成功 |
| `Unauthorized` | 目錄拒絕了這組帳號與密碼。紀錄不含拒絕的原因，原因在 K8s Sentinel 的 log，見 Active Directory 的 [帳號狀態與登入結果](./active-directory-reference.md#帳號狀態與登入結果) 與 LDAP 的 [帳號狀態與登入結果](./ldap-reference.md#帳號狀態與登入結果) |
| `Denied` | 帳號與密碼正確，但該帳號沒有被授權 |
| `Error` | K8s Sentinel 連不上該目錄，或目錄中沒有 LDAP 設定的 Group base DN |

被限流的登入（`429`），以及因為 K8s Sentinel 正在檢查其他登入而沒有被檢查的登入（`503` 與 `429`，見 [登入](../limits-reference.md#登入)），不記錄。密碼的內容不會被記錄。

## 檔案與保存

| 項目 | 內容 |
|---|---|
| 位置 | 資料目錄的 `audit/`，每天（UTC）一個檔案，檔名為 `<日期>.jsonl`，例如 `audit/2026-12-23.jsonl`。保留期限在 `audit/retention`，各個 Syslog 設定的轉送位置在資料目錄的 `audit-forward.json` |
| 筆數上限 | 沒有。K8s Sentinel 不會為了騰出空間而刪除紀錄 |
| 寫入方式 | 只能新增。紀錄一次讀取一頁，長度不佔用記憶體 |
| 保存 | 紀錄只在資料目錄掛載 PersistentVolume 時保留。使用預設的 `emptyDir` 時，Pod 被取代就會遺失，見 [設定永久儲存](../installation/persistent-storage.md) |
| 保留期限 | 預設沒有，永久保留。設定之後，超過期限的日期整天移除，見 [Event Retention 參考](./event-retention-reference.md#audit-log) |
| 頁面右上方的文字 | 紀錄佔用的大小，以及資料卷的剩餘空間與總容量，例如 `Log 13.0 KB, 59.3 GB free of 147 GB` |

### 封存

把已經結束的日期的檔案移出 `audit/`，那一天的紀錄就不再列出，也不再佔用資料卷。把檔案放回 `audit/`，那一天的紀錄重新列出。兩者都不需要重啟 K8s Sentinel。

K8s Sentinel 的容器內沒有 shell 與檔案工具，檔案必須從存放資料卷的位置搬移。

能寫入資料卷的人可以修改這些檔案。

## 寫入量的上限

變更寫入紀錄的量有上限。超過時，變更在數分鐘內以 HTTP `429` 拒絕，頁面顯示警告，紀錄中多一筆 `Changes refused, too much written`。

| 範圍 | 一次最多 | 之後每分鐘 |
|---|---|---|
| 一個帳號 | 8 MiB | 512 KiB |
| 所有帳號合計 | 24 MiB | 1.5 MiB |

- 隔離 Pod、解除隔離、登入與登出不受這兩個上限限制
- 所有帳號合計達到上限時，對整個叢集有 System 的 Manage 權限的帳號仍然可以刪除帳號、收回帳號的角色與設定帳號的密碼
- 紀錄最多一次增加 32 MiB，之後每小時增加 120 MiB

## 資料卷已滿時

資料卷的剩餘空間少於 64 MiB，或資料卷是唯讀時，變更以 HTTP `507` 拒絕，因此不會有變更在沒有紀錄的情況下執行。Audit Log 的保留期限在這時仍然可以變更。見 [資料卷已滿](../limits-reference.md#資料卷已滿)。

## API

| 請求 | 內容 |
|---|---|
| `GET /api/audit` | 列表，以 cursor 分頁。不含各筆紀錄變更的欄位 |
| `GET /api/audit?id=<識別碼>` | 一筆紀錄，包含變更的欄位與完整物件 |
| `GET /api/audit/export` | 以串流傳回 CSV |
| `GET /api/audit/retention` | 保留期限，`{"days": <天數>}`。`0` 表示永久保留 |
| `PUT /api/audit/retention` | 設定保留期限，body 為 `{"days": <天數>}`。天數為 180 以上，或 `0` 表示永久保留。需要 System 的 Manage 權限 |
