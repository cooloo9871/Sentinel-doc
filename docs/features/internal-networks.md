---
id: internal-networks
title: 設定內部網路（Internal Networks）
sidebar_position: 20
---

# 設定內部網路（Internal Networks）

本頁說明如何在「**Settings → Internal Networks**」登記叢集外部、但屬於組織自己的位址範圍，例如辦公室、資料中心或 VPN，讓 [Network Topology](./network-topology-reference.md#內部網路) 把這些位址與網際網路分開顯示。欄位規則、被拒絕的情況與清單的用途見 [Internal Networks 參考](./internal-networks-reference.md)。

修改清單需要 System 的 Manage 權限。

![Internal Networks 頁面，每一列是一個名稱與一個位址範圍，Save 在右下方](/img/features/internal-networks/list.png)

## 設定內部網路

1. 進入「**Settings → Internal Networks**」。
2. 點擊「**+ Add Network**」新增一列。
3. 填入 **Name** 與 **Address range (CIDR)**，例如 `Office` 與 `172.20.0.0/16`。
4. 需要更多網路時，重複步驟 2 與 3。
5. 按右下方的「**Save**」。

儲存成功時顯示 `Internal networks updated.`。新增、修改或移除的列在按下「**Save**」之前都不會生效。

## 移除內部網路

1. 點擊該列右側的垃圾桶圖示。
2. 按「**Save**」。

## 確認結果

1. 進入「**Network Topology**」。
2. 找到一個位於所設定範圍內的外部位址。節點是藍綠色，並顯示網路的名稱。
3. 開啟 **Traffic** 選單。選單多出 `Inbound from internal networks` 等四個選項。

修改清單後，過去的時間範圍也會依新的清單顯示，不需要等待新的流量。
