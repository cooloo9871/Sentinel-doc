---
id: network-topology-concepts
title: 關於 Network Topology
---

# 關於 Network Topology

本頁說明 Network Topology 的畫面為什麼是現在的樣子：連線從哪裡來、Pod 為什麼以 workload 的名稱顯示、每一條入口為什麼都是同一種路徑，以及入口與連線是兩種不同來源的資訊。

操作步驟見 [查看網路拓撲](./network-topology.md)，圖例、欄位與規則見 [Network Topology 參考](./network-topology-reference.md)。

## 圖上的連線來自觀察到的流量

Network Topology 畫的是實際發生的連線，不是設定上允許的連線。

Cilium 作為叢集的 CNI，在資料平面觀測所有 Pod 的網路流量，包含 L7 層的協定資訊。各節點的 flow 由 Hubble Relay 彙整在單一 gRPC 端點，K8s Sentinel 透過 Relay 的 `GetFlows` 串流持續讀取全叢集的流量，依 Pod、Node 與外部端點彙整成圖。沒有 Cilium 的叢集由 K8s Sentinel 自己的 flow agent 提供流量。

因此一條線代表「這兩端在這段時間內確實連線過」。沒有流量的 Pod 不在圖上，停止的連線在 15 分鐘後從即時的拓撲圖消失。被 Network Policy 拒絕的連線同樣來自流量：它是一個被丟棄的封包，而不是對 Policy 的推算。

## 即時的圖與過去的圖

即時的拓撲圖只保留 15 分鐘，呈現叢集現在的狀態。沒有人注意到的拒絕連線會隨著這個視窗消失。

為了能回頭找出這些連線，K8s Sentinel 另外以小時為單位保存每一條連線。過去的時間範圍回答的是另一個問題：這段時間內發生過什麼。所以它畫出已經不存在的 Pod，而且只要一組來源與目標在這段時間內被拒絕過，就畫成被拒絕。

## 一個 Pod 一個節點，名稱是 workload

Pod 的名稱帶有 ReplicaSet 與 Pod 的雜湊，例如 `nginx-7f8fbb96d-sskjp`，在節點上會被截斷，也無法一眼看出這個 Pod 是哪個 workload 的一部分。要處理一個 Pod 的連線或入口時，修改的對象是 workload，不是 Pod。

因此節點上顯示的是 workload 的名稱，Pod 的完整名稱放在 Pod Detail。節點仍然是一個 Pod 一個：流量、被拒絕的連線、隔離與弱點標示都是以 Pod 為單位，同一個 workload 的副本可以有不同的連線與狀態。三個副本是三個名稱相同的節點。

搜尋框也是同樣的考量。Pod 名稱含有 workload 名稱只是慣例，而 Service 的名稱與 Pod 的名稱沒有關係。搜尋框比對 Pod、workload 與 Service 三種名稱，以其中任何一種都能找到 Pod。

## 每一條入口都是同一種路徑

從叢集外部進入 Pod 的方式有很多種：NodePort、LoadBalancer、Ingress、Gateway API、Istio、OpenShift Route、hostPort 等等。K8s Sentinel 把每一種都顯示成同一條路徑：

**入口 → 路由物件 → Service → workload**

規則只有兩條：

- 不存在的那一層不列出。NodePort 沒有路由物件，hostPort 與 hostNetwork 沒有 Service
- 路徑的終點一律是 workload

路徑上的每一層都是叢集裡的一個物件，也就是關閉這條入口時要修改的對象。Service 與 workload 分開列出，是因為兩者的名稱常常不同：名稱是 `web-frontend` 的 Service 可以選取名稱是 `nginx` 的 Deployment 的 Pod。只列出 Service 時，畫面上沒有任何地方指出 workload。

一個 Service 選取兩個 workload 的 Pod 時，每個 Pod 的卡片以它自己的 workload 結尾，因為路徑描述的是「如何到達這個 Pod」。

## 入口來自設定，連線來自流量

Exposure 卡片與圖上的線是兩種不同來源的資訊：

| | 來源 | 回答的問題 |
|---|---|---|
| **Exposure 卡片** | 叢集的設定：Service、Ingress、Route 等物件 | 這個 Pod 可以從哪裡被連到 |
| **圖上的線** | 觀察到的流量 | 這個 Pod 實際上與誰連線過 |

兩者互相對照才有意義。有入口而沒有外部流量的 Pod，是一條開著但目前沒有人使用的路徑。沒有任何入口卻收到外部流量的 Pod 會被標示出來，因為設定無法解釋這條連線。

這個區別也說明了 ingress controller 的顯示方式。在 Ingress 背後的 Pod，卡片列出的是 Ingress 這個物件，流量則是從 controller 的 Pod 連過來的，用戶端的位址只出現在連到 controller 的那一段。controller 的 Pod 顯示它自己如何對外發布。K8s Sentinel 不會把 Ingress 物件與提供服務的 controller Pod 對應起來，兩者之間的關聯是圖上的連線。

## 相關頁面

- [Network Topology 參考](./network-topology-reference.md)：偵測的入口種類與沒有偵測的入口
- [Network Policy](./network-policy.md)：依圖上觀察到的連線撰寫規則
- [Quarantine](./quarantine.md)：隔離圖上的 Pod
