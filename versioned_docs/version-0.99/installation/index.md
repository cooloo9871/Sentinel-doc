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
2. [串接 API Server Audit Log](./audit-webhook.md)：Admission Events 要記錄到 `kubectl apply` 當下被拒絕的請求，必須有 API Server 的 audit log。OpenShift 由安裝程式自動處理。只以 `kubectl apply -f deploy/sentinel.yaml` 安裝的 K8s Sentinel 沒有 Audit Webhook 的 Token，在該頁的步驟一建立

## 升級到 v0.99

從 v0.98 升級依序完成下列步驟。順序是：先設定 Token，再升級 K8s Sentinel，最後升級 flow agent。

本版必須重新套用 `deploy/sentinel.yaml`，只更新 Image 不夠。新的 manifest 帶有新的資源限制（2 CPU、512Mi）與 Token Secret 的掛載。沒有這個掛載時，K8s Sentinel 沒有 Token，會拒絕所有的 audit log。

資料不需要轉換。事件檔案的格式沒有變更。

### 步驟一：設定 Audit Webhook 的 Token

本版的 Audit Webhook 只接受帶有 Token 的請求。依叢集的情況決定要做的事：

| 叢集的情況 | 升級前要做的事 |
|---|---|
| 從未設定 Audit Webhook | 不需要 |
| OpenShift | 不需要。audit forwarder 使用憑證，不使用 Token |
| API Server 已經送出 Token，Token 存放在 Secret `sentinel-audit-webhook`，由環境變數 `AUDIT_WEBHOOK_TOKEN` 讀取（v0.98 文件的設定方式） | 不需要。新的 manifest 掛載同一個 Secret |
| API Server 已經送出 Token，Token 是直接寫在你的 `deploy/sentinel.yaml` 中的值，或來自另一個名稱的 Secret | 把 Token 放進 Secret `sentinel-audit-webhook`，見下方 |
| API Server 把 audit log 送到 K8s Sentinel，但沒有 Token | 完成下方「沒有 Token 的叢集」的步驟 |

**Token 寫在 manifest 中或來自另一個 Secret 的叢集**，在升級前把同一個值放進 Secret。否則套用新的 manifest 後變數被移除，audit log 會被拒絕：

```bash
kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
  --from-literal=token='<AUDIT_WEBHOOK_TOKEN 的值>'
```

**沒有 Token 的叢集**，在升級前依序完成下列步驟，升級前後都不會漏掉任何 audit log。舊版也接受以 Token 結尾的 URL：

1. 在舊版仍在執行時建立 Secret。指令回覆 `already exists` 時，Secret 已經存在，繼續下一步：

   ```bash
   kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
     --from-literal=token="$(openssl rand -hex 24)"
   ```

2. 讀出 Token：

   ```bash
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

3. 在每一台 control plane 節點上，把 Token 加在 `/etc/kubernetes/audit-webhook.yaml` 中 `server` URL 的最後面，成為 `…/api/admission-events/webhook/<token>`，並 [重啟 API Server](./audit-webhook.md#重啟-api-server)。

先升級了 K8s Sentinel 的叢集，現在完成這三個步驟。在那之前 API Server 送出的 audit log 沒有被記錄，Admission Events 只有會產生 Warning Event 的違規，API Server 也會把每一筆送不出去的 audit 事件寫入自己的 log。

### 步驟二：重新套用 deploy/sentinel.yaml

離線安裝的叢集依 [離線安裝](./offline-install.md#升級) 升級，它的 `install.sh` 會依正確的順序套用 manifest，並保留既有的 Token。其他叢集執行下列步驟。

1. 取得 v0.99.0 的 manifest，並把 Image 固定為這個版本：

   ```bash
   git clone https://github.com/cooloo9871/K8s_Sentinel.git
   cd K8s_Sentinel
   git checkout v0.99.0
   sed -i 's|ghcr.io/cooloo9871/sentinel:latest|ghcr.io/cooloo9871/sentinel:v0.99.0|' deploy/sentinel.yaml
   ```

2. 把你對 Deployment 與 Service 的修改帶進這個檔案。套用未修改的檔案會把這些設定還原為檔案中的內容：

   - `data` volume 的 PersistentVolumeClaim，見下方的 [注意事項](#重新套用-deploysentinelyaml-的注意事項)。沒有帶進去時，K8s Sentinel 會回到只有 `admin` / `admin` 帳號的空白狀態
   - `NodePort` 等 Service 的修改

3. 套用：

   ```bash
   kubectl apply -f deploy/sentinel.yaml
   kubectl -n sentinel-system rollout status deployment/sentinel
   ```

### 步驟三：升級 flow agent

只有 [沒有 Cilium 的叢集](./without-cilium.md) 需要這個步驟。在 K8s Sentinel 升級完成之後套用：

```bash
kubectl apply -f deploy/flow-agent.yaml
kubectl -n sentinel-system rollout status daemonset/sentinel-flow-agent
```

順序不可以相反。新的 flow agent 把資料送到舊的 K8s Sentinel 時，部分經過位址轉換的連線會被記錄成被允許的流量。

### 步驟四：確認升級結果

1. 側邊欄下方顯示 `v0.99.0`。
2. 資源限制是新的值：

   ```bash
   kubectl -n sentinel-system get deployment sentinel \
     -o jsonpath='{.spec.template.spec.containers[0].resources.limits}'
   ```

   輸出 `{"cpu":"2","memory":"512Mi"}`。

3. 已經設定 Audit Webhook 的叢集，進入「**Cluster → Event Sources**」，**Audit log** 區塊的 **API server** 卡片顯示 **Receiving**。顯示 **Refused** 時，依 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md#refused) 處理。

### 更新呼叫 API 的程式

| API | 變更 |
|---|---|
| `PUT /api/settings/directory`、`PUT /api/settings/ldap` 與兩者的 `/test` | 授權整個叢集的群組必須帶有 `"wholeCluster": true`。只有空的或省略的 `namespaces` 會以 `400` 拒絕。`GET` 會回傳這個欄位。已儲存的設定不需要手動修改 |
| `PUT /api/admission-events/retention` | 接受 `maxWarnings` 與 `maxCriticals`。仍然接受舊的 `maxEvents`，當作兩者的值。`GET` 回傳這兩個數字，不再回傳 `maxEvents` |
| `GET /api/policies` | Policy 在各節點 Tetragon 上的狀態還不知道時，紀錄帶有 `pending: true` |

### 本版的變更

- **從流量建立 Network Policy**：Network Policy 列表的「**+ From Traffic**」依 Network Topology 的歷史為一個工作負載提出一個 Policy，只在使用 Cilium 與 Hubble 的叢集提供，見 [從流量建立 Network Policy](../features/network-policy-from-traffic.md)
- **Audit Webhook 必須有 Token**：沒有 Token 的請求被拒絕，見 [串接 API Server Audit Log](./audit-webhook.md)
- **Event Sources 顯示 audit log 是否送達**：**Receiving**、**Refused**、**Stopped** 或 **Nothing Received**，見 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md)
- **K8s Sentinel 忙碌時不再遺失 Security Events**，有事件遺失時，Security Events 與 Admission Events 頁面會顯示一行說明，見 [Security Events 遺失的事件](../features/notifications.md#遺失的事件) 與 [沒有完整讀取的 audit 請求](../features/admission-events.md#沒有完整讀取的-audit-請求)
- **Alerts 與 Syslog 收到每一筆被記錄的事件**：每一個 webhook 與每一個 Syslog 目的地有自己的佇列，其中一個變慢或離線不會影響其他的
- **事件中的長文字會被截斷**：Admission 的訊息為 5,120 bytes，執行檔、參數與檔案路徑為 4,096 bytes，結尾標示 `… [truncated]`
- **Admission Events 的保留筆數分成兩個數字**：Warning 與 Critical 各自計算，見 [Event Retention 參考](../features/event-retention-reference.md#admission-events)。原本設定的一個數字會成為兩者的值，保留的事件不會被移除
- **K8s Sentinel 的資源限制為 2 CPU 與 512Mi**，requests 維持 200m 與 128Mi，見 [前置需求](../prerequisites.md#k8s-sentinel-的資源)
- **Active Directory 與 LDAP 的設定合併為一個頁面**「Settings → Active Directory / LDAP」，各有一個分頁。**Get from server** 取得伺服器出示的憑證，**Group access** 的 Namespace 改為勾選，見 [連接 Active Directory](../features/active-directory.md) 與 [連接 LDAP 目錄](../features/ldap.md)
- **沒有 Cilium 的叢集**：flow agent 記錄經由 Service 連到其他節點上 Pod 的連線（Calico IP-in-IP）、連到 API Server 與 host network Pod 的 Service 的連線，每個節點每秒可以處理約 1000 條新連線。被 Policy 丟棄、被拒絕的連線不再被記錄成被允許，見 [沒有 Cilium 的叢集](./without-cilium.md)
- **Tracing Policy 列表在儲存後立即顯示**，頁面自行重新讀取，**Not active** 的標示不需要重新整理就會出現，見 [Not active](../features/tracing-policy.md#not-active)
- **K8s Sentinel 正常停止或重啟時，保留已經收到的 Security Events**

### 降回 v0.98 再升級時的 Admission Events 保留筆數

v0.98 保存一個數字，本版保存兩個。降回 v0.98 時，它把兩個數字相加讀取。再升級時，這個總和成為兩者的值，每一個最多 5000。例如 800 在升級後是 800 與 800，降回 v0.98 後是 1600，再升級後是 1600 與 1600。事件不會因此遺失，數字比原本設定的大。

### 從 v0.97 升級

從 v0.97 升級時，另外完成 v0.98 文件「升級到 v0.98」中的「通知 Active Directory 帳號重新登入」與「檢查 Active Directory 的群組授權」。v0.98 的變更也列在該處，請以頁面上方的版本選單切換到 v0.98 的文件。

### 從 v0.96 升級

從 v0.96 升級時，另外完成上一節的項目，以及 v0.97 文件「升級到 v0.97」中的「確認管理 Syslog 設定的角色」。v0.97 的變更也列在該處，請以頁面上方的版本選單切換到 v0.97 的文件。

### 從 v0.95 以前的版本升級

從 v0.95 升級時，在 [步驟二](#步驟二重新套用-deploysentinelyaml) 之前完成 [確認資料卷](#確認資料卷)，之後完成前兩節的項目與 [關閉 Trivy Operator 掃描的版本檢查](#關閉-trivy-operator-掃描的版本檢查)。v0.96 的變更列在 v0.96 文件的「升級到 v0.96」，請以頁面上方的版本選單切換到 v0.96 的文件。

從 v0.95.0 或 v0.95.1 升級，且升級前已經在 Active Directory 登入停用的狀態下清空 Bind account 的安裝，舊的 Bind 密碼仍然存在。升級後在「Settings → Active Directory / LDAP」的 Active Directory 分頁再按一次「**Save**」，密碼才會刪除，見 [刪除已儲存的 Bind 密碼](../features/active-directory.md#刪除已儲存的-bind-密碼)。

從 v0.94.23 升級的步驟與從 v0.95 升級相同。從 v0.94.22 以前的版本升級時，必須另外重新套用 `deploy/sentinel.yaml` 並重啟 K8s Sentinel，並完成 v0.94 文件中「升級到 v0.94」列出的項目。請以頁面上方的版本選單切換到 v0.94 的文件。

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

#### 重新套用 deploy/sentinel.yaml 的注意事項

:::caution[重新套用 deploy/sentinel.yaml 會還原 data volume]
套用未修改的 `deploy/sentinel.yaml` 時，`data` volume 會回到 `emptyDir`，也就是一個只有 `admin` / `admin` 帳號的全新 K8s Sentinel。即使 PVC 是以 `kubectl patch` 掛上的也一樣。套用前，請先把檔案中 `data` volume 的 `emptyDir: {}` 改為你的 PVC：

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

曾經**直接修改該檔案**加入的其他設定（固定的 Image 版本、`NodePort`）同樣要帶進新的檔案。以 `kubectl patch` 或 `kubectl set env` 加上的環境變數，以及你自行指定的 `clusterIP`，則會保留。寫在檔案中的 `AUDIT_WEBHOOK_TOKEN` 會從 Deployment 移除，見 [步驟一](#步驟一設定-audit-webhook-的-token)。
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
