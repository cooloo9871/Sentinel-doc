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

## 升級到 v0.98

從 v0.97 升級依序完成下列步驟。Manifest 沒有變更，也不需要新的權限。`directory.json` 與 `users.json` 照原樣讀取。LDAP 登入在升級後是關閉的，直到你設定它。

### 更新 Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.98.0
```

離線安裝的叢集依 [離線安裝](./offline-install.md#升級) 升級。Image 清單除了 K8s Sentinel 自己的標籤以外，與 v0.97.1 相同。

升級後，側邊欄下方顯示 `v0.98.0`。

### 通知 Active Directory 帳號重新登入

升級時，Active Directory 帳號已經開啟的 Session 結束一次，這些使用者必須重新登入。本機帳號的 Session 不受影響。

### 檢查 Active Directory 的群組授權

使用 Active Directory 登入的安裝，在「**Settings → Active Directory**」的 **Group access** 區塊檢查每一列：

- 以 DN 填寫的一列現在只與群組的 DN 比對，只符合那一個群組
- 以名稱填寫的一列仍然符合 Base DN 之下任何 OU 中這個名稱（CN 或 `sAMAccountName`）的每一個群組。把這樣的一列改為群組的 DN，見 [授權一個群組](../features/active-directory-access.md#授權一個群組)
- 沒有群組會符合的一列（不在 Base DN 之下的 DN，或打錯的 DN）在下一次儲存設定時被拒絕。以已儲存的設定登入不受影響。處理方式見 [儲存時群組被拒絕](../features/active-directory-troubleshooting.md#儲存時群組被拒絕)

### 本版的變更

- **以 LDAP 目錄的帳號登入**：在「Settings → LDAP」設定，支援 OpenLDAP、389 Directory Server 與 FreeIPA，加密方式為 LDAPS 或 StartTLS，可以與 Active Directory 同時啟用。角色授予單一帳號或 LDAP 群組，見 [連接 LDAP 目錄](../features/ldap.md)
- **Active Directory 與 LDAP 同時啟用時，一個帳號來自其中一個目錄**，之後一直屬於那個目錄。在兩個目錄中都是帳號的名稱被拒絕，直到管理員在 Users 頁面以名稱加入其中一個，見 [兩個目錄同時啟用](../features/ldap-concepts.md#兩個目錄同時啟用)
- **伺服器變更時必須重新輸入 Bind 密碼**：Server URL 的主機、Port 或加密方式、CA 憑證或憑證名稱與已儲存的不同時，「Test」與「Save」都要求重新輸入，Active Directory 與 LDAP 都是如此。這些項目都沒有變更時，留空的欄位照舊沿用已儲存的密碼
- **儲存目錄的設定會讓該目錄的所有帳號重新登入**，儲存之前的 Session 之後不再有效。帳號被刪除之前的 Session 也是，即使之後建立了同名的帳號
- **Active Directory 的登入名稱以目錄回覆的內容比對**：只差一個外形相似字母（`K` 與 Kelvin 符號、`s` 與長 s）的登入名稱不再被當成另一個帳號。過去以這種寫法登入成另一個帳號的名稱現在被拒絕
- **沒有回應的網域控制站會被放棄**：建立連線的時限是 10 秒，一次登入或一次 Test 的所有請求合計 20 秒
- **因目錄連不上而失敗的登入不計入一分鐘 5 次的登入嘗試**
- **Users 頁面與 Audit Log 顯示 LDAP 標記**，Audit Log 記錄帳號是從哪一個目錄登入的。LDAP 設定的每一次變更都是一筆紀錄，列出每一個變更的欄位在變更前後的值，不含機密
- **Roles 的表單**：New Role、Edit 與 View 中，每一列的三個選項都位於右側的同一欄。System 的頁面多了 LDAP
- **Audit Log 中隔離的時間**以與其他時間相同的格式顯示，`2026/12/28 14:07:08`，台北時間
- 資料卷多了一個檔案：`ldap.json`，存放 LDAP 的設定
- 以名稱授權給帳號的角色在儲存目錄設定後保留。把設定改為指向另一個目錄之後，檢查這些帳號：同一個名稱在另一個目錄中可能是另一個人

本版的已知限制見 [關於 LDAP 登入](../features/ldap-concepts.md#限制)。

### 從 v0.96 升級

從 v0.96 升級時，另外完成 v0.97 文件「升級到 v0.97」中的「確認管理 Syslog 設定的角色」。v0.97 的變更也列在該處，請以頁面上方的版本選單切換到 v0.97 的文件。

### 從 v0.95 以前的版本升級

從 v0.95 升級時，在 [更新 Image](#更新-image) 之前完成 [確認資料卷](#確認資料卷)，之後完成上一節的項目與 [關閉 Trivy Operator 掃描的版本檢查](#關閉-trivy-operator-掃描的版本檢查)。v0.96 的變更列在 v0.96 文件的「升級到 v0.96」，請以頁面上方的版本選單切換到 v0.96 的文件。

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
