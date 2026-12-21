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

## 升級到 v0.94

從 v0.93 升級沒有資料移轉，但需要重新套用 `deploy/sentinel.yaml`：v0.94.2 起 ClusterRole 多了兩條唯讀規則（`config.openshift.io` 的 `networks`、`networking.k8s.io` 的 `servicecidrs`），用來在 OpenShift 以及提供 `ServiceCIDR` 物件的叢集上取得 Pod 與 Service 的位址範圍，讓 Network Policy 的 `${PODCIDR}` 與 `${SVCCIDR}` 可以填入。沒有這些 API 的叢集不受影響。從 v0.94.2 以後的版本升級到 v0.94.23 時更新 Image，並完成下列三項：

- **重新套用 `deploy/sentinel.yaml` 的 ClusterRole**：v0.94.22 起它授予 `cilium.io` 的 `ciliumendpoints`（`get`），用來顯示隔離是否已經生效。沒有重新套用時隔離照常運作，但 Quarantine 不顯示 Status，見 [隔離狀態](../features/quarantine.md#隔離狀態)
- **關閉 Tetragon 的事件 log**：v0.94.15 之前安裝的 Tetragon 必須依 [關閉既有 Tetragon 的事件 log](./tetragon-install.md#關閉既有-tetragon-的事件-log) 升級，否則監看 `/var/log` 的 Tracing Policy 會讓 Tetragon 丟棄真正的事件
- **OpenShift 重新套用 `deploy/audit-forwarder.yaml`**：v0.94.16 起它會把節點名稱傳給每個 forwarder Pod。沒有重新套用時，Event Sources 會以 Pod 名稱顯示 forwarder

Network Topology 要顯示是哪一條 Policy 拒絕了連線，需要 Hubble 的 Policy correlation（`hubble.networkPolicyCorrelation.enabled`）。Cilium 1.18 起預設開啟，不需要另外設定，確認方式見 [安裝與設定 Cilium](./cilium-install.md)。

- **Network Topology 可以查看過去的連線**，見 [Network Topology](../features/network-topology.md#查看過去的連線)。歷史從升級後開始累積，存放在資料目錄的 `topology-history/`：使用預設的 `emptyDir` 時，Pod 被取代（包含之後的每一次升級）就會遺失，要保留數天的歷史需要 [PersistentVolume](./persistent-storage.md)
- **Templates 分為三種**（Tracing Policy、Admission Policy、Network Policy），頁面名稱由 Policy Templates 改為 Templates，在側邊欄中位於 Quarantine 上方。既有的自訂範本會依 YAML 的 `kind` 自動歸類，不需要調整
- **角色的 Templates 權限改為跟著各種 Policy**：先前 Templates 只屬於 Tracing Policy。升級後，只能查看 Network Policy 或 Admission Policy 的角色也會看到 Templates 頁面（只有它能查看的種類），見 [角色與權限](../features/roles.md)
- Vulnerabilities 的搜尋框可以輸入弱點編號
- **Network Topology 可以依流量方向篩選，並區分內部網路**：新增 **Traffic** 選單與「Settings → Internal Networks」，見 [內部網路](../features/internal-networks.md)。清單預設是空的
- **內建的 DNS Visibility 範本**讓 Cilium 叢集的 Network Topology 顯示 DNS 查詢的名稱，見 [DNS 查詢顯示的內容](../features/network-topology.md#dns-查詢顯示的內容)
- **過去的時間範圍預設不再畫出所有已刪除的 Pod**，只畫出有連線被拒絕的，其餘可以用 View 選單的 `Show deleted and completed pods` 顯示。執行結束但還沒被刪除的 Pod 以 **Completed** 標示
- **Overview 的第一張卡片由 Tetragon Agents 改為 Event Sources**，計算所有正在送出資料的來源，見 [Dashboard 總覽](../features/dashboard.md#統計卡片總覽)
- **連線詳情的 Port 帶有協定**（例如 `53/UDP`）。v0.94.12 之前記錄的拓撲歷史只有 Port 號碼
- **沒有人回應的連線在 Cilium 叢集上也不再畫出來**，見 [查看網路拓撲圖](../features/network-topology.md#查看網路拓撲圖)
- **Vulnerabilities 會顯示 Image 掃描失敗的原因**。Trivy Operator 不在 `sentinel-system` 的叢集必須另外授權，見 [Trivy Operator 位於其他 Namespace](./trivy-operator.md#trivy-operator-位於其他-namespace)
- **Registry 的類型會被檢查**：儲存或測試 Registry 時，類型與 Registry 實際的產品不符會被拒絕。既有的 Registry 若類型填錯，下次儲存時必須改為正確的類型，見 [Registry 掃描](../features/registry-scanning.md)
- **Event Sources 顯示遺失的事件**：各來源遺失的數量與時間，以及 OpenShift 上各節點的 Audit log，見 [遺失的事件](../features/namespace-view.md#遺失的事件)
- **Alerts 與 Syslog 顯示沒有送達的訊息數量**（**N not delivered**）
- **Monitor All File Access 範本排除 Tetragon 自己的寫入**。以舊範本建立的 Policy 必須加上排除條件或重新建立，見 [Records Tetragon's own log](../features/tracing-policy.md#records-tetragons-own-log)
- **K8s Sentinel 會讀取容器的記憶體上限**，並把 Go runtime 的記憶體上限設為它的九成。只有要覆蓋這個值時才設定環境變數 `GOMEMLIMIT`
- **Admission Policy 新增五種規則類型**（Capabilities、Read-only Filesystem and Seccomp、Host Ports、Service Account、Service Exposure），見 [Admission Policy](../features/admission-policy.md#支援的規則類型)。既有的 Policy 不受影響
- **Admission Policy 的表單不再接受填寫不完整或彼此矛盾的規則**，Binding 的 **Deny** 與 **Warn** 不能同時選取。先前以 Resource Limits 只要求 CPU 卻帶有 Memory 上限（或相反）建立的 Policy 繼續生效，點擊 `Edit` 時以 YAML 編輯器開啟
- **Alerts 與 Syslog 的規則會由伺服器檢查**：至少要有一個事件類型與一個嚴重性，Webhook URL 與 Syslog 的 Host、Port、Protocol 必須有效。先前儲存、但不符合條件的規則必須先編輯補齊，才能啟用或停用，見 [告警通知](../features/alerts.md) 與 [Syslog 轉送](../features/syslog.md)
- **仍被 Binding 使用的 Admission Policy 不能刪除**，必須先刪除 Binding
- **沒有條件的 Tracing Policy 不能切換為 Protect**，見 [執行模式切換](../features/execution-mode.md)
- **每個帳號都可以從頁面右上角變更自己的密碼**，見 [使用者管理](../features/users.md#變更自己的密碼)
- **自訂範本可以修改名稱、標籤與說明**，見 [修改自訂範本](../features/templates.md#修改自訂範本)
- **Hubble Relay 連不到的節點會被列出**：顯示在 Dashboard、Event Sources 與 Network Topology。節點有防火牆時必須開放 TCP 4244，見 [開放節點之間的 Port](./cilium-install.md#開放節點之間的-port)
- **Quarantine 顯示隔離是否已經生效**（Isolating、Isolated、Not isolated）
- **可以經由 Rancher 或 Kubernetes API Server 的 service proxy 開啟 K8s Sentinel**，登入失敗的訊息會說明原因，見 [登入 K8s Sentinel](../login.md)
- **Pod 連往叢集外部的連線在 Network Topology 只畫一次**，不再從節點重複畫出
- 使用預設的 `emptyDir` 時，升級會取代 Pod，帳號、事件、拓撲歷史與 Internal Networks 清單都會重設

重新套用 `deploy/sentinel.yaml` 後請重啟 K8s Sentinel。從 v0.93 以前的版本升級時，另外請確認 Tetragon、Cilium（Hubble Relay）與 Trivy Operator 都已依本章各頁面的方式設定。其他版本的升級說明，請以頁面上方的版本選單切換到該版本的文件。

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
