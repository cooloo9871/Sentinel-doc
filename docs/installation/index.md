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

1. [設定永久儲存（PV / PVC）](./persistent-storage.md)：預設的 `emptyDir` 會在 Pod 重啟時清空所有帳號、規則與事件資料
2. [串接 API Server Audit Log](./audit-webhook.md)：Admission Events 要記錄到 `kubectl apply` 當下被拒絕的請求，必須有 API Server 的 audit log。OpenShift 由安裝程式自動處理

## 升級到 v0.95

從 v0.94.23 升級只需要更新 K8s Sentinel 的 Image。沒有資料移轉，manifest 沒有變更，也沒有新增 Image 或 Pod：

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.95.6
```

離線安裝的叢集依 [離線安裝](./offline-install.md#升級) 升級。Image 清單除了 K8s Sentinel 自己的標籤以外，與 v0.94.23 相同。

從 v0.95.0 或 v0.95.1 升級，且升級前已經在 Active Directory 登入停用的狀態下清空 Bind account 的安裝，舊的 Bind 密碼仍然存在。升級後在「Settings → Active Directory」再按一次「**Save**」，密碼才會刪除，見 [刪除已儲存的 Bind 密碼](../features/active-directory.md#刪除已儲存的-bind-密碼)。

本版的變更：

- **可以用 Active Directory 帳號登入**。這項功能在「Settings → Active Directory」完成設定之前是關閉的，見 [連接 Active Directory](../features/active-directory.md)。K8s Sentinel 的 Pod 必須能連到網域控制站的 TCP 636
- **Users 頁面與 Audit Log 會標示來自 Active Directory 的帳號**，Audit Log 匯出的 CSV 多了 `Account` 欄，見 [Users 頁面參考](../features/users-reference.md) 與 [Audit Log 參考](../features/audit-log.md)
- **側邊欄的 Notifications 群組改名為 Events**，包含 Security Events 與 Admission Events。Audit Log 移到 Settings，排在 Active Directory 之後。各頁面的網址不變。角色的權限範圍 Notifications（Alerts、Syslog）名稱不變，見 [角色與權限](../features/roles.md)
- **Settings 的七個頁面改為相同的版面**：列表是表格，表單是一張卡片，儲存的按鈕在右下方。Users、Alerts 與 Syslog 的列表原本是卡片。各頁面的功能、網址與權限不變
- **Event Retention 改為一個頁面與一個 Save**，原本是三個標籤頁各有一個 Save，見 [設定事件保留](../features/event-retention.md)
- **Network Topology 顯示 Pod 所屬的 workload**。節點上是 workload 的名稱，Pod Detail 多了 **Workload** 欄位，每一張 Exposure 卡片依序列出入口、路由物件、Service 與 workload，原本標為 Backend 的那一層改稱 Service。搜尋框可以用 workload 與 Service 的名稱找到 Pod，見 [Network Topology 參考](../features/network-topology-reference.md)。讀取 `GET /api/network-topology` 的程式：`exposures[].hops[]` 中 Service 那一層的 `kind` 由 `Backend` 改為 `Service`，Pod 節點多了 `workload` 與 `services`
- **Active Directory 群組對應到的角色不能刪除**，見 [角色與權限參考](../features/roles.md#角色的規則)
- Active Directory 的設定存放在資料目錄的 `directory.json`。使用預設的 `emptyDir` 時，Pod 被取代（包含之後的每一次升級）就會遺失，保留它需要 [PersistentVolume](./persistent-storage.md)
- 使用預設的 `emptyDir` 時，升級會取代 Pod，帳號、事件、拓撲歷史與 Internal Networks 清單都會重設

從 v0.94.22 以前的版本升級時，必須另外重新套用 `deploy/sentinel.yaml` 並重啟 K8s Sentinel，並完成 v0.94 文件中「升級到 v0.94」列出的項目。請以頁面上方的版本選單切換到 v0.94 的文件。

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
