---
id: trivy-operator
title: 安裝 Trivy Operator（弱點掃描）
sidebar_position: 5
---

# 安裝 Trivy Operator（弱點掃描）

## 為什麼需要

[Vulnerabilities](../features/vulnerabilities.md) 頁面顯示的是 [Trivy Operator](https://github.com/aquasecurity/trivy-operator) 的掃描結果。**K8s Sentinel 本身不掃描執行中工作負載的 Image**：Trivy Operator 負責掃描並寫出 `VulnerabilityReport` 資源，K8s Sentinel 只負責讀取與呈現。

Trivy Operator 是**選用元件**。沒有安裝時，Vulnerabilities 頁面會顯示掃描尚未啟用，其餘功能完全不受影響。

| 安裝方式 | 是否自動安裝 Trivy Operator |
|---|---|
| [Kubernetes Job 安裝](./job-install.md) | 是，已存在時跳過 |
| [本機腳本安裝](./script-install.md) | 是，已存在時跳過 |
| 只套用 `deploy/sentinel.yaml` | 否，需依本頁手動安裝 |

兩種安裝程式都把 Trivy Operator 裝進 **`sentinel-system`**（與 K8s Sentinel 同一個 Namespace），Helm release 名稱為 `trivy-operator`；只要叢集任一 Namespace 已存在 Trivy Operator 的 Deployment 就會跳過。

---

## 手動安裝

先確認 `deploy/sentinel.yaml` 已套用（Namespace `sentinel-system` 由它建立），再於 K8s Sentinel 原始碼目錄下執行：

```bash
helm repo add aqua https://aquasecurity.github.io/helm-charts/
helm repo update
helm install trivy-operator aqua/trivy-operator \
  --namespace sentinel-system \
  --values deploy/trivy-operator-values.yaml
```

確認 Operator 就緒，並觀察報告陸續產生：

```bash
kubectl rollout status deployment/trivy-operator -n sentinel-system
kubectl get vulnerabilityreports -A
```

---

## trivy-operator-values.yaml 做了什麼

`deploy/trivy-operator-values.yaml` 是 K8s Sentinel 提供的 Helm values，做了四件事：

| 設定 | 原因 |
|---|---|
| **只保留弱點掃描器** | K8s Sentinel 只讀 `VulnerabilityReport`。Config audit、RBAC 與 infra assessment、compliance、exposed secret 掃描與 SBOM 產生全部關閉，避免徒增負載。其中 infra assessment 還會在每個節點啟動具主機存取權的 `node-collector` Pod |
| **Pod 符合 Namespace 的安全等級** | `sentinel-system` 強制 Pod Security 的 restricted 等級，因此 Operator 與掃描 Pod 都以非 root 身分、預設 seccomp profile 執行 |
| **所有掃描共用一個 Trivy server** | `trivy-server` Pod 持有弱點資料庫與掃描快取，掃描 Pod 只是它的 client。若沿用 chart 預設，每個掃描 Pod 都要自行下載資料庫，而且同一個掃描 Pod 內的多個容器會爭奪同一把快取鎖，搶輸的以 `cache may be in use by another process` 失敗，造成多 Image 的工作負載停在部分掃描或未掃描。Server 的資料庫放在 `emptyDir`，不需要 StorageClass，重啟後會重新下載 |
| **單次掃描上限 15 分鐘（預設 5 分鐘）** | 慢速網路下拉取大型 Image 可能超過 chart 預設。逾時的掃描會被直接移除，Operator log 不會留下錯誤，工作負載只會一直停在未掃描 |

---

## 掃描行為

- Operator 啟動後會對每個工作負載掃描一次；之後在工作負載變更，或報告過期（預設 24 小時）時重新掃描
- 每次掃描是 `sentinel-system` 內一個短命的 `scan-vulnerabilityreport-*` Pod：每個工作負載一個 Pod、每個 Image 一個容器，同時最多 10 個（`operator.scanJobsConcurrentLimit`）
- 剛安裝完會出現一波掃描 Pod，那是對整個叢集的第一輪掃描，完成後會自動移除

---

## 升級注意事項

升級 K8s Sentinel 時，重新套用 `deploy/sentinel.yaml`，並以目前的 values 升級 Operator：

```bash
kubectl apply -f deploy/sentinel.yaml
helm upgrade trivy-operator aqua/trivy-operator \
  --namespace sentinel-system \
  --values deploy/trivy-operator-values.yaml
```

### 工作負載一直停在 partial 或 Not scanned

以較舊版 values 安裝的 Operator 沒有上述的 Trivy server。用同一條 `helm upgrade` 指令套用目前的 values，再重啟 Operator 讓它補掃缺少的部分：

```bash
kubectl -n sentinel-system rollout restart deployment/trivy-operator
```

### 只有節點能拉取的 Image

掃描 Job 會自己從 Registry 取得 Image，登入時只使用被掃描工作負載的 `imagePullSecrets`。若認證存在節點上、Pod 沒有指定任何 `imagePullSecrets`，掃描 Job 會被拒絕，該工作負載會一直是 **Not scanned**：

```text
GET https://quay.io/v2/openshift-release-dev/ocp-v4.0-art-dev/manifests/sha256:...
UNAUTHORIZED: access to the requested resource is not authorized
```

最常見的情況是 OpenShift。平台自己的 Image（`openshift-*` Namespace 中超過一百個工作負載）是以叢集的 pull secret 拉取的，它存在每個節點上，不在任何 Pod 中。Vulnerabilities 頁面會列出所有執行中的工作負載，不論能否掃描，因此全新安裝的 OpenShift 上大部分工作負載都會被計為 Not fully scanned。Trivy Operator 不會重試失敗的掃描，所以也不會再出現新的掃描 Job。

要掃描這些 Image，需要把節點擁有的認證交給掃描 Job。**安裝程式不會替你做這件事**，因為這會在 `sentinel-system` 放一份 pull secret 的副本。

1. 在掃描 Job 執行的 Namespace 建立叢集 pull secret 的副本：

   ```bash
   oc get secret pull-secret -n openshift-config -o jsonpath='{.data.\.dockerconfigjson}' \
     | base64 -d > pull-secret.json
   kubectl -n sentinel-system create secret generic platform-pull-secret \
     --type=kubernetes.io/dockerconfigjson \
     --from-file=.dockerconfigjson=pull-secret.json
   rm pull-secret.json
   ```

2. 建立 `scan-credentials.yaml`，把它掛載到每個掃描 Job 中 Trivy 尋找 Registry 認證的位置。掃描 Job 以沒有 home 目錄的使用者執行，因此位置是 `/.docker/config.json`：

   ```yaml
   trivyOperator:
     scanJobCustomVolumes:
       - name: platform-pull-secret
         secret:
           secretName: platform-pull-secret
           items:
             - key: .dockerconfigjson
               path: config.json
     scanJobCustomVolumesMount:
       - name: platform-pull-secret
         mountPath: /.docker
         readOnly: true
   ```

3. 加到安裝程式建立的 Helm release 中，保留其他所有設定值：

   ```bash
   helm repo add aqua https://aquasecurity.github.io/helm-charts/ --force-update
   helm upgrade trivy-operator aqua/trivy-operator -n sentinel-system \
     --version "$(helm list -n sentinel-system -f '^trivy-operator$' -o json | sed 's/.*"chart":"trivy-operator-\([^"]*\)".*/\1/')" \
     --reuse-values -f scan-credentials.yaml
   ```

4. 重啟 Operator，它會重新掃描先前失敗的部分：

   ```bash
   kubectl -n sentinel-system rollout restart deployment/trivy-operator
   ```

掃描需要數分鐘，一次執行十個。K8s Sentinel 每五分鐘讀取一次報告，在 Vulnerabilities 頁面按 **Refresh** 可以立即讀取。上游在 OpenShift 4.22 上的結果：十分鐘內 Not fully scanned 的工作負載由 112 個降到 14 個，當時掃描仍在進行。

- **你複製的是什麼**：這份 pull secret 會以你的帳號登入 Red Hat 的 Registry。放在 `sentinel-system` 後，能讀取該 Namespace 中 Secret 的人，以及在該 Namespace 啟動並掛載它的 Pod，都讀得到它
- **它是一份副本**：叢集的 pull secret 變更時，請重新建立這個 Secret
- **以離線套件安裝時**沒有 Helm release。請在 `sentinel-system` 的 ConfigMap `trivy-operator` 設定同樣的兩個值，key 為 `scanJob.customVolumes` 與 `scanJob.customVolumesMount`，內容是上面的清單改寫成 JSON，然後重啟 Operator
- **其他把認證放在節點上的 Registry** 也用同樣的方式掃描：把它的認證放進這個 Secret

### 清除其他掃描器留下的報告

曾以 chart 預設值執行過的 Operator，會替每一種掃描器都寫出報告；關閉掃描器並不會刪除已寫出的內容。這些報告不再有人讀取，也不會過期，光是 SBOM 報告就可能比全部弱點報告加起來還大。可一次清除：

```bash
kubectl delete sbomreports,configauditreports,exposedsecretreports,rbacassessmentreports,infraassessmentreports --all --all-namespaces
kubectl delete clustersbomreports,clusterconfigauditreports,clusterrbacassessmentreports,clusterinfraassessmentreports --all
```

若有其他工具在讀取這些報告請保留；K8s Sentinel 不使用它們。

---

## 離線（Air-gapped）叢集

:::tip
每個 release 都附帶離線套件，會一併處理 Image 搬運、manifest 改寫與下列環境變數，見 [離線安裝](./offline-install.md)。本節說明的是不使用離線套件時的手動設定。
:::

Trivy 以 OCI artifact 的形式下載弱點資料庫，預設從 `mirror.gcr.io` 拉取資料庫與自身的 Image。無法連外的叢集，請把下列內容複製到叢集可存取的 Registry：

| 項目 | 預設位置 |
|---|---|
| Trivy Image | `mirror.gcr.io/aquasec/trivy` |
| 弱點資料庫 | `mirror.gcr.io/aquasec/trivy-db` |
| Java 索引資料庫 | `mirror.gcr.io/aquasec/trivy-java-db` |

再以額外的 values 檔（例如 `trivy-values.yaml`）把 chart 指向該 Registry：

```yaml
trivy:
  image:
    registry: registry.internal.example
  dbRegistry: registry.internal.example
  dbRepository: aquasec/trivy-db
  javaDbRegistry: registry.internal.example
  javaDbRepository: aquasec/trivy-java-db
```

```bash
helm install trivy-operator aqua/trivy-operator \
  --namespace sentinel-system \
  --values deploy/trivy-operator-values.yaml \
  --values trivy-values.yaml
```

**Registry 掃描是由 K8s Sentinel 啟動，不是 Operator**，因此同樣的位置要另外設定在 K8s Sentinel Deployment 的環境變數：

| 環境變數 | 預設值 | 說明 |
|---|---|---|
| `TRIVY_IMAGE` | `mirror.gcr.io/aquasec/trivy:0.76.1` | Registry 掃描所執行的 Trivy Image |
| `TRIVY_DB_REPOSITORY` / `TRIVY_JAVA_DB_REPOSITORY` | Trivy 的預設值 | Registry 掃描下載弱點資料庫的位置；離線叢集請兩者都指向內部 mirror |
| `TRIVY_INSECURE` | 未設定 | 設為 `true` 時，Registry 掃描不驗證任何憑證，包含資料庫 mirror 與被掃描的 Registry。用於 mirror 的憑證無法讓 Trivy 信任的情況 |

:::note
資料庫的新舊取決於內部 Registry 中的副本，請排程定期更新 mirror。Operator 自身的 Image 與工作負載所使用的 Registry 也需要同樣處理，私有 Registry 與認證的設定請參考 [Trivy Operator 官方文件](https://aquasecurity.github.io/trivy-operator/)。
:::
