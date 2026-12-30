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

## 升級到 v0.100

從 v0.99.0 升級只需要更換 Image。`deploy/sentinel.yaml` 與其他 manifest 與 v0.99.0 相同：沒有新的權限，沒有新的設定，不需要重新套用任何檔案。

從 v0.98.0 以前的版本升級時，先完成 v0.99 文件「升級到 v0.99」的全部步驟（Audit Webhook 的 Token，以及重新套用 `deploy/sentinel.yaml`），再執行本節的步驟。請以頁面上方的版本選單切換到 v0.99 的文件。

### 步驟一：更換 K8s Sentinel 的 Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.100.0
kubectl -n sentinel-system rollout status deployment/sentinel
```

離線安裝的叢集改為依 [離線安裝](./offline-install.md#升級) 升級，本版離線套件的 `install.sh` 會完成本節的全部步驟。

manifest 中的 Image 標籤是 `latest` 的安裝（[Kubernetes Job 安裝](./job-install.md)），在 `latest` 指向本版之後重啟 Pod 才會更換。重新執行 `deploy/install.sh` 或安裝 Job 不會重啟 Pod，因為 manifest 沒有變更：

```bash
kubectl -n sentinel-system rollout restart deployment/sentinel
```

### 步驟二：更換 flow agent 與 audit forwarder 的 Image

[沒有 Cilium 的叢集](./without-cilium.md) 的 flow agent 與 OpenShift 的 audit forwarder 也使用 K8s Sentinel 的 Image。在 K8s Sentinel 升級完成之後更換。叢集沒有這些 DaemonSet 時略過這個步驟。

沒有 Cilium 的叢集：

```bash
kubectl -n sentinel-system set image daemonset/sentinel-flow-agent drop-causes=ghcr.io/cooloo9871/sentinel:v0.100.0
```

OpenShift：

```bash
kubectl -n sentinel-system set image daemonset/sentinel-audit-forwarder forwarder=ghcr.io/cooloo9871/sentinel:v0.100.0
```

### 步驟三：確認升級結果

1. 側邊欄下方顯示 `v0.100.0`。
2. 進入「**Cluster → Event Sources**」：
   - **Tetragon agents** 區塊的每一張卡片顯示 `Healthy`
   - **API Server** 區塊的每一張卡片顯示 **Receiving**。K8s Sentinel 啟動後 2 分鐘內，各台 API Server 的卡片可能是灰色的 **Nothing Received**。2 分鐘後有卡片為紅色時，那一台 control plane 節點沒有送出 audit log，依 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md#某一台-api-server-顯示-stopped-或紅色的-nothing-received) 處理
3. 「**Events → Security Events**」的列表不會因為這次更新而多出 `not recorded` 列。資料存放在 [永久儲存](./persistent-storage.md) 時，K8s Sentinel 的一次更新在每一個節點留下不到一秒沒有被記錄的時間，而不到一秒的一段不列出。見 [沒有被記錄的時間](../features/notifications.md#沒有被記錄的時間)。

升級後第一次列出各台 API Server 時，先前沒有設定 Audit Webhook 的 control plane 節點會以紅色顯示。這不是升級造成的：v0.99 在這種叢集上顯示 **Receiving**，而那一台 API Server 拒絕的請求一直沒有出現在 Admission Events。

### 資料與降版

| 項目 | 內容 |
|---|---|
| 資料轉換 | 不需要。既有的檔案格式沒有變更 |
| 新的檔案 | 資料目錄中的 `unrecorded.json`，保存沒有被記錄的時間 |
| 降回 v0.99.0 | 同樣只需要更換 Image。v0.99.0 可以讀取本版寫入的所有資料，並忽略 `unrecorded.json` |
| 降版後被保留的 Pod | 維持隔離，可以在 v0.99.0 解除隔離 |
| 降版後沒有被記錄的時間 | v0.99.0 自己的重啟不在任何一段中，降版時仍在持續的一段會維持到本版再次執行為止 |

### 更新呼叫 API 的程式

既有的呼叫不需要修改。新增與變更的內容：

| API | 變更 |
|---|---|
| `POST /api/quarantine` | 接受 `"keep": true`，此時回應 `200` 與 `{"kept": true}`，或 `{"kept": false, "notKept": "<原因>"}`。沒有這個欄位時不保留，回應 `204`，與先前相同。帶有 `"only": "keep"` 時保留一個已經被隔離的 Pod，不會隔離任何 Pod |
| `GET /api/quarantine` | 每一個 Pod 帶有 `kept` 與 `deployment` |
| `GET /api/quarantine/{namespace}/{pod}` | 新增。回應這個 Pod 是否可以保留 |
| `GET /api/security-events/unrecorded` | 新增。回應沒有被記錄的時間 |
| `GET /api/ingestion/health` | 逐台列出 API Server 時，每一台是一個 kind 為 `audit-apiserver` 的來源，取代單一的 `audit-webhook` 來源 |

完整的說明見 [Quarantine 參考](../features/quarantine-reference.md#api)。儲存的值與 API 中的來源仍然是 `audit`。

### 本版的變更

- **Tetragon agent 重啟後立即重新讀取**：K8s Sentinel 監看 agent 的 Pod，新的、被取代的或重啟的 agent 一開始執行就連線，結束的串流立即重新連線。v0.99.0 需要 2 到 27 秒
- **顯示沒有被記錄的時間**：Security Events 以一列顯示某個節點的 agent 沒有被讀取的每一段時間，Event Sources 的 agent 卡片顯示 **Not recorded**，串流中斷時顯示 **Reconnecting**（原本是 Stream Down），見 [沒有被記錄的時間](../features/notifications.md#沒有被記錄的時間)
- **Quarantine 可以在 rollout 之後保留 Pod**：確認對話框的「**Keep through rollouts**」把 Deployment 的 Pod 從 Deployment 移出。Quarantine 列表有 **Kept** 欄位與「**Keep**」，見 [保留被隔離的 Pod](../features/quarantine.md#保留被隔離的-pod)
- **Event Sources 逐台列出 API Server**：有多台 control plane 節點的叢集，每一台送出 audit log 的 API Server 有自己的卡片。2 分鐘沒有送出的那一台以紅色顯示，Dashboard 的卡片與 banner 列出它的節點，見 [各台 API Server 的卡片](./audit-webhook-reference.md#各台-api-server-的卡片)
- **Admission 事件的來源稱為 API Server**：原本稱為 Audit log，與「Settings → Audit Log」相同。變更的位置是 Admission Events 的來源過濾器與每一列的來源、Event Sources 的區塊標題，以及 Dashboard 的卡片與 banner。Audit Log 現在只代表 K8s Sentinel 自己的操作紀錄
- **「Settings → Active Directory / LDAP」的開關顯示為 Enable**
- **沒有事件的 Admission Events 頁面顯示 `No admission events yet`**，不再顯示設定說明與 webhook 的位址。audit log 沒有送達時，頁面連結到 Event Sources，見 [沒有事件時](../features/admission-events.md#沒有事件時)

修正的問題：

- 三台 control plane 節點中只有一台設定 Audit Webhook 時，另外兩台 API Server 拒絕的請求沒有出現在 Admission Events，而 Event Sources 顯示 **Receiving**。現在每一台 API Server 有自己的卡片
- 沒有被關閉就中斷的 agent 連線（節點斷電、網路丟棄封包）顯示為 Connected。現在約 25 秒內發現並重新連線。行程被暫停而節點仍然回應的 agent，約 6 分鐘後發現
- 沒有事件的 Admission Events 頁面顯示了 v0.99.0 會拒絕的 webhook 位址

### 重新套用 deploy/sentinel.yaml 的注意事項

本版的升級不需要重新套用 `deploy/sentinel.yaml`。套用它不會造成問題，但會把檔案中的內容還原到叢集上。

:::caution[重新套用 deploy/sentinel.yaml 會還原 data volume]
套用未修改的 `deploy/sentinel.yaml` 時，`data` volume 會回到 `emptyDir`，也就是一個只有 `admin` / `admin` 帳號的全新 K8s Sentinel。即使 PVC 是以 `kubectl patch` 掛上的也一樣。套用前，請先把檔案中 `data` volume 的 `emptyDir: {}` 改為你的 PVC：

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

曾經**直接修改該檔案**加入的其他設定（固定的 Image 版本、`NodePort`）同樣要帶進新的檔案。以 `kubectl patch` 或 `kubectl set env` 加上的環境變數，以及你自行指定的 `clusterIP`，則會保留。
:::
