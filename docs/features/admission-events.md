---
id: admission-events
title: Admission Events
sidebar_position: 12
---

# Admission Events

## 功能說明

Admission Events 頁面記錄並呈現 Kubernetes **ValidatingAdmissionPolicy** 的違規事件。事件有兩種來源：

- **Kubernetes Warning Events**：不需要設定，但僅涵蓋會產生 Warning Event 的違規
- **API Server**：將 kube-apiserver 的 audit webhook 指向 K8s Sentinel 後，涵蓋所有違規，包含 `kubectl apply` 當下直接被拒絕的請求。這是完整記錄違規的必要設定。Audit Webhook 只接受帶有 Token 的請求，沒有 Token 的請求被拒絕，不會儲存任何內容。OpenShift 上由安裝程式加上的 audit forwarder 讀取 audit log

頁面上的 **Source** 過濾器與每一列的來源可辨別每筆事件來自哪個管線：`API Server` 是來自 API Server 的 audit log 的事件，`K8s event` 是來自 Kubernetes Warning Event 的事件。預設只顯示 `API Server`。「Settings → Audit Log」是 K8s Sentinel 自己的操作紀錄，與這個來源無關。

---

## 查看 Admission Events

進入「**Admission Events**」頁面後，所有已捕捉的 Admission 違規事件會以清單形式列出。

![Admission Events 頁面，每一列的來源為 API Server](/img/features/admission-events/events.png)

**頁面元素說明：**

| 元素 | 說明 |
|---|---|
| **事件統計** | 頁面頂部顯示總事件數、Warning 數量與 Critical 數量的統計摘要。有 audit 請求沒有被完整讀取時，同一列的右側顯示一行說明，見 [沒有完整讀取的 audit 請求](#沒有完整讀取的-audit-請求) |
| **搜尋框**（`Search name or policy...`） | 輸入資源名稱或 Policy 名稱關鍵字，快速篩選事件 |
| **Namespace 選單** | 篩選特定 Namespace 的違規事件 |
| **Filter** | 開啟過濾面板，勾選 **Severity** 與 **Source**（`API Server`、`K8s event`） |

---

## 沒有事件時

![沒有任何事件的 Admission Events 頁面，顯示 No admission events yet 與 Event Sources 連結](/img/features/admission-events/empty.png)

| 情況 | 頁面顯示的內容 |
|---|---|
| 沒有任何事件 | `No admission events yet` |
| 沒有任何事件，audit log 沒有送達，而且帳號可以開啟 Event Sources 頁面 | 在該行下方另外顯示連結 **Event Sources** |
| 有事件，但沒有符合過濾器的事件 | `No events match the current filters.` |

- 「audit log 沒有送達」是指 Event Sources 的 **API server** 卡片為 **Refused**、**Stopped** 或 **Nothing Received**，某一台 API Server 的卡片為紅色，或有 audit forwarder 沒有回報
- 被限制在部分 Namespace 的帳號只看到第一行
- 只有 Kubernetes Warning Event 的事件、沒有 `API Server` 來源的事件時，預設的檢視顯示 `No events match the current filters.`，沒有連結

---

## 事件嚴重性

嚴重性依 Binding 的 **validation action** 分級：

| 等級 | 說明 |
|---|---|
| **Critical** | validation action 為 `Deny`：請求已被 API Server **實際攔截** |
| **Warning** | validation action 為 `Audit`：請求被放行，但違規已記錄 |

事件以 30 秒為窗做內容去重並持久化保存（同一個物件的請求先被拒絕、30 秒內又在警告下放行時，會記錄為兩筆事件）。預設保留 500 筆 Warning 與 500 筆 Critical、TTL 30 天，在 [Event Retention](./event-retention.md) 調整。兩種嚴重性各自計算：其中一種已滿時，只移除同一種嚴重性中最舊的事件，因此大量的 Warning 不會把 Critical 擠掉。

Policy 的訊息最多保留 5120 bytes，其他文字最多 1024 bytes。超過的文字會被截斷，結尾為 `… [truncated]`。

---

## 沒有完整讀取的 audit 請求

有 audit 請求沒有被完整讀取時，統計列的右側顯示一行：

```text
Not read in full since 2026/12/30 19:25:03: 1 audit request
```

![Admission Events 頁面，統計列右側顯示 Not read in full since 2026/12/30 19:25:03: 1 audit request](/img/features/admission-events/not-read-in-full.png)

| 項目 | 內容 |
|---|---|
| 計算的內容 | 請求的數量，不是事件的數量。沒有讀到的部分有哪些事件、有多少，是未知的 |
| 計入的請求 | 含有超過 4 MiB 的單一事件的請求，以及無法以 audit 事件讀到結尾的請求。請求中其餘的事件照常記錄 |
| 起算的時間 | K8s Sentinel 啟動時。重啟後從零開始，沒有遺失時不顯示這一行 |
| 看得到的帳號 | 只有可以存取整個叢集的帳號。沒有讀到的內容屬於哪一個 Namespace 是未知的 |

接收的上限見 [Audit Webhook 參考](../installation/audit-webhook-reference.md#接收的上限)。

---

## 設定 Kubernetes Audit Log

要取得完整的違規涵蓋（含 `kubectl apply` 直接被拒的請求），必須在每台 control plane 節點上設定 kube-apiserver 的 Audit Policy 與 Webhook，並在 Webhook 的 URL 帶上 Token。設定步驟見 [串接 API Server Audit Log](../installation/audit-webhook.md)。

audit log 是否送達顯示在「**Cluster → Event Sources**」的 **API Server** 區塊：**Receiving**、**Refused**、**Stopped** 或 **Nothing Received**。有多台 control plane 節點的叢集，Event Sources 逐台列出 API Server，沒有送出的那一台以紅色顯示。這個頁面持續沒有 `API Server` 來源的事件時，依 [排除 Audit Log 沒有送達的問題](../installation/audit-webhook-troubleshooting.md) 處理。

---

:::info
Admission Events 的事件保留設定可在「**Settings → Event Retention**」頁面的「Admission Events」區塊中進行調整，包含 Warning 與 Critical 各自的筆數上限與 TTL（保留天數）。
:::
