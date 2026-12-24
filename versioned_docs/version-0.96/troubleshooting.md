---
id: troubleshooting
title: 常見問題與故障排除
sidebar_position: 18
---

## 快速診斷流程

```mermaid
flowchart TD
    A[UI 無法開啟] --> B{確認 port-forward\n是否執行中}
    B -- 未執行 --> C[重新執行\nkubectl port-forward]
    B -- 已執行 --> D{確認 Pod 狀態\nkubectl get pods}
    D -- 異常 --> E{確認 Service\nkubectl get svc}
    E --> F[檢查 RBAC 與\nServiceAccount 設定]
    F --> Z1[解決]
    D -- 正常 --> Z1

    G[登入失敗] --> H{確認帳號密碼\n是否正確}
    H -- 已忘記 --> I[重置 users.json\n見下方步驟]
    I --> Z2[解決]
    H -- 已確認 --> Z2

    J[Policy 無效] --> K{確認 Tetragon Agent\n是否正常運作}
    K -- 異常 --> L[修復 Tetragon\nDaemonSet]
    K -- 正常 --> M{確認模式是否為\nProtect}
    M -- 為 Monitoring --> N[將該 Policy 的\nMode 切換為 Protect]
    N --> O{確認 Policy 格式\n是否正確}
    O --> Z3[解決]
    M -- 已為 Protect --> O
    L --> Z3
```

## 常見問題表格

| 問題症狀 | 可能原因 | 解決方式 |
|----------|----------|----------|
| UI 無法開啟（connection refused） | `port-forward` 未執行或已中斷 | 重新執行 `kubectl port-forward -n sentinel-system svc/sentinel 8080:80` |
| 登入失敗（帳號密碼錯誤） | 預設帳號已被修改或遺忘 | 重置 `users.json`（見下方步驟） |
| Active Directory 帳號無法登入，或「Settings → Active Directory」的 Test 顯示錯誤 | 依訊息而定 | 見 [排除 Active Directory 登入問題](./features/active-directory-troubleshooting.md) |
| Policy 套用後無效 | 模式為 Monitoring（非 Protect） | 在 Tracing Policy 列表把該 Policy 的 Mode 切換為 Protect（Protect 只能逐一開啟，見 [執行模式切換](./features/execution-mode.md)） |
| Tracing Policy 列表中的 Policy 標示 **Not active** | Tetragon 沒有成功載入該 Policy，最常見的原因是叢集已超過 127 個 Tracing Policy 的上限 | 滑鼠懸停在標示上查看原因。超過上限時，先刪除不需要的 Policy，再把該 Policy **刪除後重新建立**，見 [Not active](./features/tracing-policy.md#not-active) |
| Behavior Discovery 無資料 | Tetragon Agent 未正常運作 | 確認 `tetragon` DaemonSet 狀態（見下方步驟） |
| Network Topology 缺少部分節點上 Pod 的連線，Dashboard、Event Sources 或 Network Topology 顯示 `Hubble Relay cannot reach <節點>` | 該節點的 Cilium agent 沒有執行，或節點防火牆未開放 TCP 4244，Hubble Relay 讀不到該節點的 flow | 在每個節點開放 4244，見 [開放節點之間的 Port](./installation/cilium-install.md#開放節點之間的-port) |
| 被隔離的 Pod 從它所在的節點仍然連得到 | 預期行為：隔離放行 Pod 所在的那一個節點，kubelet 的健康檢查才能到達 | 從其他節點、其他 Pod 或叢集外部驗證，見 [所在節點仍然連得到被隔離的 Pod](./features/quarantine.md#所在節點仍然連得到被隔離的-pod) |
| Quarantine 的 Status 顯示 **Not isolated** | Cilium 在一分鐘內沒有套用隔離，或該 Pod 使用 host network | 檢查 Pod 所在節點上的 Cilium agent，見 [隔離狀態](./features/quarantine.md#隔離狀態) |
| Security Events 頁面空白 | TracingPolicy 尚未建立，或 Tetragon 事件串流中斷 | 先到「Cluster → Event Sources」確認各節點 Ingestion 為 `Connected`（`Stream Down` 時檢查 Tetragon gRPC 綁定與網路），再確認已建立 TracingPolicy |
| Vulnerabilities 頁面顯示 `Trivy Operator was not found in this cluster.` | 尚未安裝 Trivy Operator（只套用 `deploy/sentinel.yaml` 不會安裝） | 依 [安裝 Trivy Operator](./installation/trivy-operator.md) 安裝 |
| Vulnerabilities 頁面顯示 `Sentinel is not permitted to read vulnerability reports.` | ClusterRole 缺少 `vulnerabilityreports` 讀取規則 | 重新套用 `deploy/sentinel.yaml` |
| 工作負載一直停在 `partial` 或 `Not scanned` | Trivy Operator 以舊版 values 安裝，沒有共用的 Trivy server，掃描容器互搶快取鎖（`cache may be in use by another process`）；或掃描逾時 | 以目前的 `deploy/trivy-operator-values.yaml` 執行 `helm upgrade`，再 `rollout restart deployment/trivy-operator`（見 [安裝 Trivy Operator](./installation/trivy-operator.md)） |
| 剛掃描完的結果沒有出現 | 掃描報告摘要快取 5 分鐘 | 在 Vulnerabilities 頁面按 **Refresh** |
| Registry 掃描以權限錯誤失敗 | 缺少 `sentinel-system` 內的 Role `sentinel-registry-scan` | 重新套用 `deploy/sentinel.yaml` |
| 變更被拒絕，介面顯示資料卷已滿（HTTP `507`） | 資料卷的剩餘空間少於 64 MiB，或資料卷是唯讀 | 見下方 [變更被拒絕（HTTP 507）](#變更被拒絕http-507) |
| 變更被拒絕（HTTP `429`），Audit Log 頁面顯示警告 | 寫入 Audit Log 的量達到上限 | 等待數分鐘，見 [寫入量的上限](./features/audit-log.md#寫入量的上限) |
| 「**Export CSV**」顯示訊息而沒有下載檔案 | 匯出沒有空位：每個帳號同時 1 個，所有帳號合計 4 個 | 等待進行中的匯出結束後再按一次 |
| Pod 啟動失敗（CrashLoopBackOff） | ServiceAccount 無法連線叢集或 RBAC 設定錯誤 | 確認 ServiceAccount 與 ClusterRoleBinding 設定是否正確 |

## 變更被拒絕（HTTP 507）

資料卷的剩餘空間少於 64 MiB 時，K8s Sentinel 拒絕變更，直到空間釋出。登入、所有讀取與 Audit Log 頁面不受影響，見 [資料卷已滿](./limits-reference.md#資料卷已滿)。

1. 在「**Settings → Audit Log**」右上方確認紀錄佔用的大小與資料卷的剩餘空間。
2. 擴充 PVC。StorageClass 必須允許擴充（`allowVolumeExpansion: true`），`<大小>` 填入新的大小：

   ```bash
   kubectl -n sentinel-system patch pvc sentinel-data \
     -p '{"spec":{"resources":{"requests":{"storage":"<大小>"}}}}'
   ```

3. 重新送出被拒絕的變更。空間釋出後 K8s Sentinel 自行恢復，不需要重啟。

StorageClass 不允許擴充時，以下列在資料卷已滿時仍然允許的操作釋出空間：

| 操作 | 位置 |
|---|---|
| 調低事件的保留筆數與天數 | 「Settings → Event Retention」，見 [設定事件保留](./features/event-retention.md) |
| 刪除 Registry 與它的掃描結果 | 「Vulnerabilities → Registries」，見 [Registry 掃描](./features/registry-scanning.md) |
| 清除 Behavior Discovery 的結果 | 「Behavior Discovery」，見 [Behavior Discovery](./features/behavior-discovery.md) |
| 把已經結束的日期的 Audit Log 檔案移出 `audit/` | 存放資料卷的位置，見 [封存](./features/audit-log.md#封存) |

## 重置管理員密碼

忘記管理員密碼時，依部署方式處理：

**未設定永久儲存（預設 `emptyDir`）**：帳號資料跟著 Pod 走，直接重啟即會重建預設帳號：

```bash
kubectl -n sentinel-system rollout restart deployment sentinel
```

**已掛載 PV / PVC**：需刪除儲存卷上的 `users.json` 再重啟。K8s Sentinel 容器是精簡的單一執行檔映像且以唯讀根檔案系統執行，不一定能以 `kubectl exec` 進入操作；最可靠的方式是建立一個臨時 Pod 掛載同一個 PVC 來刪檔：

```bash
kubectl -n sentinel-system run cleanup --rm -it --restart=Never --image=busybox   --overrides='{"spec":{"containers":[{"name":"cleanup","image":"busybox","command":["rm","/data/users.json"],"volumeMounts":[{"name":"data","mountPath":"/data"}]}],"volumes":[{"name":"data","persistentVolumeClaim":{"claimName":"sentinel-data"}}]}}'

kubectl -n sentinel-system rollout restart deployment sentinel
```

刪除 `users.json` 會移除所有帳號與 Session Timeout 設定，包含已授權的 Active Directory 帳號。`directory.json` 中的 Active Directory 連線設定與群組授權不受影響。

重啟完成後以預設帳號 `admin` / `admin` 登入，系統會依首次登入流程**強制要求設定新密碼**（見[登入 K8s Sentinel](./login.md)）。

## 確認 Tetragon Agent 狀態

```bash
kubectl get pods -n sentinel-system -l app.kubernetes.io/name=tetragon
kubectl logs -n sentinel-system -l app.kubernetes.io/name=tetragon --tail=50
```

確認所有 tetragon Pod 均處於 `Running` 狀態，且 log 中無 `ERROR` 或 `FATAL` 訊息。若 DaemonSet Pod 數量不足（未覆蓋所有節點），請檢查節點 taints 與 tolerations 設定。

## 查看 K8s Sentinel 日誌

```bash
# 查看最近 100 行日誌
kubectl logs -n sentinel-system deployment/sentinel --tail=100

# 即時追蹤日誌輸出
kubectl logs -n sentinel-system deployment/sentinel -f
```

日誌中可查看 API 請求記錄、JWT 驗證錯誤、TracingPolicy 操作結果等資訊，有助於快速定位問題根源。

:::tip
排查問題時，先執行以下指令確認 `sentinel-system` namespace 中所有資源的整體狀態：

```bash
kubectl get all -n sentinel-system
```

確認 Deployment、ReplicaSet、Pod、Service 均處於正常狀態後，再針對個別元件深入排查。
:::
