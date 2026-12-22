---
id: templates
title: Templates
sidebar_position: 7
---

# Templates

## 功能說明

「**Policies → Templates**」是 Policy 的範本庫，包含內建範本與使用者自行建立的自訂範本。範本存放在 K8s Sentinel 中，只有在你用它建立 Policy 時才會套用到叢集。

範本分為三種，各有自己的分頁：

| 分頁 | 可存放的 YAML |
|---|---|
| **Tracing Policy** | `TracingPolicy`、`TracingPolicyNamespaced` |
| **Admission Policy** | `ValidatingAdmissionPolicy`、`ValidatingAdmissionPolicyBinding` |
| **Network Policy** | `CiliumNetworkPolicy`、`CiliumClusterwideNetworkPolicy`、Kubernetes 的 `NetworkPolicy` |

範本**依 YAML 的 `kind` 歸類**，不是由你選擇，因此它一定會出現在它所建立的那種 Policy 的分頁下。其他 `kind` 的 YAML 會被拒絕。

---

## 查看範本清單

進入頁面後，目前分頁的範本以卡片形式顯示。內建範本位於 **Tracing Policy** 與 **Network Policy** 分頁；Admission Policy 分頁只有自訂範本。

![Templates 的 Tracing Policy 分頁](/img/features/templates/list.png)

| 元素 | 說明 |
|---|---|
| **名稱與 Tags** | 範本的顯示名稱與分類標籤（例如 `cluster-wide`、`process`、`monitoring`）。自訂範本另有紫色的 **Custom** 標籤 |
| **Description** | 範本的用途說明 |
| **YAML 預覽** | 範本 YAML 的前幾行 |
| **Use Template** | 以此範本建立 Policy，見下方說明 |
| **View YAML** | 內建範本：查看完整的 YAML |
| **Open in Editor** / **Delete** | 自訂範本：修改範本，見 [修改自訂範本](#修改自訂範本)，或刪除範本。沒有該種 Policy 的 Manage 權限時，只有 **View YAML** |
| **Search by name...** | 以名稱搜尋 |
| **All scopes** | 依範圍篩選（叢集層級或 Namespace 層級），範圍由 YAML 的 `kind` 決定：`TracingPolicy` 與 `CiliumClusterwideNetworkPolicy` 為叢集層級，其餘為 Namespace 層級。Admission Policy 一律屬於整個叢集，該分頁沒有這個篩選器 |

![Network Policy 分頁與內建的 DNS Visibility 範本](/img/v0.94/features/templates/network.png)

Network Policy 分頁有一個內建範本 **DNS Visibility**：一條 `CiliumClusterwideNetworkPolicy`，讓 Hubble 得知每一個 Pod 的 DNS 查詢，Network Topology 因此能顯示查詢的名稱。它不會阻擋任何連線，需要 Cilium 1.16 以上，用法見 [DNS 查詢顯示的內容](./network-topology.md#dns-查詢顯示的內容)。

叢集無法建立的內建範本不會列出：DNS Visibility 只在有 Cilium 的叢集出現。

---

## 使用範本建立 Policy

點擊卡片上的「**Use Template**」。接下來的動作依範本種類而不同：

### Tracing Policy 範本

會彈出對話框，直接建立 Policy：

![Use Template 對話框](/img/features/templates/use-dialog.png)

1. 輸入 **Policy Name**，需符合 Kubernetes 命名規範（小寫英文、數字與連字號）
2. 點擊「**Create**」

K8s Sentinel 以範本的 YAML 為基礎，將 `metadata.name` 換成你輸入的名稱，在叢集中建立對應的 TracingPolicy。完成後可以在 Tracing Policy 列表看到它。

### Admission Policy 與 Network Policy 範本

不會直接建立，而是帶你到該種 Policy 自己的 YAML 編輯器，編輯器中已經填入範本的內容。確認或修改後按「**Apply**」，套用時會經過該頁面原有的檢查。

| 範本的 `kind` | 開啟的頁面 |
|---|---|
| `ValidatingAdmissionPolicy` | Admission Policy 的 New YAML |
| `ValidatingAdmissionPolicyBinding` | Admission Policy Bindings 的 New YAML |
| `CiliumNetworkPolicy`、`CiliumClusterwideNetworkPolicy`、`NetworkPolicy` | Network Policy 的 New YAML |

![從 Network Policy 範本開啟的 YAML 編輯器](/img/features/templates/use-network.png)

---

## 檢視範本 YAML

點擊內建範本卡片下方的「**View YAML**」，可以看到完整的 YAML 定義。點擊「**Cancel**」返回範本列表。

![View Template 頁面](/img/features/templates/view-yaml.png)

---

## 建立自訂範本

點擊頁面右上角的「**+ New Template**」。

![New Template 表單](/img/features/templates/new-form.png)

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Name** | ✅ | 範本的顯示名稱 |
| **Tags** | - | 以逗號分隔的標籤（例如 `namespace, process`） |
| **Description** | - | 範本的用途說明 |
| **YAML** | ✅ | 完整的 Policy YAML，必須是上方表格列出的 `kind` 之一 |

填寫後點擊「**Apply**」儲存。表單沒有「種類」欄位：範本儲存後，頁面會切換到它被歸類的分頁。

YAML 不是上述任何一種 `kind` 時，會被拒絕並顯示：

```text
the YAML must be a TracingPolicy, a network policy, or a ValidatingAdmissionPolicy or its binding
```

:::tip
請先在對應的 Policy 頁面建立並測試內容，確認正確後再存成範本。
:::

---

## 修改自訂範本

點擊自訂範本卡片上的「**Open in Editor**」，會以建立時的同一個表單開啟，可以修改 **Name**、**Tags**、**Description** 與 YAML。點擊「**Apply**」儲存，或點擊「**Cancel**」放棄修改。

![修改自訂範本](/img/features/templates/edit-form.png)

修改範本不會影響先前以它建立的 Policy。

---

## 權限

範本的權限跟著它所屬的 Policy 種類，見 [角色與權限](./roles.md)：

- 角色可以 **View** 某一種 Policy，就看得到該種範本的分頁；可以 **Manage**，就能新增、修改與刪除該種範本
- 只能看到一種 Policy 的角色，頁面上不會顯示分頁列
- 儲存一個角色無權管理的種類時，會被拒絕並顯示 `your role does not manage this kind of policy`
- [受 Namespace 限制的帳號](./namespace-access.md) 可以讀取範本並用來建立 Policy，但不能新增、修改或刪除範本

---

## 儲存位置

自訂範本存放在 K8s Sentinel 的資料目錄中，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。
