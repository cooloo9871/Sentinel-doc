---
id: tracing-policy
title: TracingPolicy 管理
sidebar_position: 2
---

# TracingPolicy 管理

## 功能說明

TracingPolicy 是 Cilium/Tetragon 定義的 Custom Resource Definition（CRD），用於描述應套用至 Pod 的安全規則。K8s Sentinel 提供完整的 TracingPolicy 生命週期管理，支援兩種作用範圍：

- **Cluster-scoped**：套用至整個叢集的所有 Pod
- **Namespace-scoped**（TracingPolicyNamespaced）：僅套用至指定 Namespace 內的 Pod

---

## 查看 Policy 清單

進入「**Tracing Policy**」頁面後，所有已建立的 Policy 會以表格形式列出。

![TracingPolicy 列表頁](/img/features/policy/list.png)

**頂部工具列：**

| 元素 | 說明 |
|---|---|
| **Search by name...** | 輸入關鍵字即時篩選 Policy 名稱 |
| **All namespaces** | 依 Namespace 篩選 Namespace-scoped Policy |
| **Refresh** | 重新查詢最新的 Policy 清單 |
| **+ New Policy / + New YAML** | 分別以表單編輯器或 YAML 編輯器建立新 Policy |
| **+ Image Lockdown** | 選擇一個工作負載，讓它的容器只能執行 Image 本身帶有的執行檔，見 [Image Lockdown](./image-lockdown.md) |

**表格欄位說明：**

| 欄位 | 說明 |
|---|---|
| **Name** | TracingPolicy 的資源名稱。名稱過長時會截斷，滑鼠懸停可見完整名稱。Tetragon 沒有成功載入的 Policy 會在名稱旁標示 **Not active**，見下方 [Not active](#not-active)。Image Lockdown 的 Policy 可能標示 **New image blocked, set to Monitoring**，見 [新 Image 被擋下](./image-lockdown.md#新-image-被擋下)。記錄到 Tetragon 自身 log 的 Policy 標示 **Records Tetragon's own log**，見 [Records Tetragon's own log](#records-tetragons-own-log) |
| **Scope** | 作用範圍：`cluster`（叢集層級）或 `namespaced`（Namespace 層級） |
| **Mode** | 執行模式下拉選單：可直接在列表中切換 `Monitoring` 或 `Protect`，無需進入編輯頁 |
| **Namespace** | Namespace-scoped Policy 所屬的 Namespace；Cluster-scoped 顯示「-」 |
| **Created By** | 建立此 Policy 的使用者帳號；以 `kubectl apply` 建立的 Policy 顯示 `k8s-apply` |
| **Created Time** | Policy 建立的完整時間戳記 |
| **Actions** | `Edit`（進入編輯頁面）與 `Delete`（刪除）按鈕。[Image Lockdown](./image-lockdown.md) 產生的 Policy 顯示 `View`，只能檢視 |

:::note[Edit 的開啟方式]
- **K8s Sentinel 建立的 Policy**：表單能呈現時以表單編輯器開啟，否則以 YAML 編輯器開啟
- **`kubectl apply` 建立的 Policy**（Created By 為 `k8s-apply`）：一律直接以 **YAML 編輯器**開啟，顯示原作者撰寫的 YAML，避免表單儲存時改寫欄位順序、引號與註解，導致 Git 中的檔案與叢集內容不一致
:::

:::tip
**Mode 支援 inline 切換**：直接點擊列表中 Mode 欄位的下拉選單即可切換 Monitoring / Protect，Tetragon Agent 會在數秒內套用，無需進入編輯頁面。
:::

修改或切換一個處於 Protect 的 Policy 時，它在每個節點上約有一秒不生效。不中斷保護的步驟見 [變更受保護的工作負載而不中斷保護](./protected-workload-changes.md)。

---

## 建立新 Policy

K8s Sentinel 提供兩種自行撰寫規則的建立方式（不需要填寫規則的方式見 [Image Lockdown](./image-lockdown.md)）：

- 「**+ New Policy**」：圖形化表單編輯器，左側填寫規則、右側 **Generated YAML** 即時預覽（詳見[表單編輯器](./form-editor.md)）
- 「**+ New YAML**」：全螢幕 YAML 編輯器，直接撰寫完整的 TracingPolicy 定義（詳見 [YAML 編輯器](./yaml-editor.md)）

![建立 Policy 表單](/img/features/policy/create.png)

**共同設定：**

- **Policy Name**（必填）：TracingPolicy 的資源名稱，需符合 Kubernetes 命名規範（小寫英文、數字與連字號）
- **Namespace**：選擇目標 Namespace 建立 `TracingPolicyNamespaced`；選 **cluster-wide** 則建立套用全叢集的 `TracingPolicy`
- **Mode**（頁面右上角下拉）：選擇初始執行模式。新的 Policy 以 `Monitoring` 建立，確認沒有誤判後再切換至 `Protect`

填寫完成後，點擊「**Apply**」套用。

**建立原理：** K8s Sentinel 根據表單內容自動產生對應的 TracingPolicy YAML，並透過 Kubernetes API Server 將資源建立至叢集，Tetragon Agent 會在數秒內套用新策略。建立動作在資源寫入後就會回應，不會等待 Tetragon 載入。儲存後列表立即顯示這個 Policy，並在約五秒後自行重新讀取；Tetragon 沒有成功載入時，列表自行把該 Policy 標示為 **Not active**，不需要重新整理頁面。

:::note
- 以已存在的名稱建立 Policy 會被拒絕，不會覆蓋既有的 Policy
- 表單無法完整表示的 Policy 會以 YAML 編輯器開啟，避免儲存時遺失欄位
:::

---

## Not active

Policy 存在於叢集中，不代表 Tetragon 已經載入它。任何一個節點的 Tetragon 載入失敗時，列表會在該 Policy 的名稱旁標示紅色的 **Not active**，滑鼠懸停可以看到 Tetragon 回報的原因。這樣的 Policy 雖然存在，但**不會有任何作用**。

![Tracing Policy 列表，其中一個 Policy 的名稱旁標示紅色的 Not active](/img/features/policy/not-active.png)

| 狀態 | 列表的顯示 |
|---|---|
| Policy 正常生效 | 沒有標示 |
| 任何一個節點的 Tetragon 載入失敗 | **Not active** |
| 狀態還不知道：有節點的 Tetragon 仍在載入，或自 Policy 變更後還沒有被詢問 | 沒有標示 |

只有在確認 Tetragon 已經處理目前儲存的這一版 Policy 之後，列表才顯示狀態。

### 列表自行重新讀取

列表不等待 Tetragon。Tetragon 在某些節點上需要數秒才能載入一個 Policy。

| 項目 | 行為 |
|---|---|
| 儲存、刪除或切換 Mode 之後 | 列表立即顯示結果，約五秒後自行重新讀取，**Not active** 不需要重新整理頁面或按「**Refresh**」就會出現 |
| 同時變更多個 Policy | Tetragon 一次載入一個 Policy。列表持續重新讀取，間隔逐漸拉長，最長五分鐘 |
| `GET /api/policies` | 狀態還不知道的 Policy 帶有 `"pending": true`。載入失敗的 Policy 帶有 `inactive`，內容是 Tetragon 回報的原因 |

### 一個叢集最多 127 個 Tracing Policy

Tetragon 在每個節點上最多保存 128 個 Policy，其中一個由 Tetragon 自己使用，而且每個 Policy 都會載入到每個節點。因此整個叢集**最多 127 個 Tracing Policy**，計算的是所有種類的總和：手動撰寫的、從 Behavior Discovery 建立的，以及每一個 [Image Lockdown](./image-lockdown.md)。

超過上限的 Policy 仍然可以建立，但不會有任何作用，列表會標示為 **Not active**。

:::caution[刪除其他 Policy 不會讓它恢復]
因為超過上限而載入失敗的 Policy，在騰出空間之後也不會被重新載入。請**刪除該 Policy 再重新建立**。
:::

這個上限是 Tetragon 的固定值（[cilium/tetragon#4191](https://github.com/cilium/tetragon/issues/4191)），在 Tetragon 1.8.0 上量測。

---

## Records Tetragon's own log

Tetragon 預設把每一筆事件寫入 `/var/log/tetragon/` 下的 log。監看 `/var/log` 寫入的 Policy 會把這個寫入動作記錄成新的事件，新的事件又被寫入 log，事件因此不會停止，真正的事件會被丟棄。列表會在偵測到這種情況的 Policy 名稱旁標示 **Records Tetragon's own log**。

出現這個標示時，必須完成下列其中一項：

- 關閉 Tetragon 的事件 log，見 [關閉既有 Tetragon 的事件 log](../installation/tetragon-install.md#關閉既有-tetragon-的事件-log)。v0.94.15 起安裝程式安裝的 Tetragon 已經關閉
- 在 Policy 中排除 `/usr/bin/tetragon`：

  ```yaml
      matchBinaries:
      - operator: "NotIn"
        values:
        - "/usr/bin/tetragon"
  ```

內建的 **Monitor All File Access** 範本自 v0.94.15 起已包含這個排除條件。以舊範本建立的 Policy 不會自動更新，必須加上排除條件，或以範本重新建立。

---

## 一次全部切回 Monitoring

Protect 只能在列表的 **Mode** 欄位逐一為每個 Policy 開啟。

只要有任何 Policy 處於 Protect，列表右上角就會出現「**Set all to Monitoring**」按鈕，可以一次停止所有 Policy 的阻擋。

![Set all to Monitoring 確認對話框](/img/features/mode/set-all-monitoring.png)

詳見 [執行模式切換](./execution-mode.md)。
