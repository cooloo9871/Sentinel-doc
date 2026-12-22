---
id: internal-networks
title: 內部網路（Internal Networks）
sidebar_position: 20
---

# 內部網路（Internal Networks）

## 功能說明

「**Settings → Internal Networks**」列出叢集外部、但屬於組織自己的位址範圍，例如辦公室、資料中心或 VPN。[Network Topology](./network-topology.md#內部網路) 用這份清單把外部位址分成兩種：

- 屬於清單中某個範圍的位址，以藍綠色顯示並標上該網路的名稱
- 其他外部位址維持 External（琥珀色），視為網際網路

有了這份清單，Network Topology 的 **Traffic** 選單才會把「網際網路」與「內部網路」分開列出。

清單預設是空的，K8s Sentinel 不會假設任何私有位址範圍屬於內部網路：Pod 與 Service 的位址範圍通常也是私有位址，而且每個組織認定的內部網路都不同。

![Internal Networks 頁面](/img/v0.94/features/internal-networks/list.png)

---

## 設定內部網路

需要 **System** 的 Manage 權限。只有 View 權限的角色可以查看清單，但不能修改。

1. 進入「**Settings → Internal Networks**」
2. 點擊「**+ Add Network**」新增一列
3. 填入 **Name** 與 **Address range (CIDR)**
4. 需要更多網路時，重複步驟 2 與 3。點擊該列的垃圾桶圖示可以移除一列
5. 點擊「**Save**」

儲存成功時顯示 `Internal networks updated.`。新增、修改或移除的列在按下 **Save** 之前都不會生效。

| 欄位 | 規則 |
|---|---|
| **Name** | 1 到 63 個字元 |
| **Address range (CIDR)** | 位址範圍，例如 `172.20.0.0/16`。只填一個位址時視為只有一個位址的範圍 |

下列情況會被拒絕，整份清單都不會儲存：

| 情況 | 訊息 |
|---|---|
| 超過 200 個網路 | `invalid networks: at most 200` |
| 沒有填名稱，或名稱超過 63 個字元 | `invalid networks: a name of 1 to 63 characters is required for "<CIDR>"` |
| 位址範圍無法解析 | `invalid networks: "<輸入的值>" is not an address range` |
| 範圍涵蓋所有位址（例如 `0.0.0.0/0`） | `invalid networks: <CIDR> is every address there is` |
| 同一個範圍出現兩次 | `invalid networks: <CIDR> is listed twice` |

---

## 確認結果

1. 進入「**Network Topology**」
2. 找到一個位於你所設定範圍內的外部位址：節點應該是藍綠色，並顯示網路的名稱
3. 開啟 **Traffic** 選單：應該多出 `Inbound from internal networks` 等四個選項

清單是在畫圖時讀取，不是在記錄連線時讀取。因此修改清單後，過去的時間範圍也會依新的清單重新判讀，不需要等待新的流量。

---

## 儲存位置

清單存放在資料目錄的 `internal-networks.json`。與其他設定一樣，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。
