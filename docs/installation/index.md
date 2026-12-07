---
id: index
title: 安裝概覽
sidebar_position: 1
---

# 安裝概覽

K8s Sentinel 提供三種安裝方式，可依據使用場景與需求選擇最適合的方法。

## 三種安裝方式比較

| 安裝方式 | 適用場景 | 需求 | 優點 |
|---|---|---|---|
| **Kubernetes Job** | 正式環境 / CI 流程 | kubectl 存取 | 自動化、無需手動操作 |
| **本機腳本 (install.sh)** | 快速試用 / 開發測試 | bash + kubectl | 直觀、步驟可見 |
| **離線安裝** | 叢集無法連上網際網路 | 私有 Registry + kubectl | 叢集端不需要 Helm 與對外連線 |

## 共同前置步驟

無論選擇哪種安裝方式，在開始之前都需要確認環境已滿足下列前置需求：

- Kubernetes 叢集正常運行（版本 1.32+）
- 已安裝並設定好 `kubectl`，且具備叢集管理員權限
- Cilium 已部署至叢集，並啟用 kube-proxy replacement 與 Hubble（參考 [安裝與設定 Cilium](./cilium-install.md)）
- Tetragon 已安裝（參考 [安裝 Tetragon](./tetragon-install.md)）

請先完成 [前置需求](../prerequisites.md) 頁面中的所有確認項目，再繼續進行安裝。

安裝完成後：

- **正式環境請先完成 [設定永久儲存（PV / PVC）](./persistent-storage.md)**：預設的 `emptyDir` 會在 Pod 重啟時清空所有帳號、規則與事件資料
- 三種安裝方式都會一併安裝 Trivy Operator；若只套用 `deploy/sentinel.yaml`，請見 [安裝 Trivy Operator](./trivy-operator.md)
- 若需使用 Admission Events 功能，請另行完成 [串接 API Server Audit Log](./audit-webhook.md) 的設定

## 選擇建議

:::tip[如何選擇安裝方式？]
- **正式環境**建議使用 [Kubernetes Job 安裝](./job-install.md) 方式。Job 在叢集內部執行，確保網路環境一致性，且易於審計與自動化整合。
- **快速試用或開發測試**建議使用 [本機腳本安裝](./script-install.md) 方式。腳本會逐步輸出安裝進度，便於觀察與除錯。
- **叢集無法連上網際網路**時使用 [離線安裝](./offline-install.md)：先把 Image 搬到私有 Registry，再以離線套件安裝。
:::

## 升級到 v0.94

從 v0.93 升級沒有資料移轉，但需要重新套用 `deploy/sentinel.yaml`：v0.94.2 起 ClusterRole 多了兩條唯讀規則（`config.openshift.io` 的 `networks`、`networking.k8s.io` 的 `servicecidrs`），用來在 OpenShift 以及提供 `ServiceCIDR` 物件的叢集上取得 Pod 與 Service 的位址範圍，讓 Network Policy 的 `${PODCIDR}` 與 `${SVCCIDR}` 可以填入。沒有這些 API 的叢集不受影響。從 v0.94.2 或 v0.94.3 升級到 v0.94.4 只需要更新 Image。

- **Network Topology 可以查看過去的連線**，見 [Network Topology](../features/network-topology.md#查看過去的連線)。歷史從升級後開始累積，存放在資料目錄的 `topology-history/`：使用預設的 `emptyDir` 時，Pod 被取代（包含之後的每一次升級）就會遺失，要保留數天的歷史需要 [PersistentVolume](./persistent-storage.md)
- **Templates 分為三種**（Tracing Policy、Admission Policy、Network Policy），頁面名稱由 Policy Templates 改為 Templates，在側邊欄中位於 Quarantine 上方。既有的自訂範本會依 YAML 的 `kind` 自動歸類，不需要調整
- **角色的 Templates 權限改為跟著各種 Policy**：先前 Templates 只屬於 Tracing Policy。升級後，只能查看 Network Policy 或 Admission Policy 的角色也會看到 Templates 頁面（只有它能查看的種類），見 [角色與權限](../features/roles.md)
- Vulnerabilities 的搜尋框可以輸入弱點編號
- **Network Topology 可以依流量方向篩選，並區分內部網路**：新增 **Traffic** 選單與「Settings → Internal Networks」，見 [內部網路](../features/internal-networks.md)。清單預設是空的
- **內建的 DNS Visibility 範本**讓 Cilium 叢集的 Network Topology 顯示 DNS 查詢的名稱，見 [DNS 查詢顯示的內容](../features/network-topology.md#dns-查詢顯示的內容)
- **過去的時間範圍預設不再畫出所有已刪除的 Pod**，只畫出有連線被拒絕的，其餘可以用 View 選單的 `Show deleted pods` 顯示
- 使用預設的 `emptyDir` 時，升級會取代 Pod，帳號、事件、拓撲歷史與 Internal Networks 清單都會重設

重新套用 `deploy/sentinel.yaml` 後請重啟 K8s Sentinel。從 v0.93 以前的版本升級時，另外請確認 Tetragon、Cilium（Hubble Relay）與 Trivy Operator 都已依本章各頁面的方式設定。其他版本的升級說明，請以頁面上方的版本選單切換到該版本的文件。

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

:::caution[重新套用 deploy/sentinel.yaml 會還原檔案中的設定]
若你曾**修改該檔案**來調整 Deployment 或 Service（以 PVC 取代 `emptyDir`、`AUDIT_WEBHOOK_TOKEN`、固定的 Image 版本、`NodePort`），請先把這些修改帶進新的檔案，或套用你自己的副本。

直接套用原始檔案時，資料 volume 會回到 `emptyDir`，也就是一個只有 `admin` / `admin` 帳號的全新 K8s Sentinel，檔案中設定的 audit webhook token 也會消失。以 `kubectl set env` 或 `kubectl patch` 做的修改，以及你自行指定的 `clusterIP`，則會保留。
:::
