---
id: quarantine
title: Pod 隔離（Quarantine）
sidebar_position: 18
---

# Pod 隔離（Quarantine）

## 功能說明

Quarantine 提供事件應變（Incident Response）時的一鍵 Pod 網路隔離能力。當 Security Events 中發現某個 Pod 出現可疑行為時，可立即將該 Pod 從網路中隔離：**Pod 會被切斷所有網路連線，但行程持續運行**，其記憶體狀態、開啟的檔案與行程資訊全部保留，方便後續進行數位鑑識與調查。

---

## 隔離機制

![Quarantine 頁面](/img/features/quarantine/page.png)

Quarantine 的運作方式如下：

- **除 kubelet 健康檢查外，所有進出流量一律封鎖**。保留健康檢查是刻意的設計：若健康檢查也被擋下，kubelet 會重啟 Pod 並以全新（未被隔離）的副本取代，反而讓證據消失、威脅重新取得網路。
- **只有 Pod 所在的那一個節點仍然連得到該 Pod，其他節點都連不到**。健康檢查是從 Pod 所在的節點發出的，Cilium 無法分辨連線來自 kubelet 還是該節點上的其他行程，因此放行的對象是整個節點，而不只是健康檢查。詳見下方的 [所在節點仍然連得到被隔離的 Pod](#所在節點仍然連得到被隔離的-pod)。
- **隔離狀態記錄在 Pod 的 `sentinel.io/quarantine=true` Label 上**，因此即使 K8s Sentinel 重啟，隔離狀態依然存在。
- 隔離由一條叢集層級的 Cilium Policy **`sentinel-quarantine`** 實現，它以上述 Label 選取目標 Pod。此 Policy 會在第一次執行隔離時自動建立。它在 Network Policy 列表中為唯讀，不能從那裡編輯。
- **沒有 Cilium 的叢集**：改用同名的 `AdminNetworkPolicy`（叢集需提供這個 API，例如 OpenShift 的 OVN-Kubernetes），見下方 [沒有 Cilium 時的隔離](#沒有-cilium-時的隔離)。兩者都沒有時，Quarantine 會被拒絕並說明原因。
- **若 Pod 被刪除重建，新 Pod 不會帶有隔離 Label**，也就不再受隔離限制。
- **Deployment 的 rollout、rollback 與縮減副本數會刪除被隔離的 Pod**，容器中的證據隨之消失。隔離時勾選「**Keep through rollouts**」的 Pod 會從 Deployment 移出，不會被這些操作刪除，見 [保留被隔離的 Pod](#保留被隔離的-pod)。

### 所在節點仍然連得到被隔離的 Pod

介面上對被隔離的 Pod 顯示 `Only the kubelet's probes still reach it`。實際放行的範圍是 **Pod 所在的節點**：

| 來源 | 能否連到被隔離的 Pod |
|---|---|
| Pod 所在的節點（包含該節點上使用 host network 的 Pod） | 可以 |
| 叢集中的其他節點 | 不可以 |
| 其他 Pod，不論在哪一個節點 | 不可以 |
| 叢集外部 | 不可以 |

:::caution[在 Pod 所在的節點上測試會連得到，這不代表隔離沒有生效]
在 Pod 所在的節點上執行 `curl` 連 Pod IP 會成功，這是預期行為。驗證隔離時，必須從其他節點、其他 Pod 或叢集外部測試。Pod 所在的節點顯示在 Quarantine 頁面的 **Node** 欄位。
:::

被隔離的 Pod 自己發出的連線全部被拒絕，包含連往所在節點的連線。

上表是使用 Cilium 的叢集。沒有 Cilium 的叢集有一點不同，見 [沒有 Cilium 時的隔離](#沒有-cilium-時的隔離)。

---

## 沒有 Cilium 時的隔離

叢集沒有 Cilium 但提供 `AdminNetworkPolicy` API 時，`sentinel-quarantine` 是一條 priority 為 0 的 `AdminNetworkPolicy`，沒有任何 Policy 能覆蓋它。它拒絕被隔離的 Pod 與所有 Pod、叢集的 DNS 與 API Server、以及叢集外位址之間的流量，即使有 NetworkPolicy 允許也一樣。節點不屬於 Pod，因此健康檢查仍然可以到達。已在 OpenShift 4.22 上測試。

不使用 Kubernetes NetworkPolicy 的原因是它的規則只會累加：被其他 Policy 允許的流量仍然到得了 Pod。

與 Cilium 的隔離有兩點不同：

- **其他節點 host network 上的行程仍然可以連到該 Pod**，因為這種 Policy 只能指定 Pod 與 Namespace，不能指定節點
- 若有另一條 priority 同為 0 且允許相同流量的 `AdminNetworkPolicy`，結果由 CNI 決定。請把 priority 0 保留給這一條

`deploy/sentinel.yaml` 的 ClusterRole 為此授予 `policy.networking.k8s.io` 的 `adminnetworkpolicies`（`get`、`create`）。

:::note[OpenShift 上直接建立的 Pod]
由管理者直接建立（不是透過 Deployment 或其他 controller）的 Pod 可能無法加上隔離 Label：OpenShift 會以該 Pod 的 ServiceAccount 與 K8s Sentinel 可用的 security context constraint 檢查被修改的 Pod，而這種 Pod 是以管理者的權限執行的。
:::

---

## 隔離一個 Pod

隔離操作有兩個入口：安全事件的詳細資訊，以及 Network Topology 上的 Pod。以下先說明從「**Events → Security Events**」頁面隔離。

1. 找到可疑行為對應的安全事件，點擊該列展開詳細資訊面板
2. 點擊面板右下角的「**Quarantine this pod**」按鈕

![Security Events 事件詳情中的 Quarantine 按鈕](/img/features/quarantine/event-quarantine.png)

3. 確認對話框列出 Namespace 與 Pod 名稱，並說明隔離的影響：該 Pod 失去所有網路存取，容器持續運行。Pod 屬於 Deployment 時，對話框有「**Keep through rollouts**」核取方塊，預設為勾選。保持勾選

![Quarantine 確認對話框，Keep through rollouts 已勾選](/img/features/quarantine/keep-dialog.png)

4. 點擊「**Quarantine**」確認執行。Pod 先被網路隔離，再從它的 Deployment 移出，Deployment 立即啟動一個取代它的新 Pod。新 Pod 沒有被隔離

Pod 無法保留時，它仍然被隔離，頁面顯示 `<pod> is not kept through rollouts: <原因>.`，原因見 [Quarantine 參考](./quarantine-reference.md#無法保留的原因)。

### 從 Network Topology 隔離

不必等到有安全事件指出某個 Pod。在 [Network Topology](./network-topology.md) 上點擊 Pod，右側的 **Pod Detail** 面板同樣提供「**Quarantine this pod**」按鈕，適合用在看到某個 Pod 正在對外連線，或正被外部連入的時候。

![Network Topology 的 Pod Detail 面板與 Quarantine this pod 按鈕](/img/features/quarantine/topology-quarantine.png)

- 會先以相同的確認對話框詢問，包含「**Keep through rollouts**」
- 確認後節點立即帶有鎖頭圖示，面板顯示目前的狀態，見 [隔離狀態](#隔離狀態)。隔離生效後節點為紅框，面板顯示 `Quarantined. Cut off from the network but still running, so the process and its memory are intact. Only the kubelet's probes still reach it. Release it from the Quarantine page.`，其中 `Only the kubelet's probes still reach it` 的實際範圍見 [所在節點仍然連得到被隔離的 Pod](#所在節點仍然連得到被隔離的-pod)

![被隔離的 Pod 在 Network Topology 上的 Pod Detail 面板，所在節點仍有連線連到它](/img/features/quarantine/topology-quarantined.png)

- 需要 Quarantine 的 Manage 權限（內建的 Admin，或具有該權限的自訂角色，見 [角色與權限](./roles.md)）；外部位址與 Node 無法隔離
- 被限制在部分 Namespace 的 Admin 只能隔離自己 Namespace 中的 Pod（見 [依 Namespace 限制帳號存取](./namespace-access.md)）
- 解除隔離的方式不變，見下一節

---

## 隔離多久生效

沒有 Cilium、以 `AdminNetworkPolicy` 隔離的叢集（OVN-Kubernetes），Pod 在加上 Label 後一到兩秒內就會被切斷。

**在 Cilium 上需要 5 到 35 秒，每次的時間不同。** 這是 Cilium 的行為，K8s Sentinel 無法縮短。Cilium 的 Policy 以 *identity*（代表一組 Label 的數字）選取 Pod，因此被加上隔離 Label 的 Pod 必須先取得新的 identity，過程中 Cilium 會等待兩次：

| Cilium 設定 | 預設值 | 等待的目的 |
|---|---|---|
| `identity-max-jitter` | `30s` | Pod 的 Label 改變後，隨機等待一段不超過此值的時間才計算新的 identity。用來在大量 Pod 同時變更 Label（例如整個 Namespace 被重新標記）時分散負載 |
| `identity-change-grace-period` | `5s` | 新的 identity 啟用前的等待，讓其他節點都先得知這個 identity，不會把該 Pod 的流量當成未知來源丟棄 |

在兩段等待結束之前，Pod 已經帶有 Label，但它的連線仍然可以通過，包含已經建立的連線。K8s Sentinel 會顯示隔離是否已經生效，見 [隔離狀態](#隔離狀態)。在 Cilium agent 的 log 中，這段等待介於 `Resolving identity labels (non-blocking)` 與 `Identity of endpoint changed` 之間，`cilium-dbg endpoint list` 在這段期間會把該 endpoint 顯示為 `waiting-for-identity`。上游在 Cilium 1.19 的預設值下量到的時間為 28 秒與 35 秒。解除隔離（Release）也有同樣的延遲。

### 隔離狀態

K8s Sentinel 讀取 Pod 的 `CiliumEndpoint`，在 Quarantine 列表的 **Status** 欄位、Dashboard 與 Network Topology 的 Pod 上顯示隔離是否已經生效：

| Status | 說明 |
|---|---|
| **Isolating** | 已加上 Label，但 Pod 仍在網路上。Quarantine 頁面每 3 秒自動更新，直到狀態改變 |
| **Isolated** | 隔離已生效。從這一刻起新的連線被拒絕，已建立的連線被切斷 |
| **Not isolated** | 加上 Label 一分鐘後仍未生效，繼續等待也不會生效。必須檢查 Pod 所在節點上的 Cilium agent。使用 host network 的 Pod 無法被隔離，會停在這個狀態 |

- **Not isolated** 的 Pod，Quarantine 頁面上方會顯示紅色訊息，列出 Pod 與所在的節點
- Dashboard 的 Quarantine 卡片在有 Pod 尚未生效時顯示 `N pods quarantined, M still on the network`
- Network Topology 上，尚未生效的 Pod 鎖頭圖示為琥珀色，生效後為紅色
- 沒有 Cilium 的叢集不顯示 Status
- ClusterRole 必須授予 `cilium.io` 的 `ciliumendpoints`（`get`），`deploy/sentinel.yaml` 已包含。缺少這項權限時隔離照常運作，但不顯示 Status

### 縮短等待時間

要縮短的話，調低第一個設定。它屬於叢集的 Cilium 設定，agent 在啟動時讀取：

```bash
# Label 改變後、取得新 identity 之前的隨機等待：由預設的 30 秒改為最多 1 秒
kubectl -n kube-system patch configmap cilium-config --type merge \
  -p '{"data":{"identity-max-jitter":"1s"}}'

# agent 在啟動時讀取 ConfigMap。重啟期間流量不會中斷，一次重啟一個節點
kubectl -n kube-system rollout restart daemonset/cilium
kubectl -n kube-system rollout status daemonset/cilium
```

調整後，隔離應該會在加上 Label 約 5 秒後生效（剩下的 grace period）。這個數字是上游依 Cilium 原始碼推算的，尚未實際量測。

- **代價**：jitter 很小時，同時變更 Label 的 Pod 會在同一時間要求 identity。在大型叢集上重新標記一個有許多 Pod 的 Namespace，會讓 agent 與 API Server 同時承受這些負載；小型叢集則感受不到
- **以 Helm 安裝的 Cilium**：每次 `helm upgrade` 都會重寫 ConfigMap，手動 patch 的內容會消失。請改在 release 中以 chart 的 `extraConfig` 設定：`--set extraConfig.identity-max-jitter=1s`（上游尚未實際測試這個作法）
- **不要調整 `identity-change-grace-period`**：縮短後，尚未得知新 identity 的節點可能會丟棄該 Pod 自己的流量，而且每一次 Label 變更都會發生，不只是隔離

---

## 保留被隔離的 Pod

被保留的 Pod 不屬於它原本的 Deployment：rollout、rollback 與縮減副本數都不會刪除它，直到有人刪除它為止。只有 Deployment 的 Pod 可以保留。StatefulSet、DaemonSet、Job 的 Pod 與直接建立的 Pod，對話框沒有核取方塊。

隔離時沒有保留的 Pod，以及由 v0.99 以前的版本隔離的 Pod，在 Quarantine 列表保留：

1. 進入「**Policies → Quarantine**」。**Kept** 欄位為 `No` 的 Pod 可以保留。
2. 點擊該列的「**Keep**」。頁面顯示 `<pod> kept`，**Kept** 欄位變為 `Yes`。

![Quarantine 列表，Kept 欄位顯示 Yes、No 與 -，Kept 為 No 的列有 Keep](/img/features/quarantine/list-kept.png)

被保留的 Pod 在下列情況仍然會消失：節點被 drain、節點遺失、Pod 被驅逐。Service 與 PodDisruptionBudget 仍然計入被保留的 Pod。完整的內容見 [Quarantine 參考](./quarantine-reference.md)。

---

## 查看與解除隔離

進入「**Policies → Quarantine**」頁面可查看目前所有被隔離的 Pod。尚未隔離任何 Pod 時，頁面會顯示「Nothing is quarantined」。

| 欄位 | 說明 |
|---|---|
| **Namespace**、**Pod**、**Node** | 被隔離的 Pod 與它所在的節點 |
| **Status** | 隔離是否已經生效，見 [隔離狀態](#隔離狀態)。沒有 Cilium 的叢集不顯示這個欄位 |
| **Kept** | `Yes`：Pod 已經從 Deployment 移出。`No`：Pod 仍然屬於 Deployment。`-`：Pod 不屬於任何 Deployment |
| **By**、**Quarantined** | 由誰、在何時執行隔離 |
| **Keep** | 只出現在 **Kept** 為 `No` 的列，見 [保留被隔離的 Pod](#保留被隔離的-pod) |
| **Release** | 解除隔離 |

完成調查後，在此頁面對該 Pod 執行 **Release** 並在確認對話框點擊「**Release**」，即可解除隔離（移除 `sentinel.io/quarantine` Label），Pod 隨即恢復正常網路連線。

**Release 只解除隔離。** 被保留的 Pod 在解除隔離後仍然在 Deployment 之外，確認對話框會顯示 `It stays outside Deployment <名稱> until it is deleted.`。K8s Sentinel 不刪除任何 Pod。不再需要這個 Pod 時刪除它：

```bash
kubectl -n <namespace> delete pod <pod-name>
```

因為隔離狀態就存在 Pod 的 Label 上，不經 UI 也可以直接解除：

```bash
kubectl label pod <pod-name> -n <namespace> sentinel.io/quarantine-
```

:::note[只支援手動隔離]
「違規即自動隔離」是**刻意不提供**的功能：TracingPolicy 表單預設為 Whitelist 模式，任何**未列入**清單的行為都會觸發事件，一條範圍設錯的 Policy 可能在數秒內把整個 Deployment 全部隔離。
:::

---

:::warning
隔離會中斷該 Pod 對外提供的所有服務。Service 仍然把被隔離的 Pod 列為 endpoint，送到它的連線會失敗。
:::
