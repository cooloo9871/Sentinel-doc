---
id: network-topology
title: 查看網路拓撲（Network Topology）
sidebar_position: 10
---

# 查看網路拓撲（Network Topology）

本頁說明如何在「**Network Topology**」頁面查看叢集內的網路連線：找出 Pod、查看 Pod 從叢集外部進入的路徑、查看連線與拒絕它的 Policy、依方向篩選，以及查看過去的連線。圖例、欄位與各項規則見 [Network Topology 參考](./network-topology-reference.md)，畫面的設計方式見 [關於 Network Topology](./network-topology-concepts.md)。

## 查看目前的連線

進入「**Network Topology**」。最近 15 分鐘內觀察到的連線以節點圖呈現，每 60 秒自動更新。

![Network Topology 總覽，Pod 節點顯示 workload 名稱](/img/features/network-topology/overview.png)

每一個 Pod 是一個節點，節點上是 Namespace 與 Pod 所屬 workload 的名稱。同一個 workload 的兩個副本是兩個名稱相同的節點。

## 找出 Pod

在工具列的搜尋框輸入下列任一種名稱的關鍵字：

- Pod 的名稱
- Pod 所屬 workload 的名稱
- 選取該 Pod 的 Service 的名稱

圖上只留下符合的 Pod 與它們的連線，搜尋框右側顯示符合的數量。

![以 Service 名稱 web-frontend 搜尋，找到 workload web 的兩個 Pod](/img/features/network-topology/search.png)

## 查看 Pod 從叢集外部進入的路徑

1. 點擊 Pod 節點。右側開啟 **Pod Detail** 面板。
2. 在 **Pod** 讀取 Pod 的完整名稱，在 **Workload** 讀取它所屬 workload 的種類與名稱。
3. 在 **Exposure** 由上往下讀取每一張卡片：入口、路由物件、Service、workload。

![api Pod 的 Pod Detail：Workload 是 Deployment api，Exposure 卡片依序是 Ingress、Service 與 Deployment](/img/features/network-topology/pod-detail.png)

一張卡片是一條入口。Pod 有多條入口時，標題顯示 `Exposure · N ways in`，每條入口各有一張卡片。各種入口的卡片內容見 [Exposure 卡片](./network-topology-reference.md#exposure-卡片)。

## 查看一條連線

點擊兩個節點之間的線。右側開啟 **Connection Detail** 面板，顯示兩端的名稱與 IP 位址、次數，以及各個 Port 的次數。

![Connection Detail 面板](/img/features/network-topology/connection-detail.png)

欄位說明見 [Connection Detail 欄位](./network-topology-reference.md#connection-detail-欄位)。

## 查看連線被哪一條 Policy 拒絕

1. 點擊紅色虛線。
2. 在 **Blocked ports** 讀取被拒絕的 Port，在 **Allowed ports** 讀取同一組來源與目標有通過的 Port。
3. 在 **Blocked by policy** 讀取拒絕這條連線的 Policy 名稱。

![被拒絕的連線：Blocked ports、Allowed ports 與擋下它的 Policy](/img/features/network-topology/blocked-allowed.png)

紅色虛線何時消失見 [被拒絕的連線](./network-topology-reference.md#被拒絕的連線)。

## 依流量方向篩選

開啟工具列的 **Traffic** 選單，選擇要留下的方向。

![Traffic 選單](/img/features/network-topology/traffic.png)

各個選項留下的連線見 [Traffic 選單](./network-topology-reference.md#traffic-選單)。

在「**Settings → Internal Networks**」登記組織自己的網路之後，屬於這些範圍的外部位址以藍綠色顯示並標上網路的名稱，**Traffic** 選單把網際網路與內部網路分開列出。點擊這種節點，面板顯示 **Internal Network** 欄位。設定步驟見 [設定內部網路](./internal-networks.md)。

![屬於 Office 網路的外部位址](/img/features/network-topology/internal-network.png)

## 查看過去的連線

1. 開啟工具列的第一個選單，選擇 `Last hour`、`Last 6 hours`、`Last 24 hours`、`Last 3 days` 或 `Last 7 days`。

   ![時間範圍選單](/img/features/network-topology/range.png)

2. 點擊紅色虛線，在 **Last seen** 讀取這條連線最後一次出現的時間。

   ![Last hour 的拓撲圖：已刪除與已結束的 Pod、被拒絕的連線與 Last seen](/img/features/network-topology/history.png)

3. 若要畫出所有已刪除與已結束的 Pod，開啟 **View** 選單並勾選 `Show deleted and completed pods`。

   ![View 選單在過去的時間範圍多出 Show deleted and completed pods](/img/features/network-topology/show-deleted.png)

過去的拓撲圖只在按「**Refresh**」時重新讀取。它與即時拓撲圖的差異見 [過去的時間範圍](./network-topology-reference.md#過去的時間範圍)。

## 顯示 DNS 查詢的名稱

在 Cilium 叢集上，套用內建的 **DNS Visibility** 範本之後，每一個 Pod 的 DNS 查詢都會顯示名稱：

1. 進入「**Policies → Templates**」的 **Network Policy** 分頁。
2. 在 **DNS Visibility** 卡片點擊「**Use Template**」。
3. 在開啟的 YAML 編輯器按「**Apply**」。
4. 回到「**Network Topology**」，點擊連到 DNS Pod 的線。面板顯示 **Protocol DNS** 與查詢的名稱。

![套用 DNS Visibility 後的 DNS 查詢](/img/features/network-topology/dns-lookup.png)

這條 Policy 需要 Cilium 1.16 以上。它的內容與各種流量來源顯示的 DNS 資訊見 [DNS 查詢顯示的內容](./network-topology-reference.md#dns-查詢顯示的內容)。

## 查看有 Critical 弱點的 Pod

已安裝 Trivy Operator 時，自身 Image 有 Critical 弱點的 Pod 在節點左上角帶紅色 bug 圖示。點擊該 Pod，面板顯示 Critical 弱點的數量。

![帶弱點標示的 Pod 與詳情面板](/img/features/network-topology/vulnerability-marker.png)

完整的弱點清單在 [工作負載弱點](./vulnerabilities.md)。

## 隔離 Pod

點擊 Pod 節點，在 **Pod Detail** 面板按「**Quarantine this pod**」。操作方式與隔離後的狀態見 [Quarantine](./quarantine.md)。
