---
id: internal-networks-reference
title: Internal Networks 參考
---

# Internal Networks 參考

「**Settings → Internal Networks**」頁面的清單、欄位規則與訊息。操作步驟見 [設定內部網路](./internal-networks.md)。

查看這個頁面需要 System 的 View 權限，修改需要 System 的 Manage 權限。

## 清單的用途

清單列出叢集外部、但屬於組織自己的位址範圍。[Network Topology](./network-topology-reference.md#內部網路) 用這份清單把外部位址分成兩種：

| 位址 | 顯示方式 |
|---|---|
| 屬於清單中某個範圍 | 藍綠色，並標上該網路的名稱 |
| 其他外部位址 | External（琥珀色），視為網際網路 |

圖上有位址屬於某個內部網路時，Network Topology 的 **Traffic** 選單會把網際網路與內部網路分開列出。

清單預設是空的，頁面顯示 `No internal networks.`。K8s Sentinel 不會把任何私有位址範圍當成內部網路。

清單在畫圖時讀取，不是在記錄連線時讀取。修改清單後，過去的時間範圍也依新的清單判讀。

## 欄位

每一列是一個網路。「**+ Add Network**」新增一列，垃圾桶圖示移除該列，「**Save**」儲存整份清單。

| 欄位 | 規則 |
|---|---|
| **Name** | 1 到 63 個字元 |
| **Address range (CIDR)** | 位址範圍，例如 `172.20.0.0/16`。只填一個位址時視為只有一個位址的範圍 |

## 訊息

| 訊息 | 意義 |
|---|---|
| `Internal networks updated.` | 清單已儲存 |

下列情況會被拒絕，整份清單都不會儲存：

| 情況 | 訊息 |
|---|---|
| 超過 200 個網路 | `invalid networks: at most 200` |
| 沒有填名稱，或名稱超過 63 個字元 | `invalid networks: a name of 1 to 63 characters is required for "<CIDR>"` |
| 位址範圍無法解析 | `invalid networks: "<輸入的值>" is not an address range` |
| 範圍涵蓋所有位址（例如 `0.0.0.0/0`） | `invalid networks: <CIDR> is every address there is` |
| 同一個範圍出現兩次 | `invalid networks: <CIDR> is listed twice` |

## 儲存位置

清單存放在資料目錄的 `internal-networks.json`，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。
