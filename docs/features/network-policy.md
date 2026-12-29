---
id: network-policy
title: Network Policy
sidebar_position: 17
---

# Network Policy

## 功能說明

Network Policy 頁面在同一個列表中管理兩種 Network Policy，由 **Kind** 欄位標示：

| Kind | 資源 | 說明 |
|---|---|---|
| **Cilium** | `CiliumNetworkPolicy`、`CiliumClusterwideNetworkPolicy` | 需要叢集以 Cilium 作為 CNI |
| **Native** | Kubernetes 原生的 `NetworkPolicy`（`networking.k8s.io/v1`） | 由叢集使用的 CNI 執行。沒有 Cilium 的叢集只提供這一種 |

同一個 Namespace 中名稱相同、Kind 不同的兩個 Policy 是兩個獨立的 Policy：各自編輯與刪除，編輯不會把其中一種變成另一種。

本頁先說明 Cilium 的表單，Native 的差異見 [Native](#native)。

透過圖形化表單即可定義 Pod 之間的 Ingress（入站）與 Egress（出站）網路存取規則，無需手寫 YAML；K8s Sentinel 會依表單內容自動產生對應的 `CiliumNetworkPolicy` 資源並套用至叢集。

Pod 的網路存取控制由 Network Policy 負責，TracingPolicy 表單沒有網路規則：TracingPolicy 專注於行程與檔案層級的安全控管，網路層級的允許/封鎖規則統一在本頁面管理。

---

## 查看 Policy 清單

進入「**Policies → Network Policy**」頁面後，所有已建立的 Network Policy 會以表格形式列出。

![Network Policy 列表頁](/img/features/network-policy/list.png)

**表格欄位說明：**

| 欄位 | 說明 |
|---|---|
| **Name** | Policy 的資源名稱 |
| **Kind** | `Cilium` 或 `Native` |
| **Scope** | Namespaced Policy 顯示所屬 Namespace；Cluster-wide Policy 顯示 cluster |
| **Applies to** | 此 Policy 管轄的 Pod Label 選擇條件（例如 `app=backend`） |
| **Rules** | 規則數量摘要：`in N` 表示 N 條 Ingress 規則、`out N` 表示 N 條 Egress 規則 |
| **Default Deny** | 顯示此 Policy 造成預設封鎖的方向（`Ingress` / `Egress`）；Whitelist 模式下未列入規則的流量一律被拒絕 |
| **Created By** | 建立此 Policy 的使用者帳號 |
| **Created Time** | Policy 建立的完整時間戳記 |
| **Actions** | `Edit`（進入編輯頁面）與 `Delete`（刪除，附確認對話框）按鈕。沒有 Network Policy 的 Manage 權限時顯示 `View`，以唯讀的 YAML 開啟 |

頁面頂部的「**+ From Traffic**」依一個工作負載實際出現過的連線產生 Policy，見 [從流量產生 Network Policy](./network-policy-from-traffic.md)。

頁面頂部另外提供「**Search by name...**」搜尋框、「**All namespaces**」Namespace 篩選器，以及其右側的 Kind 篩選器（**All kinds**、**Cilium**、**Native**）。Kind 篩選器只在叢集同時可以使用這兩種 Policy 時出現。叢集中既有的 Kubernetes NetworkPolicy 也會列出。

Scope 的 `cluster`、Default Deny 的方向以灰色標籤顯示，因為它們描述的是 Policy 的設定，不是發生的事件；紅色只用於實際被阻擋或失敗的項目。

---

## 建立新 Policy（表單）

點擊「**+ New Policy**」按鈕進入圖形化建立頁面，先在 **Kind** 選擇 `Cilium` 或 `Native`。左側為表單、右側為 **Generated YAML** 即時預覽（視窗較窄時兩者上下排列）。以下為 Cilium 的表單。

![建立 Network Policy 表單](/img/features/network-policy/new-form.png)

### 基本欄位

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | ✅ | Policy 資源名稱，需符合 Kubernetes 命名規範 |
| **Scope** | ✅ | `Namespaced`（選擇器僅比對該 Namespace 內的 Pod，產生 `CiliumNetworkPolicy`）或 `Cluster-wide`（產生 `CiliumClusterwideNetworkPolicy`） |
| **Namespace** | Namespaced 時必填 | Policy 所屬 Namespace |
| **Comment** | - | 註解說明，方便團隊了解此 Policy 的用途 |
| **Applies to** | ✅ | 以 key=value Label 指定此 Policy 管轄的目標 Pod（`endpointSelector`），至少需一組 Label |

:::tip[Selector 即時預覽]
編輯 **Applies to** 時，表單會即時顯示目前選擇器**實際匹配到哪些 Pod**（例如 `Selects 3 pods in demo: web-1, web-2, db-1`）。選不到任何 Pod 時以**紅色**警示（通常是 Label 打錯字）、空選擇器將管轄全部 Pod 時以**橘色**警示，讓您在 Apply 之前就能發現「選錯對象」這類最危險的 Policy 錯誤。
:::

### Ingress / Egress 規則

Ingress 與 Egress 區段各自獨立設定，結構相同。**未新增任何規則的方向不會納入 Policy**（該方向流量不受此 Policy 影響）。

**Mode（每個方向各自設定）：**

| Mode | 說明 |
|---|---|
| **Whitelist** | 白名單：僅允許規則中列出的流量，其餘一律拒絕（形成該方向的 Default Deny） |
| **Blacklist** | 黑名單：僅封鎖規則中列出的流量，其餘一律允許 |

**每條 Rule 的設定項目：**

| 欄位 | 說明 |
|---|---|
| **From / To - kind** | 對象類型：`Labels`（以 Pod Label 選擇對象）、`Entity`（Cilium 保留身分）、`IP / CIDR` 或 `FQDN`（僅限 Egress 的 Whitelist） |
| **From / To** | Labels：輸入一組以上的 key=value Label；Entity：從下拉選擇 `world`、`cluster`、`host`、`remote-node`、`all`、`init`、`health`、`unmanaged`；IP / CIDR：輸入 IP 或網段（單一 IP 會寫成 /32 單主機 CIDR）；FQDN：輸入網域名稱，支援萬用字元（`github.com`、`*.github.com`） |
| **Peer namespace** | （Labels 時）指定對象 Pod 所屬的 Namespace。**跨 Namespace 的對象必須指名**：Namespaced Policy 的 Label 選擇器只比對自己的 Namespace，例如允許連往 `kube-system` 的 CoreDNS 時若未指名 Namespace，規則會選不到任何對象，流量將被 Whitelist 造成的 default-deny 丟棄 |
| **Ports** | 選填；點擊「**+ Add Port**」新增 Port 與協定（TCP / UDP），留空表示不限制 Port |
| **L7 - HTTP rules** | 選填；點擊「**+ Add HTTP rule**」設定 HTTP Method 與 Path 的 L7 過濾規則。設定 HTTP rule 時必須同時指定至少一個 Port。**Blacklist 模式下 L7 欄位停用**：Cilium 的 deny 規則只支援 L3/L4，「拒絕 POST /admin」須改以 Whitelist 表達 |

:::note[FQDN 對象的限制與 DNS 規則]
- **FQDN 只存在於 Egress 的 allow（Whitelist）方向**：Cilium 是從 Pod 收到的 DNS 回應學習網域對應的 IP，Ingress 與 Deny 方向沒有可比對的資訊，表單會直接說明而不是產生一條永遠不會生效的規則。
- 選用 FQDN 時，比對所依賴的 **DNS visibility 規則會自動附帶**；否則 Whitelist 的 Egress 會先把 DNS 本身擋掉，網域永遠解析不了。這條規則在表單讀取時自動摺疊、儲存時自動補回；手寫的變體則會以 YAML 模式開啟而不被改寫。
:::

表單下方會即時列出未完成的必填項目清單，全部通過驗證後「**Apply**」按鈕才會啟用。點擊 Apply 即建立 Policy 並套用至叢集。

### Whitelist 擋掉的比你列出的更多

:::caution
Whitelist 會讓該方向進入 default-deny，**連 kubelet 的探測與 Cilium 健康檢查也會被擋**，導致 Pod 被反覆重啟。
:::

Cilium 中只要某方向存在 allow 規則，該 Endpoint 在該方向就進入 default-deny。一條只允許 `app=frontend` 的 Ingress Whitelist 也會擋掉 kubelet 的 liveness / readiness 探測（來自節點，不帶任何 Pod Label）與 Cilium 自身的健康檢查。請在原本的規則之外，加上兩條 Entity 對象規則：

| 規則 | 對象 | 用途 |
|---|---|---|
| 1 | Labels `app=frontend` | 你原本要允許的流量 |
| 2 | Entity `host` | kubelet 探測 |
| 3 | Entity `health` | Cilium 健康檢查 |

被 Policy 拒絕的流量會成為 [Security Events](./notifications.md)、觸發 Alerts / Syslog，並在 [Network Topology](./network-topology.md) 上以紅色虛線呈現。

**執行原理：** K8s Sentinel 依表單內容產生 `CiliumNetworkPolicy`（或 `CiliumClusterwideNetworkPolicy`）YAML，透過 Kubernetes API Server 建立資源，由叢集內的 Cilium CNI 於資料平面即時強制執行。L7 HTTP 規則由 Cilium 的 Envoy 代理處理。

---

## Native

Kind 選擇 **Native** 時，表單的結構與 Cilium 相同（**Applies to** 在上，下方是各方向的規則），但只提供 Kubernetes 支援的內容：

| 項目 | 說明 |
|---|---|
| **一律為 Namespace 層級** | Kubernetes 沒有叢集層級的 `NetworkPolicy` |
| **Applies to** | 可以不填 Label，代表選取該 Namespace 的所有 Pod。整個 Namespace 的 default deny 就是這樣寫的 |
| **只有允許規則** | Kubernetes 沒有拒絕規則，因此沒有 Blacklist，也沒有 Mode。有規則的方向只放行規則列出的流量，其餘丟棄 |
| **沒有規則的方向** | 選擇 **Unrestricted**（Policy 不包含這個方向）或 **Deny all**（在 `policyTypes` 列出該方向但不允許任何流量）。表單一律寫出 `policyTypes` |
| **對象（Peer）** | **Labels**（可另外指定 **Peer namespace**）、**IP / CIDR** 或 **Any**。Labels 與 Namespace 寫在同一條規則時，代表「該 Namespace 中帶有這些 Label 的 Pod」；Namespace 以每個 Namespace 都有的 `kubernetes.io/metadata.name` Label 寫入。**Any** 產生沒有對象的規則：在指定的 Port 上允許所有來源或目的地 |
| **沒有 Entity、FQDN 與 L7 HTTP 規則** | 這些是 Cilium 的功能 |

- 以表單建立的 Policy 帶有 `sentinel.io/builder: "true"`，按 **Edit** 會回到表單
- 表單無法呈現的內容會以 YAML 開啟：`matchExpressions`、以其他 Label 選擇 Namespace、`ipBlock.except`、具名 Port、Port 範圍、一條規則中有多個對象，或沒有寫 `policyTypes`

:::note[能看到多少取決於 CNI]
在 Cilium 之下，Kubernetes NetworkPolicy 丟棄的流量與其他流量一樣會成為 [Security Events](./notifications.md)（註明 Policy 名稱）、觸發 Alert，並在 Network Topology 以紅色連線顯示。叢集原本就有這類 Policy 時，會開始看到它們的阻擋事件。使用其他 CNI 時，Policy 在這裡管理、由該 CNI 執行，K8s Sentinel 看不到它們丟棄了什麼。
:::

:::caution[需要 ClusterRole 的 networkpolicies 權限]
`deploy/sentinel.yaml` 的 ClusterRole 授予 `networking.k8s.io` 的 `networkpolicies`。缺少這項權限時，頁面仍可使用，但只顯示 Cilium 的 Policy，Native 會顯示 **no access**。
:::

---

## 以 YAML 建立 Policy

點擊「**+ New YAML**」可切換至全螢幕 YAML 編輯器，直接撰寫或貼上完整的資源定義，Cilium 與 Native 兩種 manifest 都可以。

Policy 的作用範圍由 manifest 的 `kind` 決定：`CiliumNetworkPolicy` 為 Namespace 層級，`CiliumClusterwideNetworkPolicy` 為叢集層級，`NetworkPolicy` 為 Namespace 層級。完成後點擊「**Apply**」套用。

以已存在的名稱從 YAML 建立 Policy 會被拒絕，不會覆蓋既有的 Policy。

:::note[隔離用的 Policy 在列表中為唯讀]
[Quarantine](./quarantine.md) 使用的 `sentinel-quarantine` 會出現在 Network Policy 列表中，但只能查看，不能從這裡編輯。否則只有 Network Policy 管理權限、沒有 Quarantine 權限的帳號可以修改它，讓所有被隔離的 Pod 恢復連線，而頁面仍顯示它們處於隔離狀態。
:::

---

:::info
Kind 為 Cilium 的 Policy 需要叢集使用 **Cilium** 作為 CNI。
:::

:::tip
制定 Whitelist 規則前，先到「**Network Topology**」頁面確認 Pod 之間的實際連線關係（來源、目標與 Port），再依據觀察結果撰寫規則。遺漏的連線會在 Policy 套用後被阻擋，導致服務中斷。
:::
