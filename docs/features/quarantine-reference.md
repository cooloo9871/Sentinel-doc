---
id: quarantine-reference
title: Quarantine 參考
---

# Quarantine 參考

Quarantine 的「**Keep through rollouts**」、Quarantine 列表的 **Kept** 欄位與「**Keep**」、被保留的 Pod 的行為，以及 API。操作步驟見 [Pod 隔離（Quarantine）](./quarantine.md)。

## Keep through rollouts

| 項目 | 內容 |
|---|---|
| 位置 | Quarantine 確認對話框的核取方塊，預設為勾選 |
| 出現的條件 | Pod 屬於 Deployment。其他的 Pod 沒有核取方塊 |
| 順序 | Pod 先被隔離，再被保留。不論保留是否成功，Pod 都維持隔離。不會有被保留而沒有被隔離的 Pod |
| 保留的方式 | Pod 的 `pod-template-hash` Label 被設為 `quarantined`，並加上註記 `sentinel.io/kept-from`，內容是 Deployment 的名稱與原本的 hash |
| 需要的權限 | 沒有新的權限。`deploy/sentinel.yaml` 不需要重新套用 |

```text
pod-template-hash: 7c9d8f6b5  →  quarantined
sentinel.io/kept-from: web/7c9d8f6b5
```

保留之後：

| 對象 | 結果 |
|---|---|
| ReplicaSet | 不再計入這個 Pod。rollout、rollback 與縮減副本數都不會刪除它，刪除 Deployment 也不會 |
| Deployment | 立即啟動**一個**取代它的 Pod，回到完整的副本數。取代的 Pod 是新的 Pod，**沒有被隔離** |
| Pod 的其他 Label | 全部保留。隔離的 Policy、選到這個 Pod 的每一個 Tracing Policy 與 Network Policy 仍然選到它 |
| Audit Log | Pod 被保留時，隔離的紀錄帶有 `kept: yes`。要求保留而無法保留時，紀錄帶有 `notKept` 與原因 |

## 可以保留的 Pod

| Pod | 是否可以保留 | 對話框 |
|---|---|---|
| Deployment 的 Pod | 可以 | 有核取方塊 |
| StatefulSet 的 Pod | 不可以 | 沒有核取方塊 |
| DaemonSet 的 Pod | 不可以 | 沒有核取方塊 |
| Job 的 Pod | 不可以 | 沒有核取方塊 |
| 直接建立、沒有擁有者的 Pod | 不可以。沒有任何 controller 會刪除它 | 沒有核取方塊 |

不可以保留的 Pod 的隔離方式與 v0.99 相同。

## Quarantine 列表

| 欄位或按鈕 | 內容 |
|---|---|
| **Kept** | `Yes`：已經保留。`No`：屬於 Deployment，沒有保留。`-`：不屬於任何 Deployment |
| **Keep** | 出現在 **Kept** 為 `No` 的列，帳號必須有 Quarantine 的 Manage 權限。保留一個已經被隔離的 Pod，包含由 v0.99 以前的版本隔離的 Pod。不會隔離任何 Pod。原本由誰、在何時隔離的紀錄不變。在 Audit Log 中記錄為 `Keep quarantined pod` |
| **Release** | 只解除隔離。被保留的 Pod 仍然在 Deployment 之外，直到被刪除為止。K8s Sentinel 不刪除任何 Pod，也沒有刪除 Pod 的權限 |

`pod-template-hash` 已經由手動設為 `quarantined` 的 Pod，**Kept** 欄位顯示 `Yes`。

Release 不把 Pod 放回 Deployment 的原因：放回之後，ReplicaSet 會多出一個 Pod 並立刻刪除其中一個，被刪除的可能是正常的 Pod。

## 無法保留的原因

Pod 無法保留時仍然被隔離。頁面顯示 `<pod> is not kept through rollouts: <原因>.`，Audit Log 的紀錄帶有同一個原因。

| 原因 | 意義 |
|---|---|
| `it is not a Deployment's` | Pod 不屬於 Deployment |
| `it is already being deleted` | Pod 已經在刪除中 |
| `its ReplicaSet could not be read` | 讀不到 Pod 的 ReplicaSet |
| `it kept changing while Sentinel tried` | K8s Sentinel 嘗試期間 Pod 持續變更 |
| `the cluster refused the change` | 叢集拒絕了這個變更 |
| `it is no longer quarantined` | 只出現在「**Keep**」：Pod 已經被解除隔離。Pod 維持原狀 |

## 被保留的 Pod 的存續

| 事件 | 被保留的 Pod |
|---|---|
| Deployment 的 rollout（包含 `rollout restart`） | 保留 |
| rollback（`rollout undo`） | 保留 |
| 縮減副本數，包含縮減為 0 | 保留 |
| 刪除 Deployment | 保留 |
| K8s Sentinel 重啟或升級 | 保留 |
| Release | 保留，在 Deployment 之外 |
| `kubectl drain` | 被保留的 Pod 沒有擁有者，`kubectl drain` 拒絕處理有這種 Pod 的節點。加上 `--force` 時 Pod 被刪除 |
| 節點遺失 | 消失 |
| 被驅逐（eviction） | 消失 |
| 容器當掉 | 容器中的證據消失 |
| `kubectl delete pod` | 刪除 |

列出叢集中所有被保留的 Pod，不論是否仍被隔離：

```bash
kubectl get pods -A -l pod-template-hash=quarantined
```

## 仍然計入被保留的 Pod 的對象

被保留的 Pod 保有 Deployment 的 Label，它的健康檢查仍然通過。

| 對象 | 行為 |
|---|---|
| 以 Deployment 的 Label 選取 Pod 的 Service | 仍然把它列為 endpoint，與任何被隔離的 Pod 相同。送到它的連線會失敗。兩個服務中的 Pod 加上一個被保留的 Pod 時，三分之一的新連線失敗 |
| 以這些 Label 選取的 PodDisruptionBudget | 仍然把它計為可用。`minAvailable: 2`、兩個副本加上一個被保留的 Pod 時，drain 可以驅逐一個服務中的 Pod |
| 以這些 Label 選取的 autoscaler | 仍然計入它 |
| Deployment | 取代的 Pod 無法啟動時（配額、節點沒有空間），Deployment 少一個 Pod 執行，並在自己的 status 中顯示 |

## API

| API | 內容 |
|---|---|
| `POST /api/quarantine` | body 為 `namespace`、`pod`。加上 `"keep": true` 時隔離並保留，回應 `200` 與 `{"kept": true}`，或 `{"kept": false, "notKept": "<原因>"}`（已隔離但沒有保留）。沒有 `keep` 時不保留，回應 `204`，與 v0.99 相同 |
| `POST /api/quarantine`，帶有 `"only": "keep"` | 保留一個已經被隔離的 Pod，不做其他事。無法保留，或已經被解除隔離的 Pod 回應 `400` 與原因，Pod 維持原狀 |
| `GET /api/quarantine` | 每一個 Pod 帶有 `kept` 與 `deployment`。不屬於 Deployment 的 Pod 沒有 `kept` |
| `GET /api/quarantine/{namespace}/{pod}` | 回應 `{"keepable": true}` 或 `{"keepable": false}`：這個 Pod 是否可以保留 |
| `DELETE /api/quarantine/{namespace}/{pod}` | 解除隔離 |

## 已知限制

- 只有 Deployment 的 Pod 可以保留
- 被保留的 Pod 不會因為 rollout、rollback 與縮減副本數而消失，但會因為節點 drain、節點遺失與驅逐而消失
- Service、PodDisruptionBudget 與 autoscaler 仍然計入被保留的 Pod
- 上游沒有以真實的 Tetragon 驗證被保留的 Pod 中被禁止的程式仍然會被終止，只在手動變更 Label 的情況下量測過
- 上游在以 `AdminNetworkPolicy` 隔離的叢集上執行過。Cilium 與 OpenShift 上的 Keep through rollouts 沒有驗證
