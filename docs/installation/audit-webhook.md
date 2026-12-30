---
id: audit-webhook
title: 串接 API Server Audit Log
sidebar_position: 6
---

# 串接 API Server Audit Log

本頁說明如何在 kubeadm 部署的叢集上，讓 kube-apiserver 把 audit log 經由 **Audit Webhook** 送到 K8s Sentinel。完成後，[Admission Events](../features/admission-events.md) 會記錄每一個被 ValidatingAdmissionPolicy 拒絕或警告的請求，包含 `kubectl apply` 當下直接被拒絕的請求。

K8s Sentinel 只接受帶有 Token 的 audit log。沒有 Token 或 Token 不正確的請求會被拒絕，不會儲存任何內容。

- **每一台 control plane 節點都必須完成步驟二到步驟四。** 每一台節點有自己的 API Server，各自讀取自己節點上的檔案。沒有設定的那一台不會送出 audit log，經由它被拒絕的請求不會出現在 Admission Events
- 每一台節點使用內容相同的 Audit Policy 檔案
- 先完成 K8s Sentinel 的安裝，設定檔需要 K8s Sentinel Service 的 ClusterIP 與 Token
- OpenShift 不使用本頁的步驟，見 [OpenShift](#openshift)

端點的行為、接收的上限與各種狀態的判斷方式見 [Audit Webhook 參考](./audit-webhook-reference.md)。

## 步驟一：取得 Token

安裝程式（[Kubernetes Job 安裝](./job-install.md)、[本機腳本安裝](./script-install.md) 與 [離線安裝](./offline-install.md)）會產生一個隨機的 Token，存放在 `sentinel-system` 的 Secret `sentinel-audit-webhook`，key 為 `token`。讀出 Token：

```bash
kubectl -n sentinel-system get secret sentinel-audit-webhook \
  -o jsonpath='{.data.token}' | base64 -d
```

指令回覆 `secrets "sentinel-audit-webhook" not found` 時，這個 K8s Sentinel 是只以 `kubectl apply -f deploy/sentinel.yaml` 安裝的，沒有 Token。建立 Secret 後再讀出 Token：

```bash
kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
  --from-literal=token="$(openssl rand -hex 24)"
```

K8s Sentinel 在一到兩分鐘內讀到新建立的 Secret，不需要重啟。

## 步驟二：建立 Audit Policy 檔案

在每一台 control plane 節點上建立 `/etc/kubernetes/audit-policy.yaml`，內容相同：

```yaml title="/etc/kubernetes/audit-policy.yaml"
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
  - level: Metadata
    verbs:
      - create
      - update
      - patch
      - delete
    omitStages:
      - RequestReceived
```

## 步驟三：建立 Audit Webhook 設定檔

查詢 K8s Sentinel Service 的 ClusterIP：

```bash
kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
```

在每一台 control plane 節點上建立 `/etc/kubernetes/audit-webhook.yaml`。`<sentinel-clusterip>` 填入查到的 ClusterIP，`<token>` 填入步驟一讀出的值，放在 `server` URL 的**最後面**：

```yaml title="/etc/kubernetes/audit-webhook.yaml"
apiVersion: v1
kind: Config
clusters:
  - name: sentinel
    cluster:
      server: http://<sentinel-clusterip>/api/admission-events/webhook/<token>
users:
  - name: sentinel
contexts:
  - name: default
    context:
      cluster: sentinel
      user: sentinel
current-context: default
```

這個檔案含有 Token，只讓 root 讀取：

```bash
sudo chmod 600 /etc/kubernetes/audit-webhook.yaml
```

:::caution[Token 放在 URL，不放在 kubeconfig 的 `user.token`]
kube-apiserver 不會把 `user.token` 送到 `http://` 的伺服器，而且兩端都不會出現錯誤訊息：每一個請求都不帶 Token 送出，全部被拒絕。寫在 URL 最後面的 Token 會原樣送達。
:::

kube-apiserver 使用 host network，以節點的 DNS 解析名稱，因此 `server` 只能填 IP，不能填 `sentinel.sentinel-system.svc`。

## 步驟四：修改 kube-apiserver 的 manifest

kubeadm 的 API Server 是 static pod。它看不到步驟二與步驟三的檔案，除非 manifest 把這兩個檔案掛載進去。沒有掛載就加上參數時，API Server 無法再啟動。因此參數與掛載必須在同一次編輯中加入，而且兩個檔案必須在儲存 manifest 之前就已經建立。

在每一台 control plane 節點上編輯 `/etc/kubernetes/manifests/kube-apiserver.yaml`：

```bash
sudo vi /etc/kubernetes/manifests/kube-apiserver.yaml
```

1. 在 `command:` 之下加入三個參數：

   ```yaml
       - --audit-policy-file=/etc/kubernetes/audit-policy.yaml
       - --audit-webhook-config-file=/etc/kubernetes/audit-webhook.yaml
       - --audit-webhook-batch-max-wait=5s
   ```

2. 在既有的 `volumeMounts:` 清單加入兩個項目：

   ```yaml
       - mountPath: /etc/kubernetes/audit-policy.yaml
         name: audit-policy
         readOnly: true
       - mountPath: /etc/kubernetes/audit-webhook.yaml
         name: audit-webhook
         readOnly: true
   ```

3. 在既有的 `volumes:` 清單加入兩個項目：

   ```yaml
     - name: audit-policy
       hostPath:
         path: /etc/kubernetes/audit-policy.yaml
         type: File
     - name: audit-webhook
       hostPath:
         path: /etc/kubernetes/audit-webhook.yaml
         type: File
   ```

儲存 manifest 後，kubelet 會重新啟動 API Server，`kubectl` 在一分鐘內恢復回應。確認 kube-apiserver 的容器已經重新建立：

```bash
sudo crictl ps --name kube-apiserver
```

`CREATED` 欄位顯示數秒前，表示 API Server 已經以新的參數啟動。

叢集有多台 control plane 節點時，每一台都要有這兩個檔案與 manifest 的修改。逐台完成：前一台的 API Server 重新啟動後，才修改下一台。

## 步驟五：確認每一台 API Server 的 audit log 已送達

1. 列出叢集的 control plane 節點：

   ```bash
   kubectl get nodes -l node-role.kubernetes.io/control-plane
   ```

2. 進入「**Cluster → Event Sources**」的 **API Server** 區塊。每一台 control plane 節點有一張以節點名稱為標題的卡片，每一張都必須顯示 **Receiving**，**Last batch** 是最近幾秒的時間。API Server 重新啟動後 2 分鐘內，它的卡片是灰色的 **Nothing Received**。

   ![Event Sources 頁面的 API Server 區塊，三台 control plane 節點各有一張卡片，都顯示 Receiving 與 Last batch 的時間](/img/features/namespace/api-server-receiving.png)

   | 區塊顯示的內容 | 意義 |
   |---|---|
   | 卡片的數量等於 control plane 節點的數量，全部是 **Receiving** | 每一台 API Server 的 audit log 都已送達 |
   | 有卡片是紅色的 **Stopped** 或 **Nothing Received** | 那一台節點沒有送出，依 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md#某一台-api-server-顯示-stopped-或紅色的-nothing-received) 處理 |
   | 只有一張標題為 **API server** 的卡片，狀態為 **Receiving** | K8s Sentinel 無法逐台辨識 API Server。叢集只有一台 control plane 節點時已經完成。有多台時見 [多台 control plane 的叢集只有一張卡片](./audit-webhook-troubleshooting.md#多台-control-plane-的叢集只有一張卡片) |

3. 建立一個違反已綁定 Admission Policy 的資源，數秒內事件出現在「**Events → Admission Events**」，**Source** 欄位為 `API Server`。

卡片顯示其他狀態時，依 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md) 處理。哪些叢集逐台列出 API Server，見 [各台 API Server 的卡片](./audit-webhook-reference.md#各台-api-server-的卡片)。

## 固定 Service 的 ClusterIP

Service 只要存在，ClusterIP 就不會變：重啟或升級 K8s Sentinel 都不會改變它。刪除 Service 會改變它，而解除安裝後重新安裝就等於刪除 Service，屆時每一台 control plane 上的設定檔都要跟著修改。要讓位址在重新安裝後維持不變，在叢集的 Service 網段中挑一個未使用的位址，設定在 Service 上。

1. 查詢叢集的 Service 網段：

   ```bash
   kubectl cluster-info dump | grep -m1 service-cluster-ip-range
   ```

2. 建立 `sentinel-service.yaml`，`clusterIP` 填入挑選的位址：

   ```yaml title="sentinel-service.yaml"
   apiVersion: v1
   kind: Service
   metadata:
     name: sentinel
     namespace: sentinel-system
   spec:
     clusterIP: 10.96.100.100
     selector:
       app: sentinel
     ports:
       - port: 80
         targetPort: 8080
     type: ClusterIP
   ```

3. 既有 Service 的 `clusterIP` 無法修改，先刪除再套用：

   ```bash
   kubectl -n sentinel-system delete service sentinel
   kubectl apply -f sentinel-service.yaml
   ```

4. 把每一台 control plane 上 `/etc/kubernetes/audit-webhook.yaml` 的位址改為新的 ClusterIP，並 [重啟 API Server](#重啟-api-server)。

把這個 Service 放在自己的檔案中，在 `deploy/sentinel.yaml` 之後套用。之後重新套用 `deploy/sentinel.yaml` 時，你指定的 `clusterIP` 會保留。

## 重啟 API Server

API Server 只在啟動時讀取這兩個檔案。修改 manifest 的參數後它會自行重啟，只修改 `/etc/kubernetes/audit-webhook.yaml` 則不會。把 manifest 移出再移回：

```bash
sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/ && sleep 5 && \
  sudo mv /tmp/kube-apiserver.yaml /etc/kubernetes/manifests/
```

叢集有多台 control plane 節點時，逐台重啟。

## 更換 Token

從第一個步驟到最後一個步驟完成之間，audit log 會被拒絕。

1. 刪除 Secret 並重新建立：

   ```bash
   kubectl -n sentinel-system delete secret sentinel-audit-webhook
   kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
     --from-literal=token="$(openssl rand -hex 24)"
   ```

2. 依 [步驟一](#步驟一取得-token) 讀出新的 Token。
3. 在每一台 control plane 上，把 `/etc/kubernetes/audit-webhook.yaml` 中 URL 最後面的 Token 改為新的值。
4. [重啟 API Server](#重啟-api-server)。
5. 在「**Cluster → Event Sources**」確認 **API Server** 區塊的每一張卡片回到 **Receiving**。

## 解除安裝之後

解除安裝會連同 Namespace 移除 Secret。之後重新安裝會產生新的 Token，Service 的位址也會改變，除非已經 [固定 Service 的 ClusterIP](#固定-service-的-clusterip)。重新安裝後，把新的 Token 與位址寫入每一台 control plane 的 `/etc/kubernetes/audit-webhook.yaml`，並 [重啟 API Server](#重啟-api-server)。

## OpenShift

OpenShift 的 kube-apiserver 參數屬於平台，無法為它設定 audit webhook，本頁的步驟不適用。安裝程式在 OpenShift 上會套用 `deploy/audit-forwarder.yaml`，由 audit forwarder 在 control-plane 節點上讀取 audit log，不需要手動執行本頁的任何步驟，也不使用 Token。

確認 audit forwarder 正常運作：

```bash
kubectl -n sentinel-system logs ds/sentinel-audit-forwarder
# audit-forwarder: forwarding /var/log/kube-apiserver/audit.log, ... to https://sentinel-flows.sentinel-system.svc:9443/audit-events
```

audit forwarder 安裝的內容與行為見 [Audit Webhook 參考](./audit-webhook-reference.md#openshift-的-audit-forwarder)。
