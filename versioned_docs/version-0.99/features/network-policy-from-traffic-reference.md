---
id: network-policy-from-traffic-reference
title: 從流量建立 Network Policy 參考
---

# 從流量建立 Network Policy 參考

「**Policies → Network Policy → + From Traffic**」的步驟、對象的寫法、各列的標示、預覽結果的判斷方式與上限。操作步驟見 [從流量建立 Network Policy](./network-policy-from-traffic.md)。

## 條件

| 項目 | 內容 |
|---|---|
| 流量來源 | Cilium 與 Hubble。流量來自 flow agent 的叢集，按鈕顯示為無法按的「**+ From Traffic (Cilium not installed)**」，API 回應 `422` |
| 權限 | Network 的 Manage |
| 被限制在部分 Namespace 的帳號 | 只能為這些 Namespace 中的工作負載提出規則，看不到其他 Namespace 的對象、Label 與 Policy |
| 工作負載 | Deployment、StatefulSet 或 DaemonSet |
| 資料來源 | [Network Topology 的連線歷史](./network-topology-reference.md#過去的時間範圍) |

## 步驟

| 步驟 | 內容 |
|---|---|
| **1 Workload** | Namespace、工作負載與期間（`Last 24 hours`、`Last 3 days`、`Last 7 days`）。頁面顯示期間內每個小時的紀錄情況、Policy 會一併選到的其他工作負載，以及已經套用在這個工作負載上的 Cilium 與 Native Policy |
| **2 Rules** | 每一個對象與 Port 一列，顯示次數、出現的日期、第一次與最後一次出現的時間，以及是否勾選 |
| **3 Preview** | 已勾選的規則對期間內每一條連線的影響 |
| **4 Policy** | 既有的 Network Policy 表單，內容已經填好。按「**Apply**」之前叢集沒有任何變更。Apply 與其他 Policy 一樣寫入 Audit Log |

## 產生的 Policy

| 項目 | 內容 |
|---|---|
| 名稱 | `<工作負載>-from-traffic` |
| 數量 | 一個。不修改也不刪除既有的 Policy |
| 種類 | Cilium 的 Policy。每一個已勾選的列都能以 Native 寫出時，可以在 Rules 步驟選擇 Native |
| 選擇的 Pod | 工作負載的選擇器。選擇器同時選到其他工作負載的 Pod 時（`app=api` 與帶有 `app=api, track=canary` 的 canary），步驟一在 **Also Selected** 列出這些工作負載，之後的每個步驟都會重複顯示，它們的流量與這個工作負載的流量一起讀取 |
| Annotation | `sentinel.io/from-traffic`，值是提出規則時使用的期間 |
| Label 的來源 | 工作負載物件，不是單一 Pod，因此不會寫入 `pod-template-hash` 這類 Label |

## 對象的寫法

| 出現的對象 | Cilium | Native |
|---|---|---|
| 一個工作負載的 Pod | 該工作負載選擇器的 Label，位於另一個 Namespace 時加上 Namespace | 相同，寫成 `podSelector` 與 `namespaceSelector` |
| 連到叢集 DNS Pod 的 DNS | Port 53，UDP 與 TCP 寫在同一條規則 | 相同 |
| API Server | Entity `kube-apiserver` | 無法寫出 |
| Pod 所在的節點、其他節點 | Entity `host`、`remote-node` | 無法寫出 |
| 叢集外部，經由節點進入（NodePort、LoadBalancer） | Entity `world` | `0.0.0.0/0`，顯示在該列 |
| 叢集外部，以位址表示 | 該位址 | 該位址 |
| Pod 網路中不是 K8s Sentinel 已知 Pod 的位址 | 沒有規則，標示 **Unknown identity** | 相同 |
| 32768 以上、由 Pod 的容器宣告的 Port，或 Service 的 `targetPort`（數字或名稱） | 該 Port | 該 Port |
| 32768 以上、沒有任何宣告的 Port | 記錄為 `dynamic`，規則沒有 Port：**Any port**，不勾選 | 相同 |
| 位於帳號看不到的 Namespace 中的 Pod | 一列 **Other namespaces**，沒有名稱、Label 與位址：Entity `cluster`，不勾選 | 任何對象，不勾選 |

- 外部目的地以位址表示。本版沒有 FQDN 規則
- ICMP 與 kubelet 的探測沒有規則
- 工作負載已經不存在的對象，以及沒有穩定 Label 的對象，有一列但沒有規則

## Rules 步驟的標示

| 標示 | 意義 | 是否勾選 |
|---|---|---|
| **Also `<工作負載>`** | 這一列的 Label 也符合另一個沒有出現過的工作負載，規則會一併放行它（`app=db` 與帶有 `app=db, role=admin` 的管理 Pod） | 勾選 |
| **Denied**（紅色） | 最後一次出現時被 Policy 拒絕。列出目前仍然拒絕它、而且當時就存在的每一個 Policy 的名稱 | 不勾選 |
| **Denied `<時間>`**（琥珀色） | 曾經被拒絕，之後通過了 | 被拒絕之後已經通過滿一小時才勾選 |
| **First seen `<時間>`** | 歷史超過兩天，而這條連線在最近 24 小時才第一次出現。查詢的是全部的歷史，不論選擇的期間 | 不勾選 |
| **`n` of `m` hours** | 很少出現的連線 | 勾選 |
| **Cilium only** | 只能以 Cilium 的 Policy 寫出的對象（`host`、`kube-apiserver` 等 Entity） | 依其他條件 |
| **Any peer** | 規則比實際出現的對象更寬 | 不勾選 |
| **Owner unknown** | 對象是不屬於任何工作負載的 Pod，沒有規則 | 不勾選 |
| **Gone** | 對象的工作負載已經不存在，沒有規則 | 不勾選 |
| **Unknown identity** | Pod 網路中不是已知 Pod 的位址，沒有規則 | 不勾選 |

Port 欄位顯示 **Any port** 的列沒有 Port，不勾選。預覽與表單中同樣顯示 **Any port**。

## 預覽的結果

預覽以同一個方向所有已勾選的規則判斷每一條連線。自己的列沒有勾選、但被另一條較寬的已勾選規則（`0.0.0.0/0`、Entity、沒有 Port 的規則）涵蓋的連線，不會列為被阻擋。

| 結果 | 條件 |
|---|---|
| **Stays Allowed** | 已勾選的規則允許它，而且 K8s Sentinel 可以確認目前的 Policy 與 Label 在兩端都讓它通過 |
| **Would Be Blocked** | 連線的方向由新的 Policy 管理，而沒有任何已勾選的規則涵蓋它。有一條規則的方向對其他所有連線成為預設拒絕，即使原本沒有 Policy 管理這個方向 |
| **Blocked Today, Stays Blocked** | 目前有 Policy 拒絕它 |
| **Not Known** | 其他所有情況，原因顯示在該列 |

- **Would Be Blocked** 只計算新的 Policy，不考慮既有的允許 Policy。既有的 Policy 仍然允許的連線可能列在這裡，而在套用後仍然通過。它不會漏掉任何會被阻擋的連線
- 預覽只代表有紀錄的小時。沒有紀錄的小時與只有部分紀錄的小時（達到 50,000 筆上限的小時，以及由 v0.98.0 寫入的小時）顯示在清單上方的 **Hours not recorded**
- 表單中，預覽的數字保留在表單上方，直到規則被修改。之後顯示 **Edited since preview**

### Not Known 的原因

| 該列顯示的原因 | 意義 |
|---|---|
| **`<Policy>` denies it** | 既有的 Policy 拒絕這條連線 |
| **`<Policy>` does not allow it** | 既有的 Policy 管理這個方向，而沒有允許這條連線 |
| **may deny it**、**may not allow it** | 既有的 Policy 含有 K8s Sentinel 無法判斷的規則 |
| **`<Policy>` was rejected by Cilium** | 該 Policy 在變更後被 Cilium 拒絕 |
| **`<Policy>` is not checked yet** | 該 Policy 在最近一分鐘內變更，Cilium 還沒有標示結果 |
| **Peer not running** | 對象目前沒有執行中的 Pod，無法判斷 |
| **Peer not known** | 對象無法辨識 |
| **Too many pods to check** | 被選擇的 Pod 與另一端的 Pod 超過 2,500 對 |
| **Owner unknown** 等 Rules 步驟的標示 | 這一列沒有規則 |
| **A ticked rule may allow it** | 已勾選的規則可能涵蓋它，而 K8s Sentinel 無法確定 |

## Stays Allowed 的判斷

K8s Sentinel 讀取叢集目前的狀態，為每一條連線在被選擇的 Pod 與另一端各自判斷。它不依據 Policy 變更的時間。

讀取的內容：

- 每一個 NetworkPolicy、CiliumNetworkPolicy 與 CiliumClusterwideNetworkPolicy，包含 `specs`、deny 規則與 `enableDefaultDeny`
- 目前執行中的 Pod 與工作負載 template 的 Label、它們的 Namespace 的 Label，以及它們的 ServiceAccount
- 以 Label、`matchExpressions`、`k8s:` 與 `any:` 的 key、Namespace、Namespace 的 Label 與 ServiceAccount 寫成的選擇器；以 Label、Entity、位址區塊與 Port 寫成的對象

無法判斷的規則視為「可能」，不會視為允許：HTTP、DNS 與其他第 7 層規則、`toFQDNs`、`toServices`、`toGroups`、具名 Port、來自 Kubernetes 以外來源的 Label、節點選擇器、ICMP 規則。

| 步驟一的標示 | 意義 |
|---|---|
| **May apply** | Policy 以 K8s Sentinel 無法判斷的選擇器選到這個工作負載 |
| **Rejected by Cilium** | Policy 被 Cilium 拒絕，並顯示 Cilium 的訊息 |

Cilium 的 Policy 只在 Cilium 已經接受它的範圍內計算，依據是 Policy 的 `Valid` condition：

| Policy 的狀態 | 計算方式 |
|---|---|
| Valid | 依它的內容 |
| 被拒絕，而且建立後沒有變更過 | 不計算。Cilium 沒有載入它，它的允許規則不允許任何連線，拒絕規則不拒絕任何連線 |
| 變更後被拒絕 | Cilium 繼續執行變更前的版本，而那個版本無法讀取。它的 Namespace 中每一個 Pod 的每一條連線都是 Not Known（叢集層級的 Policy 則是整個叢集），原因為 **was rejected by Cilium** |
| 最近一分鐘內變更而尚未標示，或變更後從未標示 | 相同，原因為 **is not checked yet** |
| 剛建立而尚未標示 | 依它的內容，視為「可能」 |

- Cilium 沒有回報這個 condition 時，Cilium Policy 涉及的連線是 Not Known
- 節點防火牆的 Policy（帶有 `nodeSelector` 的叢集層級 Policy）不會被讀取。有這種 Policy 時，終點是節點或 API Server、或經由節點進入的連線是 Not Known，原因為 **`<Policy>` may deny it**
- 位址規則只經由節點或 API Server 實際擁有的位址涵蓋它們
- Pod 之間只以 Policy 用到的 Label 區分，因此 StatefulSet 的各個副本只判斷一次

## 上限

| 上限 | 超過時 |
|---|---|
| 同時計算的提案：1 個 | 頁面在 K8s Sentinel 忙碌時自行重試 100 秒，之後顯示 `Another proposal is being worked out. Try again in a moment.`。API 對第二個請求立即回應 `429`。變更工作負載或期間會結束進行中的請求 |
| 一個提案的時間：90 秒 | 顯示 `This period took too long to read. Choose a shorter period.`（`503`） |
| 一個工作負載在期間內的對象與 Port：5,000 列 | 拒絕（`422`） |
| 第一次出現的紀錄：50,000 條連線 | 超過後，不是新連線的列可能顯示 **First seen**，這一列不勾選 |
| 每個小時的歷史：50,000 筆 | 達到上限的小時計為只有部分紀錄 |

第一次出現的紀錄存放在歷史旁的 `first-seen.json.gz`：每兩個工作負載之間每個 Port 的連線，以及它第一次與最後一次出現的小時。這個檔案建立之前就存在的歷史會在最初的幾分鐘內讀入，從最新的小時開始。

Policy 寫入後需要幾秒才會被執行，Pod 宣告的 Port 在 Pod 啟動後 30 秒內被讀到。這幾秒內的連線依 K8s Sentinel 讀到的內容判斷，不是依節點實際執行的內容。

## 已知限制

- K8s Sentinel 無法判斷的規則讓連線成為 Not Known，不是 Stays Allowed。受第 7 層或 FQDN Policy 管理的工作負載，Not Known 的列會比實際需要的多。目前沒有執行中 Pod 的對象，以及主機 Policy 可能涉及的連線也是如此
- 以 Cilium 不納入 Pod 身分的 Label（`statefulset.kubernetes.io/pod-name`、`pod-index`）選擇的拒絕規則，會被判斷為拒絕，實際上不會拒絕
- 「**Apply**」的 Audit Log 紀錄沒有說明 Policy 來自流量。Policy 上的 annotation 有
- 被限制在部分 Namespace 的帳號只能把 DNS 寫成連到叢集中任何對象的 Port 53
- `policyEnforcementMode: always`、cluster mesh、agent 層級的 audit mode 與 IPv6 沒有經過上游測試
