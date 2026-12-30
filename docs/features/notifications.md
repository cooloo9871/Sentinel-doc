---
id: notifications
title: Security Events
sidebar_position: 8
---

# Security Events

## 功能說明

Security Events 頁面以即時串流方式顯示兩類安全事件：**Tetragon 偵測到的事件**（違反 TracingPolicy 規則的行為，涵蓋 kprobe、tracepoint、uprobe 與 LSM 等所有掛勾類型）與 **Cilium Network Policy 的拒絕事件**。無論是 Monitoring 模式下記錄的行為，或是 Protect 模式下被阻擋的操作，皆會在此頁面即時呈現，且事件會持久化保存、重啟後不遺失。

事件以 **30 秒為窗做內容去重**（比對時忽略用戶端的暫時 Port），因此 Pod 重試被拒的連線會在既有事件上累加次數，而不是灌滿整個列表。**Alerts 與 Syslog 以此列表為準**：事件第一次被記錄時各觸發一次，被折疊進既有事件的重複行為不會再次通知。

---

## 即時串流原理

K8s Sentinel 後端透過各節點 Tetragon Agent 的 **gRPC `GetEvents` 串流**收集執行期事件（因此 Tetragon 需將 gRPC 綁定至 Pod 網路，見 [安裝 Tetragon](../installation/tetragon-install.md)），再以 **Server-Sent Events（SSE）** 建立一條從伺服器到瀏覽器的單向持久連線，持續將新事件推送至前端頁面，無需定期輪詢（polling），確保事件以最低延遲呈現。

---

## 查看安全事件

進入「**Security Events**」頁面後，事件會以時間倒序列出，最新事件顯示於最上方。

![Security Events 頁面](/img/features/notifications/list.png)

**頁面頂部工具列說明：**

| 元素 | 說明 |
|---|---|
| **Live / Disconnected 指示燈** | `Live` 代表 SSE 連線正常，事件正在即時接收中；`Disconnected` 代表串流連線中斷，稍待或重新整理頁面即可重連 |
| **⏸ Pause** | 點擊後暫停事件串流，頁面凍結目前列表方便審閱；再次點擊恢復即時接收 |
| **Export CSV** | 將目前顯示的事件列表匯出為 CSV 檔案，方便離線分析或存檔 |

**事件統計列：** 顯示目前資料庫中的事件總數、Warning 數量與 Critical 數量。有事件遺失時，同一列的右側顯示一行說明，見 [遺失的事件](#遺失的事件)。

列表中另外有標示 `not recorded` 的列，代表某個節點沒有被記錄的一段時間，見 [沒有被記錄的時間](#沒有被記錄的時間)。

重複發生的事件會**留在列表中原本的位置**，並更新其次數與時間。Tetragon 寫入自身匯出 log（`/var/log/tetragon/`）的動作不會被回報為安全事件。

---

## 遺失的事件

K8s Sentinel 收到的事件都會儲存。事件依收到的順序等待寫入列表，儲存一筆事件的成本不隨列表的大小改變。

等待寫入的事件最多 16 MiB，相當於數萬筆事件。超過時，K8s Sentinel 先放棄等待中最舊的 Warning，只有在等待中的全部是 Critical 時才放棄 Critical。

有事件遺失時，統計列的右側顯示一行：

```text
Lost since 2026/12/29 10:02:39: 1,922 critical, 12 warning
```

| 項目 | 內容 |
|---|---|
| 計算的內容 | 自 K8s Sentinel 啟動以來遺失的事件數量，依嚴重性分列 |
| 沒有遺失時 | 不顯示這一行 |
| 被限制在部分 Namespace 的帳號 | 只顯示這些 Namespace 中遺失的數量，與它看得到的事件範圍相同 |
| K8s Sentinel 的 log | 一次大量遺失寫入一行，不是每筆事件一行 |

**這一行不會顯示行程被終止時遺失的事件。** 遺失的數量保存在記憶體中，隨行程消失，重啟後從零開始：

| 情況 | 事件 |
|---|---|
| K8s Sentinel 以正常方式停止或重啟 | 已經收到的事件在結束之前儲存並寫入資料目錄 |
| 行程被終止，或記憶體不足（`OOMKilled`） | 仍在等待的事件，以及列表最後最多一秒的變更會遺失。頁面上沒有任何一行說明 |

行程是否被終止，以 Pod 的重啟次數與最後狀態確認：

```bash
kubectl -n sentinel-system get pod
kubectl -n sentinel-system describe pod -l app=sentinel
```

重啟次數增加，而且 `Last State` 的原因是 `OOMKilled` 或 `Error` 時，行程曾經被終止。因記憶體不足而被終止時，依 [K8s Sentinel 的資源](../prerequisites.md#k8s-sentinel-的資源) 調高記憶體限制。

各來源遺失的事件顯示在 [Event Sources](./namespace-view.md#遺失的事件) 頁面。

---

## 沒有被記錄的時間

K8s Sentinel 沒有讀取某個節點的 Tetragon Agent 的每一段時間，在列表中是一列，位置依它發生的時間排列：

```text
demo-worker · not recorded · 2026/12/30 08:36:02 – 08:36:07 · 5 s
```

![Security Events 列表中的 not recorded 列，仍在持續的一段排在第一列](/img/features/notifications/not-recorded.png)

這段時間內 Policy 在該節點阻擋或記錄的行為不在任何列表中，也無法補回。

| 項目 | 內容 |
|---|---|
| 一列的內容 | 節點名稱、`not recorded`、開始與結束的時間、長度 |
| 列出的時間 | 一秒以上的每一段。不到一秒的不列出 |
| 仍在持續的一段 | 排在第一列，只有開始的時間 |
| 開始與結束在同一秒的多個節點 | 合併為一列。超過三個節點時顯示節點的數量，點擊該列顯示名稱 |
| 過濾器 | 不論過濾器的內容，這些列都會顯示 |
| 看得到的帳號 | 所有可以查看 Security Events 的帳號，包含被限制在部分 Namespace 的帳號 |
| 保存的時間 | 與 Security Events 相同的天數，從該段結束時起算 |
| 時間的來源 | K8s Sentinel 自己的時鐘。事件的時間來自事件所在的節點 |

這些列不是事件：

- 不計入頁面上方的數量，也不計入 Dashboard
- 不占用 [Event Retention](./event-retention.md) 的筆數上限
- 不觸發 Alerts，不送到 Syslog
- 不在「**Export CSV**」匯出的檔案中

### 產生一段的情況

| 情況 | 這一段的開始與結束 |
|---|---|
| Agent 的串流結束（Agent 重啟、被取代、連線中斷） | 從該串流最後一則訊息的時間開始，串流沒有送過訊息時從它結束的時間開始，到下一個串流建立為止 |
| Agent 正在執行，但 K8s Sentinel 從未讀取過它 | 從 K8s Sentinel 發現這個 Agent 時開始。K8s Sentinel 啟動時已經存在的 Agent，從 Pod 建立的時間開始，但不早於 K8s Sentinel 上一次執行的時間 |
| K8s Sentinel 自己重啟或升級，資料存放在 [永久儲存](../installation/persistent-storage.md) | 每一個節點各有一段，從 K8s Sentinel 停止前最後寫入的時間開始。一次一般的更新留下不到一秒，不到一秒的一段不列出，因此更新後沒有 `not recorded` 列 |
| 節點離開叢集 | 該節點的一段在此結束 |
| 節點仍在叢集中，但沒有 Agent | 該節點的一段持續不結束 |
| 串流建立後 10 秒內結束，而且沒有送過訊息 | 這一段不結束 |

Event Sources 頁面在每個節點的卡片上以 **Not recorded** 顯示最近的一段，串流中斷期間卡片顯示 **Reconnecting**，見 [Event Sources](./namespace-view.md#沒有被記錄的時間)。

`GET /api/security-events/unrecorded` 回傳這些時間，每一段有 `node`、`from` 與 `to`，仍在持續的一段沒有 `to`。

### 已知限制

- 一個節點最多保存 100 段。超過時，彼此最接近的兩段合併為一段，兩段之間的時間因此顯示為沒有被記錄，即使當時有記錄。合併後的時間可能遠多於實際沒有被記錄的時間：上游的測試中，一個節點有 300 段、每段 10 秒、間隔 5 分鐘，實際沒有被記錄的時間是 50 分鐘，顯示為 17 小時 30 分鐘
- 有回應但不送出任何訊息的 Agent，與安靜的節點無法分辨：K8s Sentinel 不會重新連線，也不顯示任何一段。Event Sources 卡片上的 **Last event** 是唯一的依據
- 沒有 K8s Sentinel 保存的狀態檔時（從 v0.99.0 升級後的第一次啟動，或檔案損壞），在 K8s Sentinel 停止期間被取代的 Agent 會有幾秒沒有顯示：它的一段從新的 Agent Pod 建立時開始，不是從 K8s Sentinel 停止時開始。上游的測試中每個節點為 11 到 12 秒
- 使用預設的 `emptyDir` 時，K8s Sentinel 的 Pod 被取代不會留下任何一段：沒有紀錄可以說明舊的 Pod 何時停止
- 降版到 v0.99.0 時，v0.99.0 自己的重啟不在任何一段中，降版時仍在持續的一段會維持到 v0.100 再次執行為止
- 這些列不在 Dashboard、CSV 匯出、Alerts 與 Syslog 中

---

## 過濾事件

頁面上方提供三種過濾器，可同時套用（AND 邏輯）：

| 過濾器 | 說明 |
|---|---|
| **Search pod name...** | 輸入 Pod 名稱關鍵字即時篩選 |
| **All namespaces** | 從下拉選單選擇特定 Namespace，僅顯示該 Namespace 內的事件 |
| **Filter** | 開啟過濾面板，可勾選 **Severity**（`Warning` / `Critical`）與 **Rule** 類型（`Process` / `File` / `Network` / `Kernel`）多重條件 |

---

## 事件表格欄位

| 欄位 | 說明 |
|---|---|
| **Severity** | 嚴重性等級：`Warning` 或 `Critical` |
| **Rule / Detail** | 觸發事件的規則類型（Process Rule / File Rule / Network Rule）及相關摘要，例如執行的 binary 名稱或連線目標 IP |
| **Namespace** | 觸發事件的 Pod 所在 Namespace |
| **Pod / Container** | 觸發事件的 Pod 名稱與 Container 名稱 |
| **Policy** | 匹配到此事件的 TracingPolicy 名稱 |
| **Time** | 事件發生的時間（相對時間，例如「just now」、「5m ago」） |

**點擊任意事件列**可展開該事件的詳細資訊面板：

![事件詳細資訊面板](/img/features/notifications/detail.png)

詳細面板包含 **Binary**（完整執行檔路徑與參數）、**Parent**（父行程完整指令）、**User**（執行者與 uid）、**Namespace**、**Pod / Container**、**Policy**、**Function**（觸發的 Kernel 函式，例如 `__x64_sys_execve`）、**Hook**（掛勾類型，例如 kprobe）、**Node**（事件發生的節點）與 **Time** 等原始資料。

執行檔、參數、父行程與檔案路徑各自最多保留 4096 bytes，其他文字最多 1024 bytes。超過的文字會被截斷，結尾為 `… [truncated]`。

LSM 掛勾的事件也會顯示該呼叫實際觸及的對象，例如 `file_open` 顯示 `File (open): /etc/shadow`、`socket_connect` 顯示 `Destination: 10.0.0.5:443`。

面板右下角提供「**Quarantine this pod**」按鈕，可直接對觸發此事件的 Pod 執行網路隔離，詳見 [Pod 隔離（Quarantine）](./quarantine.md)。

---

## 事件嚴重性分類

| 等級 | 說明 |
|---|---|
| **Warning** | Monitoring 模式下記錄的違規行為，例如執行非預期的程式、存取非預期的檔案路徑，或發起異常網路連線，需進一步審查 |
| **Critical** | **在 Protect 模式下被強制阻擋的行為**（Tetragon 以 Signal / NotifyEnforcer 終止行程），無論掛勾類型一律列為 Critical，需立即檢視 |

---

:::info
安全事件的保留數量與天數可在「**Settings → Event Retention**」頁面進行調整。預設保留最多 500 筆 Warning 事件、300 筆 Critical 事件，TTL 為 7 天。
:::
