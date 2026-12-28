---
id: index
title: 安裝概覽
sidebar_position: 1
---

# 安裝概覽

K8s Sentinel 有三種安裝方式，安裝的內容相同：K8s Sentinel、Tetragon 與 Trivy Operator，沒有 Cilium 的叢集另外安裝 flow agent。依叢集與安裝環境的條件選用其中一種：

| 安裝方式 | 使用條件 | 需求 |
|---|---|---|
| [Kubernetes Job 安裝](./job-install.md) | 叢集可以連上網際網路，安裝 `main` 分支的最新內容（Image 標籤為 `latest`） | `kubectl` |
| [本機腳本安裝](./script-install.md) | 叢集可以連上網際網路，安裝固定版本或修改過的 manifest | `bash`、`git`、`kubectl` |
| [離線安裝](./offline-install.md) | 叢集無法連上網際網路 | 私有 Registry、`kubectl` |

## 安裝前

- Kubernetes 叢集正常運行（版本 1.32+）
- 已安裝並設定好 `kubectl`，且具備叢集管理員權限
- 使用 Cilium 的叢集已依 [安裝與設定 Cilium](./cilium-install.md) 完成設定

完整的需求見 [前置需求](../prerequisites.md)。

## 安裝後

安裝完成後，依序完成下列設定：

1. [設定永久儲存（PV / PVC）](./persistent-storage.md)：預設的 `emptyDir` 會在 Pod 重啟時清空所有帳號、規則、事件資料與 Audit Log
2. [串接 API Server Audit Log](./audit-webhook.md)：Admission Events 要記錄到 `kubectl apply` 當下被拒絕的請求，必須有 API Server 的 audit log。OpenShift 由安裝程式自動處理

## 升級到 v0.97

從 v0.96 升級依序完成下列步驟。Manifest 沒有變更，也不需要新的權限。Audit Log 的保留期限與 Syslog 轉送在升級後都是關閉的：Audit Log 照舊永久保留，也不會轉送，直到你設定它們。

### 更新 Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.97.1
```

離線安裝的叢集依 [離線安裝](./offline-install.md#升級) 升級。Image 清單除了 K8s Sentinel 自己的標籤以外，與 v0.96.1 相同。

升級後，側邊欄下方顯示 `v0.97.1`。

### 確認管理 Syslog 設定的角色

建立、修改或刪除勾選了 `Audit Log` 的 Syslog 設定，需要 Notifications 的 Manage 與 System 的 View 權限。只有 Notifications 的 Manage 權限的角色無法變更這樣的設定，請求以 HTTP `403` 拒絕。

要由某個角色管理轉送 Audit Log 的設定時，在「**Settings → Roles**」把該角色的 System 設為 View，見 [管理角色](../features/roles-manage.md)。

### 本版的變更

- **Audit Log 可以轉送到 Syslog**：「Settings → Syslog」的設定可以勾選 `Audit Log`，每一筆紀錄以 RFC 5424 的訊息送出，app-name 為 `sentinel-audit`。只有在 TCP 連線終止於 Syslog 接收端本身時才保證送達，見 [Audit Log 的 Syslog 轉送參考](../features/audit-log-syslog-reference.md)
- **Audit Log 的保留期限**：「Settings → Event Retention」多了 **Audit Log** 區塊，天數最小為 180，留空時永久保留。設定之後，比期限更舊的日期立即被移除，見 [設定 Audit Log 的保留期限](../features/event-retention.md#設定-audit-log-的保留期限)
- **Quarantine 的紀錄列出放在 Pod 上的內容**：label、執行的帳號與時間。叢集上的第一次隔離另外記錄它建立的 `sentinel-quarantine` Policy，見 [Quarantine 的紀錄](../features/audit-log.md#quarantine-的紀錄)
- **同時檢查的登入有上限**：一個位址同時只進行一個登入，所有位址合計同時檢查三個密碼。超過時回應 `429` 或帶有 `Retry-After` 的 `503`，這些登入不計入一分鐘 5 次的登入嘗試，見 [登入](../limits-reference.md#登入)
- **清單與單一 Policy 經過閘門**：一個帳號同時只進行一個清單請求，忙碌時回應帶有 `Retry-After` 的 `429` 或 `503`，頁面自行重新讀取兩次，見 [清單](../limits-reference.md#清單)
- **每一條連線的送出緩衝區為 32 KiB**，對方在 30 秒內不接收的寫入會結束連線
- **變更角色的權限內容會結束事件串流**：擁有該角色的每一個帳號的串流立即結束，頁面在約 3 秒後重新開啟
- Audit Log 的檔案中不是紀錄的一行不再使轉送停止
- **Audit Log 的時間範圍以鍵盤輸入**（v0.97.1）：兩個欄位接受 `YYYY/MM/DD HH:mm`，只填日期表示整天，沒有日曆選單，見 [時間範圍](../features/audit-log.md#時間範圍)
- **日期與時間只有一種格式**（v0.97.1）：`2026/12/28 14:07:08`，24 小時制，台北時間，不隨瀏覽器的語言與時區改變。Users 列表的 **Created** 為 `2026/12/28`
- **頁面的文字是英文**（v0.97.1），不隨瀏覽器的語言改變。瀏覽器自己畫出的部分仍然是瀏覽器的語言，例如儲存 CSV 的對話框與右鍵選單
- 資料卷多了兩個檔案：`audit/retention` 與 `audit-forward.json`。兩者與 Audit Log 一樣，只在資料卷是 PersistentVolume 時保留
- 呼叫 API 的程式：清單、單一 Policy 與登入可能回應帶有 `Retry-After` 的 `429` 或 `503`，等待該秒數後再送出。`PUT /api/audit/retention` 的 body 為 `{"days": <天數>}`，`0` 表示永久保留

### 從 v0.95 以前的版本升級

從 v0.95 升級時，在 [更新 Image](#更新-image) 之前完成 [確認資料卷](#確認資料卷)，之後完成 [關閉 Trivy Operator 掃描的版本檢查](#關閉-trivy-operator-掃描的版本檢查)。v0.96 的變更列在 v0.96 文件的「升級到 v0.96」，請以頁面上方的版本選單切換到 v0.96 的文件。

從 v0.95.0 或 v0.95.1 升級，且升級前已經在 Active Directory 登入停用的狀態下清空 Bind account 的安裝，舊的 Bind 密碼仍然存在。升級後在「Settings → Active Directory」再按一次「**Save**」，密碼才會刪除，見 [刪除已儲存的 Bind 密碼](../features/active-directory.md#刪除已儲存的-bind-密碼)。

從 v0.94.23 升級的步驟與從 v0.95 升級相同。從 v0.94.22 以前的版本升級時，必須另外重新套用 `deploy/sentinel.yaml` 並重啟 K8s Sentinel，並完成 v0.94 文件中「升級到 v0.94」列出的項目。請以頁面上方的版本選單切換到 v0.94 的文件。

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

:::caution[重新套用 deploy/sentinel.yaml 會還原 data volume]
套用未修改的 `deploy/sentinel.yaml` 時，`data` volume 會回到 `emptyDir`，也就是一個只有 `admin` / `admin` 帳號的全新 K8s Sentinel。即使 PVC 是以 `kubectl patch` 掛上的也一樣。套用前，請先把檔案中 `data` volume 的 `emptyDir: {}` 改為你的 PVC：

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

曾經**直接修改該檔案**加入的其他設定（固定的 Image 版本、`NodePort`）同樣要帶進新的檔案。以 `kubectl patch` 加上的環境變數（例如 `AUDIT_WEBHOOK_TOKEN`），以及你自行指定的 `clusterIP`，則會保留。
:::

#### 確認資料卷

Audit Log 存放在資料卷，沒有筆數上限，只有在資料卷是 PersistentVolume 時才會保留。

- 使用預設 `emptyDir` 的安裝：Pod 被取代時 Audit Log 就會遺失，包含這一次升級。升級前先依 [設定永久儲存](./persistent-storage.md) 掛載 PersistentVolume
- 已經掛載 PersistentVolume 的安裝：不需要搬移資料，`audit.json` 中的紀錄在第一次啟動時複製到新的檔案。升級前確認資料卷的剩餘空間，剩餘空間少於 64 MiB 時變更會被拒絕（HTTP `507`）

PVC 小於 `10Gi` 時，擴充到 `10Gi`。StorageClass 必須允許擴充（`allowVolumeExpansion: true`）：

```bash
kubectl -n sentinel-system patch pvc sentinel-data \
  -p '{"spec":{"resources":{"requests":{"storage":"10Gi"}}}}'
```

#### 關閉 Trivy Operator 掃描的版本檢查

更新 K8s Sentinel 的 Image 後，Registry 掃描不連線到 `check.trivy.dev`。Trivy Operator 的掃描在執行下列指令之前，每一次掃描仍然會連線到 `check.trivy.dev` 並送出使用資料，見 [Trivy 的對外連線參考](./trivy-network.md)。

1. 確認 Trivy Operator 目前沒有 Trivy 設定檔。下列指令沒有輸出時，繼續下一步：

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   有輸出時不可執行步驟 2，它會取代既有的設定檔。改為在既有設定檔的 `scan:` 底下加入 `skip-version-check: true` 與 `disable-telemetry: true`。

2. 寫入設定：

   ```bash
   kubectl -n sentinel-system patch configmap trivy-operator-trivy-config --type merge \
     -p '{"data":{"trivy.configFile":"scan:\n  skip-version-check: true\n  disable-telemetry: true\n"}}'
   ```

3. 確認設定已生效：

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   輸出兩項設定，值都是 `true`。下一次掃描就不再連線，不需要重啟。

Trivy Operator 位於其他 Namespace 時，把指令中的 `sentinel-system` 換成它的 Namespace。
