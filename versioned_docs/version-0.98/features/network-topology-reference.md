---
id: network-topology-reference
title: Network Topology 參考
---

# Network Topology 參考

「**Network Topology**」頁面的工具列、圖例、面板欄位，以及決定畫面內容的規則。操作步驟見 [查看網路拓撲](./network-topology.md)，畫面的設計方式見 [關於 Network Topology](./network-topology-concepts.md)。

## 資料來源

| 叢集 | 流量來源 | 頁面右上角的標示 |
|---|---|---|
| 有 Cilium | Hubble Relay，含 L7 應用層資訊 | `Cilium · L7` |
| 沒有 Cilium | K8s Sentinel 自己的 flow agent，見 [沒有 Cilium 的叢集](../installation/without-cilium.md) | - |

在 Cilium 叢集上，本功能需要 `hubble.enabled=true` 與 `hubble.relay.enabled=true`，見 [安裝與設定 Cilium](../installation/cilium-install.md)。

Hubble Relay 連不到某個節點時，拓撲圖上方顯示黃色訊息並列出節點名稱：只有該節點看得到的連線不在圖上。處理方式見 [開放節點之間的 Port](../installation/cilium-install.md#開放節點之間的-port)。

## 工具列

| 元素 | 說明 |
|---|---|
| **時間範圍選單** | `Live` 是最近 15 分鐘的即時拓撲圖：停止的連線會從圖上消失，恢復後重新出現。其他選項是過去的一段時間，見 [過去的時間範圍](#過去的時間範圍) |
| **Traffic 選單** | 流量方向，見 [Traffic 選單](#traffic-選單) |
| **All namespaces** | 只顯示所選 Namespace 相關的連線。清單可以搜尋，名稱完整顯示 |
| **搜尋框** | 提示文字是 `Pod, workload, Service...`，見 [搜尋](#搜尋) |
| **View 選單** | 檢視選項，見 [View 選單](#view-選單) |
| **Auto Layout** | 重新自動排列所有節點 |
| **Refresh** | 立即重新讀取連線資料 |

### 搜尋

搜尋框比對下列名稱，只要其中一個包含輸入的文字就符合，不分大小寫：

| 比對的名稱 | 說明 |
|---|---|
| Pod 的名稱 | 完整的 Pod 名稱 |
| workload 的名稱 | Pod Detail 的 **Workload** 所顯示的名稱 |
| Service 的名稱 | 選取該 Pod 的每一個 Service，包含 ClusterIP 類型 |

圖上留下符合的 Pod 與它們的連線，搜尋框右側顯示 `N matches`。

### Traffic 選單

選單留下以某個方向穿越叢集邊界的連線。它與其他篩選條件一起作用，在即時的拓撲圖與過去的時間範圍都有效。

| 選項 | 留下的連線 |
|---|---|
| **All traffic** | 全部（預設） |
| **Inbound** | 從叢集外部的位址連到 Pod |
| **Outbound** | 從叢集連到外部的位址 |
| **Within the cluster** | 兩端都在叢集內 |
| **Inbound from internet**、**Inbound from internal networks** | 進入叢集的連線，依來源是網際網路或內部網路分開 |
| **Outbound to internet**、**Outbound to internal networks** | 離開叢集的連線，依目的是網際網路或內部網路分開 |

區分網際網路與內部網路的四個選項，只有在圖上有位址屬於某個 [內部網路](#內部網路) 時才會出現。

### View 選單

| 選項 | 預設 | 說明 |
|---|---|---|
| `Hide kube-system` | 開啟 | 隱藏 kube-system。工作負載的 DNS 查詢仍然留在圖上，畫到它所查詢的 DNS Pod，被 Policy 拒絕的查詢也會顯示。該 DNS Pod 的其他連線不顯示，只回應 kube-system 自己查詢的 DNS Pod 維持隱藏。OpenShift 的 DNS Pod 位於 `openshift-dns`，這個 Namespace 不會被隱藏 |
| `Hide health probes` | 開啟 | 隱藏 kubelet 的健康檢查流量 |
| `Exposed only` | 關閉 | 只顯示對外暴露的連線 |
| `Auto refresh` | 開啟 | 每 60 秒更新一次，不會閃爍或重置視角。只作用於 `Live` |
| `Show deleted and completed pods` | 關閉 | 只在過去的時間範圍出現，見 [過去的時間範圍](#過去的時間範圍) |

有任何選項正在隱藏內容時，**View** 按鈕上顯示一個圓點。

## 圖例與節點

圖例只列出畫面上實際出現的類型。

| 圖示 | 說明 |
|---|---|
| **Pod 節點** | 叢集內的 Pod，一個 Pod 一個節點，見 [Pod 節點上的名稱](#pod-節點上的名稱) |
| **Node 節點** | Kubernetes Node（藍色），顯示節點名稱與 IP 位址 |
| **Link-local 節點** | `169.254.0.0/16` 等本地鏈路位址（灰色），與外部流量區分開。`169.254.169.254` 顯示為 `cloud metadata` |
| **External 節點** | 叢集外部的連線來源或目標（琥珀色）。經節點 SNAT 進入的外部流量標為「world via 節點名」 |
| **Internal network 節點** | 位於 [內部網路](#內部網路) 清單中的叢集外部位址（藍綠色），節點上顯示該網路的名稱 |
| **Exposed** | Pod 節點右上角的地球圖示：這個 Pod 至少有一條從叢集外部進入的路徑，見 [Exposure 卡片](#exposure-卡片) |
| **Quarantined** | 被隔離的 Pod 帶紅框與鎖頭圖示。隔離尚未生效時鎖頭為琥珀色，見 [隔離狀態](./quarantine.md#隔離狀態) |
| **Critical CVEs** | Pod 節點左上角的紅色 bug 圖示，見 [弱點標示](#弱點標示) |
| **Deleted**、**Completed** | 只在過去的時間範圍出現，見 [過去的時間範圍](#過去的時間範圍) |
| **Blocked** | 紅色虛線：被 Network Policy 拒絕的連線，見 [被拒絕的連線](#被拒絕的連線) |
| **×N 標籤** | 同一組來源與目標的連線彙整為一條線，數字是次數 |

### Pod 節點上的名稱

Pod 節點顯示 Namespace 與一個名稱：

| Pod | 節點上的名稱 |
|---|---|
| 屬於某個 workload | workload 的名稱，例如 `nginx`。三個副本是三個名稱都是 `nginx` 的節點 |
| 沒有任何 owner | Pod 自己的名稱 |
| 過去的時間範圍裡已經不存在的 Pod | Pod 自己的名稱 |

Pod 的完整名稱在 Pod Detail 面板的 **Pod** 欄位。

### 不會畫出來的流量

| 流量 | 說明 |
|---|---|
| **網路本身的雜訊** | 來源或目的是未指定位址、multicast、broadcast 或 IPv6 link-local 位址的流量，例如 neighbour discovery、router advertisement |
| **沒有人回應的連線** | 連到關閉的 Port、不存在的主機或任何沒有回應的目的時，圖上沒有線，連線詳情也不列出該 Port。在 Cilium 叢集上，Hubble 把這種請求回報為已轉送，K8s Sentinel 保留最多 15 秒，看到回應後才畫出來 |
| **兩端都在叢集外部的流量** | 只發生在使用 flow agent 的叢集：agent 觀察節點的網路介面，同一個網段上其他主機之間的流量與廣播也會經過 |
| **Pod 對外連線在節點上的第二次回報** | Pod 連往叢集外部時，節點把來源位址換成自己的位址，Hubble 以節點的位址再回報一次。這條連線只從 Pod 畫出一次，節點自己發起的連線仍然從節點畫出 |
| **Service 的 ClusterIP** | 不畫成節點。連線畫到實際的 Pod |

## Pod Detail 欄位

點擊 Pod 節點開啟。

| 欄位 | 說明 |
|---|---|
| **Type** | `Pod` |
| **Pod** | Pod 的完整名稱 |
| **Workload** | Pod 所屬 workload 的種類與名稱，例如 `Deployment nginx`，見 [Workload](#workload) |
| **Namespace** | Pod 所在的 Namespace |
| **IP** | Pod 的 IP 位址 |
| **Exposure** | 從叢集外部進入這個 Pod 的路徑，一條入口一張卡片。有多條時標題是 `Exposure · N ways in`。沒有任何入口的 Pod 沒有這個區塊，見 [Exposure 卡片](#exposure-卡片) |
| **Quarantine this pod** | 隔離這個 Pod，見 [Quarantine](./quarantine.md)。過去的時間範圍裡已經不存在的 Pod 沒有這個按鈕 |
| **弱點訊息** | Pod 自身的 Image 有 Critical 弱點時顯示數量，見 [弱點標示](#弱點標示) |
| **未宣告入口的訊息** | 沒有任何入口的 Pod 收到叢集外部的流量時顯示 `Receiving external traffic without any declared exposure path`。來源屬於內部網路時是 `Receiving traffic from an internal network without any declared exposure path` |

### Workload

**Workload** 由 Pod 的 owner 往上找出：

| Pod 的 owner | 顯示的 Workload |
|---|---|
| Deployment 的 ReplicaSet | `Deployment <名稱>` |
| Argo Rollout 的 ReplicaSet | `Rollout <名稱>` |
| CronJob 的 Job | `CronJob <名稱>` |
| 不屬於 CronJob 的 Job | `Job <名稱>` |
| 不屬於 Deployment 或 Rollout 的 ReplicaSet | `ReplicaSet <名稱>` |
| StatefulSet、DaemonSet | `StatefulSet <名稱>`、`DaemonSet <名稱>` |
| 自訂資源 | Pod 上記載的 owner 的種類與名稱 |
| 沒有 owner | 沒有 **Workload** 這一列 |
| Node（static pod） | 沒有 **Workload** 這一列 |

限制：

- 只往上追 ReplicaSet 與 Job 兩層。自訂資源本身還有上層 owner 時，顯示的是 Pod 上記載的那個自訂資源，不是最上層的物件
- workload 讀自 Pod 目前的狀態。過去的時間範圍裡已經不存在的 Pod 沒有 **Workload** 這一列
- owner 以全叢集的三次 list（Pod、ReplicaSet、Job）讀取，最多每 30 秒一次，而且只在拓撲圖開啟時讀取。這不需要額外的權限

## Exposure 卡片

每一張卡片是一條從叢集外部進入 Pod 的路徑，由上往下依序是：

1. **入口**：卡片上方的種類標籤、位址，以及協定與 Port
2. **路由物件**：有的話才列出，例如 Ingress、Gateway 與 HTTPRoute
3. **Service**：Namespace、名稱與 Port，例如 `shop/web-frontend:80`
4. **workload**：種類與名稱，與 Pod Detail 的 **Workload** 相同

不存在的那一層不列出。每一層以 `↓` 相連。入口讀自叢集的設定，不是讀自流量。

範例：一個經由 Gateway API 對外的 Pod。

```
GATEWAY
www.example.com
HTTPS · 443
↓
Gateway
infra/public-gw
↓
HTTPRoute
shop/web-route
↓
Service
shop/web-frontend:80
↓
Deployment
web
```

### 偵測的入口種類

共十一種。未安裝的 CRD 會自動略過。

| 種類標籤 | 來源 | 入口之後的各層 |
|---|---|---|
| `NODEPORT` | 類型為 NodePort 的 Service | Service、workload |
| `LOADBALANCER` | 類型為 LoadBalancer 的 Service | Service、workload |
| `EXTERNALIP` | Service 的 `spec.externalIPs` | Service、workload |
| `INGRESS` | Kubernetes Ingress 的 rules 與 default backend | Ingress、Service、workload |
| `GATEWAY` | Gateway API 的 HTTPRoute、GRPCRoute、TCPRoute、TLSRoute、UDPRoute，包含跨 Namespace 的 `backendRefs` | Gateway、Route、Service、workload |
| `ISTIO` | Istio VirtualService 與它所掛載的 Gateway | Gateway、VirtualService、Service、workload |
| `TRAEFIK` | Traefik IngressRoute、IngressRouteTCP、IngressRouteUDP | IngressRoute、Service、workload |
| `CONTOUR` | Contour HTTPProxy | HTTPProxy、Service、workload |
| `ROUTE` | OpenShift Route，見 [OpenShift Route](#openshift-route) | Route、Service、workload |
| `HOSTPORT` | 容器的 `hostPort` | Container、workload |
| `HOSTNETWORK` | Pod 的 `hostNetwork: true` | workload |

各種情況的顯示方式：

| 情況 | 顯示方式 |
|---|---|
| Pod 沒有 owner | 卡片的最後一層是 Service。`HOSTPORT` 停在 Container，`HOSTNETWORK` 只有入口 |
| 一個 Service 選取兩個 workload 的 Pod | 每個 Pod 的卡片顯示該 Pod 自己的 workload |
| 一個 Pod 有多條入口 | 每條入口一張卡片 |
| ClusterIP 類型的 Service | 不是入口，沒有卡片 |

### 沒有偵測的入口

下列入口不會產生卡片：

- 類型為 LoadBalancer 的 Service 同時開啟的 node port
- 透過 ingress controller 的 ConfigMap 發布的 TCP 與 UDP 服務
- Traefik 與 Contour 以外的 controller 專屬路由物件，例如 NGINX `VirtualServer`、Emissary `Mapping`、Gloo `VirtualService`、APISIX `ApisixRoute` 與 `CiliumEnvoyConfig`

下列內容顯示不完整：

- Ingress 的 backend 以名稱指定 Port 時，卡片不顯示 Port 號碼
- 被委派的 Contour `HTTPProxy`，host 顯示為 `*`

ingress controller 或 gateway 的 Pod 與它背後的 workload 之間沒有對應：

- 在 Ingress、Gateway 或 Route 背後的 Pod，卡片列出的是該物件，不是提供服務的 controller Pod
- controller 的 Pod 顯示它自己如何對外發布，不顯示它把流量送到哪些 workload
- 兩者之間唯一的關聯是圖上畫在它們之間的連線

### OpenShift Route

在 OpenShift 上，透過 `Route` 對外提供服務的 Pod 帶有 `ROUTE` 卡片：router 提供服務的 host 與 path、TLS 的終止方式（edge、passthrough 或 reencrypt）、Route、Service 與 workload。

- Route 指向的每一個 Service 都會被追蹤，包含 `alternateBackends`。weight 為 0 的 backend 不列入
- 沒有任何 router 接受（admitted）的 Route 不顯示，例如 host 被其他 Route 佔用而實際上沒有被提供服務的 Route
- OpenShift 由 Ingress 產生的 Route 只以該 Ingress 顯示一次

這需要 `deploy/sentinel.yaml` 的 ClusterRole 授予 `route.openshift.io` 的 `routes`（`get`、`list`）。不是 OpenShift 的叢集不受影響。

## host network 上的 Pod

使用 host network 的 Pod 與 kubelet、API Server 以及同一節點上其他 host network 的 Pod 共用節點的 IP，而流量只帶有這個位址。K8s Sentinel 以兩種方式分辨這類 Pod 與節點本身的流量，兩種方式都無法判定的流量歸為節點：

| 方向 | 判定方式 |
|---|---|
| **進入節點的流量** | 目的 Port 恰好由一個 host network 的 Pod 宣告時，畫到該 Pod。沒有 Pod 宣告，或有多個 Pod 宣告的 Port，歸為節點 |
| **Pod 送出的流量** | Tetragon 看到該 Pod 的行程開啟連線時，從該 Pod 畫出 |

以 host network 執行的 ingress router（例如 bare metal 上 OpenShift 的 router）因此出現在圖上：外部流量落在它身上，它再連到各 Route 背後的 Pod。

為了判定送出的流量，K8s Sentinel 自己維護一條 Tracing Policy **`sentinel-host-connections`**，回報 Pod 從 host network 開啟的 TCP 連線：

- 它不出現在 Tracing Policy 列表，它的事件也不是 Security Events
- 被刪除後會在一分鐘內重新建立
- `uninstall.sh` 會移除它

限制：K8s Sentinel 啟動前就已開啟的連線，在重新開啟之前歸為節點。UDP 不會被追蹤。已在 OpenShift 4.22（OVN-Kubernetes）上測試，尚未在 Cilium 叢集上執行過。在 Cilium 叢集上，流量可能比指出來源的事件更早到達，這時會被畫成節點的流量。

## 內部網路

位於「**Settings → Internal Networks**」清單中的叢集外部位址以藍綠色顯示，並標上網路的名稱。清單的規則見 [Internal Networks 參考](./internal-networks-reference.md)。

- 這種節點的面板有 **Internal Network** 欄位
- 圖例多出 **Internal network** 與 **to Internal network**
- **Traffic** 選單多出區分網際網路與內部網路的四個選項

K8s Sentinel 知道的是連線抵達叢集時的來源位址：

| 情況 | 結果 |
|---|---|
| 連線經過會改寫來源位址的 NodePort 或 load balancer | 畫成 **world via 節點名**，無法歸到任何網路 |
| 連線經過 ingress controller 或 OpenShift router | 用戶端的位址出現在連到 router 的那一段，不在 router 連到 Pod 的那一段 |

## Connection Detail 欄位

點擊任一條線開啟。

| 欄位 | 說明 |
|---|---|
| **From / To** | 連線兩端的名稱與 IP 位址。Pod 顯示完整的 Pod 名稱 |
| **Count** | 次數。在 Cilium 叢集上單位是 **flows**：Hubble 回報它追蹤到的每一個封包，一個 HTTP 請求是好幾個 flow。使用 flow agent 的叢集單位是 **connections**，每一條連線只計算一次：不同節點上的 Pod 之間的連線由兩個節點的 agent 各回報一次，只計算開啟連線的 Pod 所在節點的那一筆 |
| **Counted since** | 只在即時的拓撲圖出現：次數從什麼時候開始計算。次數從這組來源與目標第一次出現時起算，不是從 15 分鐘視窗的開頭 |
| **Last seen** | 只在過去的時間範圍出現：最後一次出現的時間 |
| **Ports** | 使用的目的 Port 與協定，以及各自的次數。同一個號碼的不同協定分開列出，例如 `53/UDP` 與 `53/TCP`。v0.94.12 之前記錄的歷史只有 Port 號碼 |
| **Blocked ports**、**Allowed ports** | 只在被拒絕的連線出現，見 [被拒絕的連線](#被拒絕的連線) |
| **Blocked by policy** | 只在被拒絕的連線出現：拒絕這條連線的 Policy。default-deny 造成的丟棄沒有規則可以歸因時，面板如實顯示，不列出 Policy 名稱 |
| **Protocol** | L7 資訊，例如 DNS 查詢的名稱，見 [DNS 查詢顯示的內容](#dns-查詢顯示的內容) |

### 被拒絕的連線

同一組來源與目標只畫一條線，只要有任何 Port 被拒絕就畫成紅色。**Blocked ports** 列出被拒絕的 Port，**Allowed ports** 列出同一組來源與目標有通過的 Port。被拒絕過的 Port 不會同時列在 **Allowed ports**。

在即時的拓撲圖上，被拒絕的連線何時消失取決於之後發生的事：

| 情況 | 結果 |
|---|---|
| 目的端在同一個 Port 回應了 TCP handshake（例如 Pod 解除隔離或 Policy 修改之後） | 紅色的線立即消失 |
| 沒有這樣的回應 | 最後一次丟棄後維持紅色 2 分鐘 |
| 被拒絕的 L7 請求、UDP | 維持紅色 2 分鐘 |
| 擋下連線的 Policy 被刪除，而且沒有其他 Policy 接手管理該 Pod | 紅色的線在半分鐘內消失 |
| 沒有 Policy 可以歸因的拒絕（例如 default-deny） | 不會因為 Policy 被刪除而提前消失。依前述規則消失 |

過去的時間範圍不適用這些規則：只要在該時間範圍內被拒絕過，就畫成被拒絕。

### DNS 查詢顯示的內容

DNS 查詢能顯示多少，取決於流量的來源：

| 流量來源 | 顯示的內容 |
|---|---|
| **flow agent**（沒有 Cilium 的叢集） | 直接從封包讀取 DNS，每一筆查詢都帶有 **Protocol DNS**。agent 只帶回名稱的前 30 個字元左右，放不下的 label 會被捨去，因此較長的名稱在某個「.」處被截斷。查詢有解析成功，而且名稱開頭是叢集內存在的 Service 時，K8s Sentinel 補回結尾，例如 `web.shop.svc.cluster` 顯示為 `web.shop.svc.cluster.local`。其他較長的名稱維持收到時的樣子。其他限制見 [沒有 Cilium 的叢集](../installation/without-cilium.md) |
| **Cilium（Hubble）** | 只有經過 Cilium DNS proxy 的查詢才知道名稱，而 proxy 只處理被帶有 DNS 規則的 Policy 選到的 Pod。其他 Pod 的查詢只是一條連到 Port 53 的連線 |

內建的 **DNS Visibility** 範本讓 Cilium 叢集上每一個 Pod 的查詢都經過 DNS proxy，套用步驟見 [顯示 DNS 查詢的名稱](./network-topology.md#顯示-dns-查詢的名稱)：

- 它是一條 `CiliumClusterwideNetworkPolicy`，選取所有 Pod，並設定 `enableDefaultDeny.egress: false`，因此不會阻擋任何原本允許的連線
- 需要 Cilium 1.16 以上
- 所有 DNS 查詢都經過 Cilium 的 DNS proxy，會增加少許延遲
- 範本只在有 Cilium 的叢集列出

## 過去的時間範圍

K8s Sentinel 以小時為單位保存每一條連線，允許與被拒絕的都保存。時間範圍選單的選項是 `Last hour`、`Last 6 hours`、`Last 24 hours`、`Last 3 days`、`Last 7 days`，只列出保留天數涵蓋的範圍，例如保留 2 天時沒有 `Last 3 days` 與 `Last 7 days`。

過去的拓撲圖與即時的拓撲圖有下列差異：

| 項目 | 過去的時間範圍 |
|---|---|
| **已經不存在的 Pod** | 仍然畫出來，以虛線外框與淡色文字顯示，保留當時的 IP 位址，節點上是 Pod 自己的名稱。圖例多出 **Deleted**。面板沒有 **Workload** 與 Quarantine 按鈕 |
| **已經執行結束但還沒被刪除的 Pod** | 例如 Job 的 Pod，以實線外框與淡色文字顯示。圖例多出 **Completed** |
| **畫出哪些已刪除與已結束的 Pod** | 預設只畫出有連線被拒絕的（來源或目的皆算）。在 **View** 選單勾選 `Show deleted and completed pods` 時畫出全部 |
| **被拒絕的連線** | 在這段時間內曾經被拒絕過的來源與目標，畫成被拒絕的連線，並顯示當時判定的 Policy |
| **更新** | 不會自動更新，只在按「**Refresh**」時重新讀取 |
| **Connection Detail** | 多出 **Last seen** |
| **沒有任何連線** | 顯示 `No connections were recorded in this period.` |

| 項目 | 說明 |
|---|---|
| **時間範圍與次數** | 最後一次出現在時間範圍開始之前的連線不會畫出來。次數以整點為單位保存，因此畫出來的連線，次數包含時間範圍起點所在的那個小時裡較早發生的部分 |
| **保留天數** | 在「**Settings → Event Retention**」的 **Network Topology** 區塊設定，預設與上限都是 7 天，最少 1 天，見 [Event Retention 參考](./event-retention-reference.md#network-topology) |
| **儲存位置** | K8s Sentinel 資料目錄下的 `topology-history/`，每小時一個壓縮檔。使用預設的 `emptyDir` 時，Pod 被取代（包含升級）就會遺失，要保留數天的歷史需要 [PersistentVolume](../installation/persistent-storage.md) |
| **大小** | 小型叢集每小時約數十 KB，隨互相連線的 Pod 數量以及 Pod 的建立與刪除而增加。每個小時最多記錄 50,000 組來源與目標，超過的新組合不再記錄 |
| **測試範圍** | 上游測試時只讀取過 `Last hour`。在大型叢集上讀取一週歷史所需的時間尚未量測 |

## 弱點標示

已安裝 Trivy Operator 時，Pod 自身的 Image 有 Critical 弱點，節點左上角就出現紅色 bug 圖示，圖例多出 **Critical CVEs**。Pod Detail 面板顯示 Critical 弱點的數量，並在該 Pod 同時可從叢集外部觸及時註明。

標示依據的是每個 Pod 自己正在執行的 Image：仍在執行舊的、未掃描 Image 的 Pod，不會因為新版 Image 的掃描結果而被標示。

## 圖形操作

| 操作 | 說明 |
|---|---|
| **拖曳節點** | 移動節點的位置 |
| **滾輪** | 放大或縮小整張圖 |
| **Zoom In / Out** | 左下角的 +/- 按鈕 |
| **Fit View** | 把整張圖縮放到完整顯示在視窗內 |
| **Toggle Interactivity** | 鎖定或解鎖圖形互動 |
| **Mini Map** | 右下角的縮略圖，顯示目前檢視的位置 |
| **游標停在節點上** | 只有該節點的連線顯示次數標籤，其他連線變淡 |
