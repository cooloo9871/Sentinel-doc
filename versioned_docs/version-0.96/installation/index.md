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

## 升級到 v0.96

從 v0.95 升級依序完成下列步驟。Manifest 沒有變更，也不需要新的權限。

### 確認資料卷

Audit Log 存放在資料卷，沒有筆數上限，只有在資料卷是 PersistentVolume 時才會保留。

- 使用預設 `emptyDir` 的安裝：Pod 被取代時 Audit Log 就會遺失，包含這一次升級。升級前先依 [設定永久儲存](./persistent-storage.md) 掛載 PersistentVolume
- 已經掛載 PersistentVolume 的安裝：不需要搬移資料，`audit.json` 中的紀錄在第一次啟動時複製到新的檔案。升級前確認資料卷的剩餘空間，剩餘空間少於 64 MiB 時變更會被拒絕（HTTP `507`）

PVC 小於 `10Gi` 時，擴充到 `10Gi`。StorageClass 必須允許擴充（`allowVolumeExpansion: true`）：

```bash
kubectl -n sentinel-system patch pvc sentinel-data \
  -p '{"spec":{"resources":{"requests":{"storage":"10Gi"}}}}'
```

### 更新 Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.96.1
```

離線安裝的叢集依 [離線安裝](./offline-install.md#升級) 升級。Image 清單除了 K8s Sentinel 自己的標籤以外，與 v0.95.6 相同。

升級後，「**Settings → Audit Log**」右上方顯示紀錄佔用的大小與資料卷的剩餘空間。

### 關閉 Trivy Operator 掃描的版本檢查

更新 K8s Sentinel 的 Image 後，Registry 掃描不再連線到 `check.trivy.dev`。Trivy Operator 的掃描在執行下列指令之前，每一次掃描仍然會連線到 `check.trivy.dev` 並送出使用資料，見 [Trivy 的對外連線參考](./trivy-network.md)。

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

### 本版的變更

- **Audit Log 記錄變更的內容**：每一筆紀錄包含來源位址、物件的種類與名稱，以及每一個欄位變更前後的值。頁面多了搜尋、篩選與紀錄的明細，「**Export CSV**」改為每一個變更的欄位一列，見 [Audit Log 參考](../features/audit-log.md)
- **機密不寫入 Audit Log**：存放認證資訊的欄位只記錄它被變更，不記錄值
- **Audit Log 沒有筆數上限**：原本的上限是 5,000 筆。紀錄改為資料目錄 `audit/` 底下每天一個檔案，K8s Sentinel 不會刪除紀錄
- **資料卷已滿時拒絕變更**：剩餘空間少於 64 MiB 時，變更以 HTTP `507` 拒絕，見 [請求限制與狀態碼參考](../limits-reference.md#資料卷已滿)
- **請求、連線與事件串流有上限**，超過時回應 `408`、`413`、`429` 或 `503`，見 [請求限制與狀態碼參考](../limits-reference.md)
- **事件串流隨 session 結束**：帳號被刪除、登出、密碼被設定，或角色、Namespace 被變更時，開啟中的即時串流立即結束。v0.95 以前的版本中，已開啟的串流會繼續收到事件，直到頁面關閉
- **Trivy 不再連線到 `check.trivy.dev`**，見 [Trivy 的對外連線參考](./trivy-network.md)
- Active Directory 帳號的登出記錄為登出
- 篩選選單的清單比視窗長時可以捲動
- 呼叫 API 的程式：`GET /api/audit` 改為以 cursor 分頁，不再包含各筆紀錄變更的內容。`GET /api/audit?id=` 傳回一筆紀錄的變更內容，`GET /api/audit/export` 以串流傳回 CSV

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
