---
id: network-topology
title: 網路拓撲（Network Topology）
sidebar_position: 10
---

# 網路拓撲（Network Topology）

## 功能說明

Network Topology 以互動式圖形介面呈現叢集內各 Pod 之間的實際網路連線關係，資料來源為 **Cilium** 觀測到的網路流量（含 L7 應用層資訊，頁面右上角顯示「Cilium · L7」標示）。透過此視覺化圖形，維運人員無需解讀原始事件日誌，即可直觀掌握叢集內的流量走向，協助識別異常連線並作為制定 [Network Policy](./network-policy.md) 的依據。

沒有 Cilium 的叢集由 K8s Sentinel 自己的 flow agent 提供流量，顯示的內容有些差異（例如沒有 HTTP 細節），見 [沒有 Cilium 的叢集](../installation/without-cilium.md)。

---

## 查看網路拓撲圖

進入「**Network Topology**」頁面後，叢集內已觀察到的網路連線會自動以節點圖形式呈現。圖上顯示的是**最近 15 分鐘視窗內**的即時流量：停止的連線會從圖上消失，恢復後重新出現。開啟 Auto refresh 時每 60 秒靜默更新（不會閃爍或重置視角）。

![Network Topology 總覽](/img/v0.94/features/network-topology/overview.png)

**節點與圖例說明**（圖例只列出畫面上實際出現的類型）：

| 圖示 | 說明 |
|---|---|
| **Pod 節點** | 叢集內的 Pod，顯示 Namespace 與 Pod 名稱；**被隔離（Quarantine）的 Pod 帶紅框與鎖頭圖示**，隔離尚未生效時鎖頭為琥珀色，見 [隔離狀態](./quarantine.md#隔離狀態)；**自身 Image 有 Critical 弱點的 Pod，左上角帶紅色 bug 圖示** |
| **Node 節點** | Kubernetes Node（藍色），顯示節點名稱與 IP 位址 |
| **Link-local 節點** | `169.254.0.0/16` 等本地鏈路位址（灰色），例如 Sidecar 對 cloud metadata（`169.254.169.254`）的探測，與外部流量區分開 |
| **External 節點** | 叢集外部的連線來源或目標（琥珀色）；經節點 SNAT 進入的外部流量標為「world via 節點名」 |
| **Internal network 節點** | 位於 [內部網路](./internal-networks.md) 清單中的叢集外部位址（藍綠色），節點上顯示該網路的名稱而不是 External |
| **紅色虛線邊** | 被 Network Policy **拒絕**的連線；點擊可看到是哪一條 Policy 擋下的（default-deny 造成的丟棄無規則可歸因時會如實顯示，不會捏造）。同一組來源/目標只畫一條邊，只要有任何一個 Port 被拒絕就是紅色，見 [被拒絕的連線](#被拒絕的連線) |
| **Exposed 連線** | 標示為 Exposed 的邊線，代表外部可直接觸及 Pod / Node 的暴露路徑。偵測來源涵蓋 Service（NodePort / LoadBalancer / externalIPs）、Kubernetes Ingress、OpenShift Route、Gateway API（HTTPRoute / GRPCRoute / TCPRoute / TLSRoute / UDPRoute）、Istio VirtualService / Gateway、Traefik IngressRoute 系列、Contour HTTPProxy 與 hostNetwork / hostPort；未安裝的 CRD 會自動略過 |
| **×N 標籤** | 同一組來源/目標的連線彙整為一條邊，數字為次數，各 Port 明細在點擊後的詳情面板中 |

下列流量不會畫出來：

| 流量 | 說明 |
|---|---|
| **網路本身的雜訊** | 來源或目的是未指定位址、multicast、broadcast 或 IPv6 link-local 位址的流量，例如 neighbour discovery、router advertisement |
| **沒有人回應的連線** | 連到關閉的 Port、不存在的主機或任何沒有回應的目的時，圖上不會有邊，連線詳情也不會列出該 Port。沒有任何 Policy 拒絕它，畫出來會被誤讀成可以連通的連線。在 Cilium 叢集上，Hubble 把這種請求回報為已轉送，K8s Sentinel 會保留最多 15 秒，看到回應後才畫出來 |
| **兩端都在叢集外部的流量** | 只發生在使用 flow agent 的叢集：agent 觀察節點的網路介面，同一個網段上其他主機之間的流量與廣播也會經過。兩端都不是 Pod 或節點的流量不屬於叢集 |
| **Pod 對外連線在節點上的第二次回報** | Pod 連往叢集外部時，節點會把來源位址換成自己的位址，Hubble 會以節點的位址再回報一次。這條連線只從 Pod 畫出一次；節點自己發起的連線仍然從節點畫出 |

Hubble Relay 連不到某個節點時，拓撲圖上方會顯示黃色訊息並列出節點名稱：只有該節點看得到的連線不在圖上。處理方式見 [開放節點之間的 Port](../installation/cilium-install.md#開放節點之間的-port)。

### OpenShift Route

在 OpenShift 上，透過 `Route` 對外提供服務的 Pod 會被標示為 Exposed，並顯示從外部到 Pod 的路徑：router 提供服務的 host 與 path、TLS 的終止方式（edge、passthrough 或 reencrypt）、Route，以及背後的 Service。

- Route 指向的每一個 Service 都會被追蹤，包含 `alternateBackends`；weight 為 0 的 backend 不列入
- 沒有任何 router 接受（admitted）的 Route 不會顯示，例如 host 被其他 Route 佔用而實際上沒有被提供服務的 Route
- OpenShift 由 Ingress 產生的 Route 只會以該 Ingress 顯示一次

這需要 `deploy/sentinel.yaml` 的 ClusterRole 授予 `route.openshift.io` 的 `routes`（`get`、`list`）。不是 OpenShift 的叢集不受影響。

### host network 上的 Pod

使用 host network 的 Pod 與 kubelet、API Server 以及同一節點上其他 host network 的 Pod 共用節點的 IP，而流量只帶有這個位址。K8s Sentinel 以兩種方式分辨這類 Pod 與節點本身的流量，兩種方式都無法判定的仍歸為節點：

| 方向 | 判定方式 |
|---|---|
| **進入節點的流量** | 目的 Port 恰好由一個 host network 的 Pod 宣告時，畫到該 Pod。沒有 Pod 宣告，或有多個 Pod 宣告的 Port，仍歸為節點 |
| **Pod 送出的流量** | Tetragon 看到該 Pod 的行程開啟連線時，從該 Pod 畫出 |

以 host network 執行的 ingress router（例如 bare metal 上 OpenShift 的 router）因此會出現在圖上：外部流量落在它身上，它再連到各 Route 背後的 Pod。

為了判定送出的流量，K8s Sentinel 自己維護一條 Tracing Policy **`sentinel-host-connections`**，回報 Pod 從 host network 開啟的 TCP 連線：

- 它**不會出現在 Tracing Policy 列表**，它的事件也不是 Security Events
- 被刪除後會在一分鐘內重新建立
- `uninstall.sh` 會移除它

限制：K8s Sentinel 啟動前就已開啟的連線，在重新開啟之前仍歸為節點；UDP 不會被追蹤。已在 OpenShift 4.22（OVN-Kubernetes）上測試，尚未在 Cilium 叢集上執行過；在 Cilium 叢集上，流量可能比指出來源的事件更早到達，這時會被畫成節點的流量。

---

## 依流量方向篩選

工具列的 **Traffic** 選單只留下以某個方向穿越叢集邊界的連線。它可以和其他篩選條件一起使用，在即時的拓撲圖與過去的時間範圍都有效。

![Traffic 選單](/img/v0.94/features/network-topology/traffic.png)

| 選項 | 留下的連線 |
|---|---|
| **All traffic** | 全部（預設） |
| **Inbound** | 從叢集外部的位址連到 Pod |
| **Outbound** | 從叢集連到外部的位址 |
| **Within the cluster** | 兩端都在叢集內 |
| **Inbound from internet**、**Inbound from internal networks** | 進入叢集的連線，依來源是網際網路或內部網路分開 |
| **Outbound to internet**、**Outbound to internal networks** | 離開叢集的連線，依目的是網際網路或內部網路分開 |

區分網際網路與內部網路的四個選項，只有在圖上有位址屬於某個內部網路時才會出現。

### 內部網路

從辦公室連進來的連線來自叢集外部，但不是來自網際網路。在「**Settings → Internal Networks**」列出組織自己的網路（名稱與位址範圍）之後，屬於這些範圍的外部位址會以藍綠色顯示，並標上網路的名稱。設定方式見 [內部網路](./internal-networks.md)。

![屬於 Office 網路的外部位址](/img/v0.94/features/network-topology/internal-network.png)

- 點擊這種節點，詳情面板會多出 **Internal Network** 欄位
- 圖例會多出 **Internal network** 與 **to Internal network**
- 沒有宣告任何對外暴露路徑的 Pod 收到內部網路的流量時仍然會被標示，訊息為 `Receiving traffic from an internal network without any declared exposure path`

K8s Sentinel 知道的是連線抵達叢集時的來源位址，因此有兩個限制：

| 情況 | 結果 |
|---|---|
| 連線經過會改寫來源位址的 NodePort 或 load balancer | 畫成 **world via 節點名**，無法歸到任何網路 |
| 連線經過 ingress controller 或 OpenShift router | 用戶端的位址出現在連到 router 的那一段，不在 router 連到 Pod 的那一段 |

---

## 查看過去的連線

即時的拓撲圖只保留最近 15 分鐘，沒有人注意到的拒絕連線會隨之消失。K8s Sentinel 另外以小時為單位保存每一條連線（允許與被拒絕的都保存），工具列的第一個選單可以在 **Live** 與過去的一段時間之間切換：`Last hour`、`Last 6 hours`、`Last 24 hours`、`Last 3 days`、`Last 7 days`。選單只列出保留天數涵蓋的時間範圍，例如保留 2 天時沒有 `Last 3 days` 與 `Last 7 days`。

![時間範圍選單](/img/v0.94/features/network-topology/range.png)

過去的拓撲圖與即時的有幾點不同：

- **已經不存在的 Pod 仍然會畫出來**，以虛線外框與淡色文字顯示，並保留當時的 IP 位址。圖例會多出 **Deleted**。這種 Pod 的詳情面板沒有 Quarantine 按鈕
- **已經執行結束但還沒被刪除的 Pod**（例如 Job 的 Pod）以實線外框與淡色文字顯示，圖例會多出 **Completed**
- **預設只畫出有連線被拒絕的已刪除與已結束 Pod**（來源或目的皆算）。Job 每執行一次就留下一個 Pod，一週的數量超過一張圖能呈現的範圍。在 **View** 選單勾選 `Show deleted and completed pods` 可以畫出全部
- **在這段時間內曾經被拒絕過的來源/目標，會畫成被拒絕的連線**，並顯示當時判定的 Policy。回頭找出沒有人注意到的拒絕，正是這個功能的用途
- **不會自動更新**，只在按 **Refresh** 時重新讀取。連線詳情會多出 **Last seen**（最後一次出現的時間）
- 這段時間內沒有任何連線時，顯示 `No connections were recorded in this period.`

![Last hour 的拓撲圖：已刪除與已結束的 Pod、被拒絕的連線與 Last seen](/img/v0.94/features/network-topology/history.png)

![View 選單在過去的時間範圍多出 Show deleted and completed pods](/img/v0.94/features/network-topology/show-deleted.png)

| 項目 | 說明 |
|---|---|
| **時間範圍與次數** | 最後一次出現在時間範圍開始之前的連線不會畫出來。次數以整點為單位保存，因此畫出來的連線，次數會包含時間範圍起點所在的那個小時裡較早發生的部分 |
| **保留天數** | 在「**Settings → Event Retention → Network Topology**」設定，預設與上限都是 7 天，最少 1 天，見 [事件保留設定](./event-retention.md#network-topology-保留設定) |
| **儲存位置** | K8s Sentinel 資料目錄下的 `topology-history/`，每小時一個壓縮檔。使用預設的 `emptyDir` 時，Pod 被取代（包含升級）就會遺失，要保留數天的歷史需要 [PersistentVolume](../installation/persistent-storage.md) |
| **大小** | 小型叢集每小時約數十 KB，隨互相連線的 Pod 數量以及 Pod 的建立與刪除而增加。每個小時最多記錄 50,000 組來源/目標，超過的新組合不再記錄 |

:::note
上游測試時只讀取過 `Last hour`；在大型叢集上讀取一週歷史所需的時間尚未量測。
:::

---

## Pod 詳情與隔離

點擊任一個 Pod 節點，會開啟 **Pod Detail** 面板，顯示 Pod 名稱、Namespace、IP 與對外暴露的路徑。Admin 可以直接在這個面板點擊「**Quarantine this pod**」隔離該 Pod，操作方式見 [Quarantine](./quarantine.md)。

---

## 連線詳情（Connection Detail）

點擊任一條邊線，右側會開啟 **Connection Detail** 面板，顯示該連線的完整資訊：

![Connection Detail 面板](/img/v0.94/features/network-topology/connection-detail.png)

| 欄位 | 說明 |
|---|---|
| **From / To** | 連線兩端的名稱與 IP 位址 |
| **Count** | 次數。在 Cilium 叢集上單位是 **flows**：Hubble 回報它追蹤到的每一個封包，一個 HTTP 請求會是好幾個 flow。使用 flow agent 的叢集單位是 **connections**，每一條連線只計算一次：不同節點上的 Pod 之間的連線會由兩個節點的 agent 各回報一次，只計算開啟連線的 Pod 所在節點的那一筆 |
| **Counted since** | 只在即時的拓撲圖出現：次數從什麼時候開始計算。次數從這組來源/目標第一次出現時起算，不是從 15 分鐘視窗的開頭 |
| **Last seen** | 只在過去的時間範圍出現：最後一次出現的時間 |
| **Ports** | 使用的目的 Port 與協定，以及各自的次數。同一個號碼的不同協定分開列出，例如 `53/UDP` 與 `53/TCP`。v0.94.12 之前記錄的歷史只有 Port 號碼 |
| **Blocked ports** / **Allowed ports** | 只在被拒絕的連線出現，見 [被拒絕的連線](#被拒絕的連線) |
| **Protocol** | L7 資訊，例如 DNS 查詢的名稱，見 [DNS 查詢顯示的內容](#dns-查詢顯示的內容) |

### 被拒絕的連線

同一組來源/目標只畫一條邊，只要有任何 Port 被拒絕就畫成紅色。詳情面板在 **Blocked ports** 列出被拒絕的 Port，並在 **Allowed ports** 列出同一組來源/目標有通過的 Port，因此「一個 Port 被擋」不會被誤讀成「全部不通」。被拒絕過的 Port 不會同時列在 Allowed ports。

![被拒絕的連線：Blocked ports、Allowed ports 與擋下它的 Policy](/img/v0.94/features/network-topology/blocked-allowed.png)

在即時的拓撲圖上，被拒絕的連線何時消失取決於之後發生的事：

| 情況 | 結果 |
|---|---|
| 目的端在同一個 Port 回應了 TCP handshake（例如 Pod 解除隔離或 Policy 修改之後） | 紅色的邊立即消失 |
| 沒有這樣的回應 | 最後一次丟棄後維持紅色 2 分鐘 |
| 被拒絕的 L7 請求、UDP | 維持紅色 2 分鐘 |
| 擋下連線的 Policy 被刪除，而且沒有其他 Policy 接手管理該 Pod | 紅色的邊在半分鐘內消失 |
| 沒有 Policy 可以歸因的拒絕（例如 default-deny） | 不會因為 Policy 被刪除而提前消失，因為沒有任何依據可以判斷原因已經消失。依前述規則消失 |

過去的時間範圍不適用這些規則：只要在該時間範圍內被拒絕過，就畫成被拒絕。

### DNS 查詢顯示的內容

DNS 查詢能顯示多少，取決於流量的來源：

| 流量來源 | 顯示的內容 |
|---|---|
| **flow agent**（沒有 Cilium 的叢集） | 直接從封包讀取 DNS，每一筆查詢都帶有 **Protocol DNS**。agent 只帶回名稱的前 30 個字元左右，放不下的 label 會被捨去，因此較長的名稱會在某個「.」處被截斷。查詢有解析成功，而且名稱開頭是叢集內存在的 Service 時，K8s Sentinel 會補回結尾，例如 `web.shop.svc.cluster` 顯示為 `web.shop.svc.cluster.local`；其他較長的名稱維持收到時的樣子。其他限制見 [沒有 Cilium 的叢集](../installation/without-cilium.md) |
| **Cilium（Hubble）** | 只有經過 Cilium DNS proxy 的查詢才知道名稱，而 proxy 只處理「被帶有 DNS 規則的 Policy 選到」的 Pod。其他 Pod 的查詢只是一條連到 Port 53 的連線 |

要讓 Cilium 叢集上每一個 Pod 的查詢都顯示名稱，請套用內建的 **DNS Visibility** 範本：

1. 進入「**Policies → Templates**」的 **Network Policy** 分頁
2. 在 **DNS Visibility** 卡片點擊「**Use Template**」
3. 在開啟的 YAML 編輯器按「**Apply**」

套用後，連到 DNS Pod 的連線詳情會顯示 **Protocol DNS** 與查詢的名稱：

![套用 DNS Visibility 後的 DNS 查詢](/img/v0.94/features/network-topology/dns-lookup.png)

這條 Policy 是 `CiliumClusterwideNetworkPolicy`，選取所有 Pod，並設定 `enableDefaultDeny.egress: false`，因此不會阻擋任何原本允許的連線。使用前請留意：

- 需要 Cilium 1.16 以上
- 所有 DNS 查詢都會經過 Cilium 的 DNS proxy，會增加少許延遲
- 範本只在有 Cilium 的叢集列出

---

## 弱點標示

若已安裝 Trivy Operator，Pod 自身的 Image 有 Critical 弱點時，節點**左上角**會出現紅色 bug 圖示，與另一個角落的網路狀態標示並存。點擊該 Pod，詳情面板會顯示 Critical 弱點數量，並在該 Pod 同時可從叢集外部觸及時特別註明。

標示依據的是**每個 Pod 自己正在執行的 Image**：仍在執行舊的、未掃描 Image 的 Pod，不會因為新版 Image 的掃描結果而被標示。完整的弱點清單見 [工作負載弱點](./vulnerabilities.md)。

![帶弱點標示的 Pod 與詳情面板](/img/v0.94/features/network-topology/vulnerability-marker.png)

畫面上有這類 Pod 時，圖例會多出「Critical CVEs」一項。

---

## 篩選與檢視選項

頁面頂部工具列提供以下篩選與檢視工具：

| 元素 | 說明 |
|---|---|
| **Live** | 時間範圍：即時的拓撲圖，或過去的一段時間，見 [查看過去的連線](#查看過去的連線) |
| **All traffic** | 流量方向，見 [依流量方向篩選](#依流量方向篩選) |
| **All namespaces** | 選擇特定 Namespace，僅顯示該 Namespace 相關的連線。清單可以搜尋，名稱會完整顯示（各頁面的 Namespace 篩選器皆同） |
| **Pod name...** | 輸入 Pod 名稱關鍵字，快速定位特定節點 |
| **View 選單** | 勾選檢視選項：`Hide kube-system`（隱藏 kube-system，預設開啟。工作負載的 DNS 查詢仍會保留，見下方說明）、`Hide health probes`（隱藏健康檢查流量，預設開啟）、`Exposed only`（僅顯示對外暴露的連線）、`Auto refresh`（自動更新，預設開啟，只作用於 Live）、`Show deleted and completed pods`（只在過去的時間範圍出現，預設關閉） |
| **Auto Layout** | 重新自動排列所有節點位置 |
| **Refresh** | 立即重新查詢最新的連線資料 |

:::note[Hide kube-system 會保留 DNS 查詢]
開啟 `Hide kube-system` 時，工作負載的 DNS 查詢仍然會留在圖上，畫到它所查詢的 DNS Pod；被 Policy 拒絕的查詢也會顯示。該 DNS Pod 的其他連線不會顯示，只回應 kube-system 自己查詢的 DNS Pod 則維持隱藏。OpenShift 的 DNS Pod 位於 `openshift-dns`，這個 Namespace 本來就不會被隱藏。
:::

---

## 圖形操作

| 操作 | 說明 |
|---|---|
| **拖曳節點** | 可自由移動節點位置，調整圖形佈局 |
| **滾輪縮放** | 放大或縮小整體圖形 |
| **Zoom In / Out** | 點擊左下角 +/- 按鈕精確縮放 |
| **Fit View** | 將圖形縮放至完整顯示於視窗內 |
| **Toggle Interactivity** | 鎖定/解鎖圖形互動 |
| **Mini Map** | 右下角縮略圖，顯示整體拓撲的全局位置 |

---

## 運作原理

Cilium 作為叢集的 CNI，在資料平面觀測所有 Pod 的網路流量（包含 L7 層的協定資訊），各節點的 flow 由 **Hubble Relay** 彙整在單一 gRPC 端點。K8s Sentinel 後端透過 Relay 的 `GetFlows` 串流持續讀取全叢集流量，依 Pod、Node 與外部端點進行彙整，並將最新的連線關係提供給前端圖形渲染。開啟 `Auto refresh` 時，拓撲圖會自動更新以反映最新流量。

因此本功能需要 Cilium 啟用 `hubble.enabled=true`（流量觀測）**與** `hubble.relay.enabled=true`（K8s Sentinel 讀取的 `hubble-relay` 服務），詳見 [安裝與設定 Cilium](../installation/cilium-install.md)。

:::tip
制定 Network Policy 的 Whitelist 規則前，先讓工作負載正常運行並累積網路觀測資料，再依拓撲圖上實際觀察到的連線（來源、目標與 Port）撰寫規則。遺漏的連線會在 Policy 套用後被阻擋。
:::
