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

![Network Topology 總覽](/img/features/network-topology/overview.png)

**節點與圖例說明**（圖例只列出畫面上實際出現的類型）：

| 圖示 | 說明 |
|---|---|
| **Pod 節點** | 叢集內的 Pod，顯示 Namespace 與 Pod 名稱；**被隔離（Quarantine）的 Pod 帶紅框與鎖頭圖示**；**自身 Image 有 Critical 弱點的 Pod，左上角帶紅色 bug 圖示** |
| **Node 節點** | Kubernetes Node（藍色），顯示節點名稱與 IP 位址 |
| **Link-local 節點** | `169.254.0.0/16` 等本地鏈路位址（灰色），例如 Sidecar 對 cloud metadata（`169.254.169.254`）的探測，與外部流量區分開 |
| **External 節點** | 叢集外部的連線來源或目標（琥珀色）；經節點 SNAT 進入的外部流量標為「world via 節點名」 |
| **紅色虛線邊** | 被 Network Policy **拒絕**的連線；點擊可看到是哪一條 Policy 擋下的（default-deny 造成的丟棄無規則可歸因時會如實顯示，不會捏造） |
| **Exposed 連線** | 標示為 Exposed 的邊線，代表外部可直接觸及 Pod / Node 的暴露路徑。偵測來源涵蓋 Service（NodePort / LoadBalancer / externalIPs）、Kubernetes Ingress、OpenShift Route、Gateway API（HTTPRoute / GRPCRoute / TCPRoute / TLSRoute / UDPRoute）、Istio VirtualService / Gateway、Traefik IngressRoute 系列、Contour HTTPProxy 與 hostNetwork / hostPort；未安裝的 CRD 會自動略過 |
| **×N 標籤** | 同一組來源/目標的連線彙整為一條邊，數字為連線次數，各 Port 明細在點擊後的詳情面板中 |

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

## 查看過去的連線

即時的拓撲圖只保留最近 15 分鐘，沒有人注意到的拒絕連線會隨之消失。K8s Sentinel 另外以小時為單位保存每一條連線（允許與被拒絕的都保存），工具列的第一個選單可以在 **Live** 與過去的一段時間之間切換：`Last hour`、`Last 6 hours`、`Last 24 hours`、`Last 3 days`、`Last 7 days`。

![時間範圍選單](/img/features/network-topology/range.png)

過去的拓撲圖與即時的有幾點不同：

- **已經不存在的 Pod 仍然會畫出來**，以虛線外框與淡色文字顯示，並保留當時的 IP 位址。圖例會多出 **Deleted**。這種 Pod 的詳情面板沒有 Quarantine 按鈕
- **在這段時間內曾經被拒絕過的來源/目標，會畫成被拒絕的連線**，並顯示當時判定的 Policy。回頭找出沒有人注意到的拒絕，正是這個功能的用途
- **不會自動更新**，只在按 **Refresh** 時重新讀取。連線詳情會多出 **Last seen**（最後一次出現的時間）
- 這段時間內沒有任何連線時，顯示 `No connections were recorded in this period.`

![Last hour 的拓撲圖：已刪除的掃描 Pod 與連線的 Last seen](/img/features/network-topology/history.png)

| 項目 | 說明 |
|---|---|
| **時間範圍以整點計算** | `Last hour` 會回溯到上一個小時的開頭，因此實際涵蓋的時間介於一到兩小時之間 |
| **保留天數** | 在「**Settings → Event Retention → Network Topology**」設定，預設與上限都是 7 天，最少 1 天，見 [事件保留設定](./event-retention.md#network-topology-保留設定) |
| **儲存位置** | K8s Sentinel 資料目錄下的 `topology-history/`，每小時一個壓縮檔。使用預設的 `emptyDir` 時，Pod 被取代（包含升級）就會遺失，要保留數天的歷史需要 [PersistentVolume](../installation/persistent-storage.md) |
| **大小** | 小型叢集每小時約數十 KB，隨互相連線的 Pod 數量以及 Pod 的建立與刪除而增加。每個小時最多記錄 50,000 組來源/目標，超過的新組合不再記錄 |

:::note
上游測試時只讀取過 `Last hour`；在大型叢集上讀取一週歷史所需的時間尚未量測。
:::

---

## Pod 詳情與隔離

點擊任一個 Pod 節點，右側會開啟 **Pod Detail** 面板，顯示 Pod 名稱、Namespace、IP 與對外暴露的路徑。Admin 可以直接在這個面板點擊「**Quarantine this pod**」隔離該 Pod，操作方式見 [Quarantine](./quarantine.md)。

---

## 連線詳情（Connection Detail）

點擊任一條邊線，右側會開啟 **Connection Detail** 面板，顯示該連線的完整資訊：

![Connection Detail 面板](/img/features/network-topology/connection-detail.png)

| 欄位 | 說明 |
|---|---|
| **來源 / 目標** | 連線兩端的 Pod 名稱與 IP 位址 |
| **Connections** | 累計連線次數 |
| **Ports** | 使用的目標 Port 及各 Port 的連線次數 |

---

## 弱點標示

若已安裝 Trivy Operator，Pod 自身的 Image 有 Critical 弱點時，節點**左上角**會出現紅色 bug 圖示，與另一個角落的網路狀態標示並存。點擊該 Pod，詳情面板會顯示 Critical 弱點數量，並在該 Pod 同時可從叢集外部觸及時特別註明。

標示依據的是**每個 Pod 自己正在執行的 Image**：仍在執行舊的、未掃描 Image 的 Pod，不會因為新版 Image 的掃描結果而被標示。完整的弱點清單見 [工作負載弱點](./vulnerabilities.md)。

![帶弱點標示的 Pod 與詳情面板](/img/features/network-topology/vulnerability-marker.png)

畫面上有這類 Pod 時，圖例會多出「Critical CVEs」一項。

---

## 篩選與檢視選項

頁面頂部工具列提供以下篩選與檢視工具：

| 元素 | 說明 |
|---|---|
| **Live** | 時間範圍：即時的拓撲圖，或過去的一段時間，見 [查看過去的連線](#查看過去的連線) |
| **All namespaces** | 選擇特定 Namespace，僅顯示該 Namespace 相關的連線。清單可以搜尋，名稱會完整顯示（各頁面的 Namespace 篩選器皆同） |
| **Pod name...** | 輸入 Pod 名稱關鍵字，快速定位特定節點 |
| **View 選單** | 勾選檢視選項：`Hide kube-system`（隱藏 kube-system，預設開啟。工作負載的 DNS 查詢仍會保留，見下方說明）、`Hide health probes`（隱藏健康檢查流量，預設開啟）、`Exposed only`（僅顯示對外暴露的連線）、`Auto refresh`（自動更新，預設開啟，只作用於 Live） |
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
建議讓工作負載正常運行一段時間、累積足夠的網路觀測資料後，再依拓撲圖上實際觀察到的連線（來源、目標與 Port）制定 Network Policy 的 Whitelist 規則，可有效避免遺漏必要連線。
:::
