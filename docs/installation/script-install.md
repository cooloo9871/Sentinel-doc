---
id: script-install
title: 本機腳本安裝
sidebar_position: 3
---

# 本機腳本安裝

`deploy/install.sh` 在本機執行，以本機的 `kubectl` 與 Helm 把 K8s Sentinel、Tetragon 與 Trivy Operator 安裝到叢集。它安裝的是本機 clone 下來的 manifest，因此用於安裝指定版本或修改過的 manifest。

:::note[前置需求]
- 本機有 `bash`、`git` 與 `kubectl`，且 `kubectl` 具備叢集管理員權限
- 本機與叢集都能連上網際網路（無法連外的叢集請改用 [離線安裝](./offline-install.md)）
:::

---

## 步驟一：取得原始碼

```bash
git clone https://github.com/cooloo9871/K8s_Sentinel.git
cd K8s_Sentinel
git checkout <version>
```

`<version>` 填入要安裝的版本標籤，例如 `v0.100.0`。

---

## 步驟二：固定 Image 版本

`deploy/sentinel.yaml` 中的 Image 標籤是 `latest`。把它改為同一個版本標籤，部署的內容才不會隨上游發布而改變：

```bash
sed -i 's|ghcr.io/cooloo9871/sentinel:latest|ghcr.io/cooloo9871/sentinel:<version>|' deploy/sentinel.yaml
grep 'image:' deploy/sentinel.yaml
```

---

## 步驟三：執行安裝腳本

```bash
bash deploy/install.sh
```

腳本依序執行以下流程：

1. **準備 Helm**：安裝 Tetragon 或 Trivy Operator 需要用到時，若本機未偵測到 `helm` 指令，腳本會下載最新穩定版到暫存目錄使用（不會安裝到系統，腳本結束時自動清除）
2. **部署 K8s Sentinel**：以 `kubectl apply` 套用 `deploy/sentinel.yaml`，建立 Namespace、ServiceAccount、ClusterRole、ClusterRoleBinding、Deployment 和 Service。這一步排在 Tetragon 之前，因為 Tetragon 要安裝到它建立的 Namespace
3. **部署 Tetragon**：叢集任一 Namespace 已有 Tetragon DaemonSet 時跳過；否則以 Cilium 官方 Helm Chart 安裝至 `sentinel-system`，成為 Helm release，設定 `hostNetwork=false` 與 `tetragon.grpc.address=0.0.0.0:54321`。無論 Tetragon 是否為本次安裝，腳本都會套用 `tetragon-grpc-policy.yaml`，讓 gRPC 埠只有 K8s Sentinel 能連（原因見 [安裝 Tetragon](./tetragon-install.md)）
4. **部署 Trivy Operator**：叢集任一 Namespace 已有 Trivy Operator 的 Deployment 時跳過；否則以 `helm install` 安裝至 `sentinel-system`，套用 `deploy/trivy-operator-values.yaml`（詳見 [安裝 Trivy Operator](./trivy-operator.md)）。既有的 Trivy Operator 位於 `sentinel-system` 且沒有 Trivy 設定檔時，安裝程式只寫入關閉版本檢查與使用資料回報的設定，其他內容不變，見 [Trivy 的對外連線參考](./trivy-network.md)

腳本另外建立 Audit Webhook 的 Token，存放在 Secret `sentinel-audit-webhook`。把 API Server 的 audit log 送到 K8s Sentinel 的步驟見 [串接 API Server Audit Log](./audit-webhook.md)。

沒有 Cilium 的叢集還會多一個步驟：套用 `deploy/flow-agent.yaml` 安裝 flow agent（有 Cilium 時跳過），見 [沒有 Cilium 的叢集](./without-cilium.md)。

腳本會輸出各階段的進度訊息：

| 輸出訊息階段 | 說明 |
|---|---|
| `[helm] not found, downloading to temp dir...` | 本機沒有 Helm，下載到暫存目錄（僅在需要時出現） |
| `[tetragon] already installed, skipping` | 叢集已有 Tetragon，跳過 |
| `[tetragon] not found, installing latest version...` | 部署 Tetragon 並等待 DaemonSet 就緒，完成後輸出 `[tetragon] ready` |
| `[sentinel] applying manifests...` | 套用 K8s Sentinel 相關 Kubernetes 資源，並等待 Deployment 就緒 |
| `[trivy-operator] already installed, skipping` | 叢集已有 Trivy Operator，跳過 |
| `[trivy-operator] not found, installing latest version...` | 安裝 Trivy Operator 並等待 Deployment 就緒，完成後輸出 `[trivy-operator] ready` |
| `Done. Access via:` | 所有步驟完成 |

---

## 步驟四：確認部署狀態

```bash
kubectl get all -n sentinel-system
```

**預期結果**：

- Pod 狀態為 `Running`
- Service 類型為 `ClusterIP`，已取得內部 IP

```
NAME                                     READY   STATUS    RESTARTS   AGE
pod/sentinel-7d9f8b6c4-xxxxx            1/1     Running   0          2m

NAME                   TYPE        CLUSTER-IP      EXTERNAL-IP   PORT(S)    AGE
service/sentinel       ClusterIP   10.96.123.45    <none>        80/TCP     2m

NAME                        READY   UP-TO-DATE   AVAILABLE   AGE
deployment.apps/sentinel    1/1     1            1           2m
```

若 Pod 未能進入 `Running` 狀態，可透過以下指令查看詳細錯誤訊息：

```bash
kubectl describe pod -n sentinel-system
kubectl logs -n sentinel-system deployment/sentinel
```

---

:::info[持久化儲存]
預設部署使用 `emptyDir`，Pod 重啟後帳號、規則與事件資料會全部重置。請接著完成[設定永久儲存（PV / PVC）](./persistent-storage.md)。
:::
