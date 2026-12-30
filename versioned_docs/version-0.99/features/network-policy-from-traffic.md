---
id: network-policy-from-traffic
title: 從流量建立 Network Policy
---

# 從流量建立 Network Policy

本頁說明如何以「**+ From Traffic**」，依一個工作負載實際發生過的連線建立 Network Policy。K8s Sentinel 從 [Network Topology](./network-topology.md) 的連線歷史讀取一個 Deployment、StatefulSet 或 DaemonSet 的連線，提出規則，並在套用之前預覽這些規則對每一條連線的影響。

這項功能只會新增一個名為 `<工作負載>-from-traffic` 的 Policy，不會修改或刪除任何既有的 Policy。在最後一個步驟按下「**Apply**」之前，叢集不會有任何變更。

每一個標示、預覽結果的判斷方式與上限見 [從流量建立 Network Policy 參考](./network-policy-from-traffic-reference.md)。

## 開始之前

- 叢集使用 **Cilium 與 Hubble**。流量來自 flow agent 的叢集（[沒有 Cilium 的叢集](../installation/without-cilium.md)）不提供這項功能，按鈕顯示為無法按的「**+ From Traffic (Cilium not installed)**」
- 帳號具備 Network 的 Manage 權限。被限制在部分 Namespace 的帳號只能為這些 Namespace 中的工作負載提出規則
- 工作負載需要的連線都在選擇的期間內發生過。期間內沒有發生的連線不會出現在提出的規則中，Policy 套用後會被阻擋。每週執行一次的工作要選擇 `Last 7 days`

## 步驟一：選擇工作負載與期間

1. 進入「**Policies → Network Policy**」，按「**+ From Traffic**」。
2. 在 **Namespace** 選擇工作負載所在的 Namespace，在 **Workload** 選擇工作負載。
3. 在 **Period** 選擇 `Last 24 hours`、`Last 3 days` 或 `Last 7 days`。

![From Traffic 的 Workload 步驟，選擇 shop 的 Deployment api 與 Last 3 days，Traffic Seen 顯示 72 / 72 小時已記錄](/img/features/network-policy/from-traffic-workload.png)

頁面顯示這個期間的紀錄：

| 區塊 | 內容 |
|---|---|
| **Traffic Seen** | **Hours recorded**（期間內有紀錄的小時數）、**Connections**、**Peers** 與 **Pods seen**，以及每個小時是 `Traffic`、`No traffic` 或 `Not recorded` |
| **Also Selected** | 這個工作負載的選擇器同時選到的其他工作負載。Policy 會一併管理它們的 Pod，它們的流量也會一併讀取 |
| **Policies on This Workload** | 已經套用在這個工作負載上的 Policy，包含 Cilium 與 Native |

**Hours recorded** 少於期間的小時數時，沒有紀錄的小時中發生的連線不在提出的規則中。

4. 按「**Propose Rules**」。

## 步驟二：檢查規則

**Proposed Rules** 依方向列出規則，每一個對象與 Port 一列，並顯示次數、出現的日期、第一次與最後一次出現的時間。已勾選的列會寫入 Policy。

![Proposed Rules 步驟，Ingress 四列中勾選一列，Egress 三列全部勾選，未勾選的列帶有 First seen 與 Owner unknown 標示](/img/features/network-policy/from-traffic-rules.png)

1. 在右上方選擇 Policy 的種類：**Cilium** 或 **Native**。有已勾選的列帶有 **Cilium only** 標示時，無法選擇 Native。
2. 檢查沒有勾選的列。K8s Sentinel 不勾選下列情況，標示說明原因：

   | 標示 | 沒有勾選的原因 |
   |---|---|
   | **Denied**（紅色） | 最後一次出現時被 Policy 拒絕 |
   | **First seen `<時間>`** | 歷史超過兩天，而這條連線在最近 24 小時才第一次出現 |
   | **Any peer**、**Any port** | 規則比實際出現的連線更寬 |
   | **Owner unknown**、**Gone**、**Unknown identity** | 無法寫成規則的對象 |

3. 勾選工作負載需要的列，取消勾選不需要的列。

   :::caution[沒有勾選的列在 Policy 套用後被阻擋]
   - **First seen**：最近 24 小時才第一次出現的對象不會被勾選。這是工作負載需要的流量時，在按「**Preview**」之前勾選這一列，否則 Policy 套用後會阻擋它。
   - **Owner unknown**：直接建立、不屬於 Deployment 等工作負載的 Pod 無法勾選，預覽對它顯示 **Not Known**。Policy 套用後，它的流量會被阻擋。工作負載需要這個 Pod 的流量時，在 [步驟四](#步驟四套用-policy) 按「**Apply**」之前，在表單中為它加入規則。
   :::

4. 按「**Preview**」。

很少出現的連線（標示為 **`n` of `m` hours**）預設是勾選的。

## 步驟三：閱讀預覽

**Preview** 以所有已勾選的規則判斷期間內出現過的每一條連線，分成四種結果：

![Preview 步驟，上方顯示各種結果的連線數，下方依 Would Be Blocked、Not Known 與 Stays Allowed 列出連線](/img/features/network-policy/from-traffic-preview.png)

| 結果 | 意義 | 要做的事 |
|---|---|---|
| **Stays Allowed** | 已勾選的規則允許這條連線，而且 K8s Sentinel 可以確認目前的 Policy 與 Label 在兩端都讓它通過 | 不需要處理 |
| **Would Be Blocked** | 連線的方向由新的 Policy 管理，而沒有任何已勾選的規則涵蓋它。套用後它會被阻擋 | 工作負載需要這條連線時，按「**Back**」勾選它的列 |
| **Blocked Today, Stays Blocked** | 目前已經有 Policy 拒絕它 | 不需要處理 |
| **Not Known** | 其他情況，原因顯示在該列，例如既有的 Policy 可能拒絕它、對象目前沒有執行中的 Pod | 依該列的原因判斷，見 [Not Known 的原因](./network-policy-from-traffic-reference.md#not-known-的原因) |

有規則的方向會成為該方向的預設拒絕：沒有列在規則中的連線全部被阻擋，即使這個方向原本沒有任何 Policy 管理。

**Would Be Blocked** 只計算新的 Policy。既有的 Policy 仍然允許的連線可能出現在這裡，而在套用後仍然通過。

上方的 **Hours not recorded** 是期間內沒有紀錄或只有部分紀錄的小時數。預覽只代表有紀錄的小時。

確認結果後，按「**Open in Form**」。

## 步驟四：套用 Policy

「**Open in Form**」開啟 [Network Policy 的表單](./network-policy.md#建立新-policy表單)，內容已經填好。名稱是 `<工作負載>-from-traffic`。

1. Rules 步驟中有工作負載需要、而標示為 **Owner unknown** 的 Pod 時，在表單的 [Ingress / Egress 規則](./network-policy.md#ingress--egress-規則) 為它加入一條規則，以該 Pod 的 Label 選擇它。提出的規則不包含這個 Pod，沒有這條規則時它的流量會被阻擋。
2. 檢查右側的 **Generated YAML**。
3. 按「**Apply**」。

表單上方保留預覽的數字。修改任何規則後，這一列顯示 **Edited since preview**，表示數字不再代表目前的內容。

Policy 套用後出現在 Network Policy 列表中，之後的編輯與刪除與其他 Policy 相同。Policy 帶有 annotation `sentinel.io/from-traffic`，值是提出規則時使用的期間。

## 套用之後

套用後被這個 Policy 拒絕的連線會成為 [Security Events](./notifications.md)，並在 [Network Topology](./network-topology.md) 上以紅色顯示。出現工作負載需要的連線時，在 Network Policy 列表編輯這個 Policy，加入規則。
