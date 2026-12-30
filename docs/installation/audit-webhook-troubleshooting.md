---
id: audit-webhook-troubleshooting
title: 排除 Audit Log 沒有送達的問題
---

# 排除 Audit Log 沒有送達的問題

「**Cluster → Event Sources**」的 **API Server** 區塊顯示 API Server 的 audit log 是否送達 K8s Sentinel。本頁依卡片顯示的狀態，說明要做的事。

各狀態的判斷方式與時間見 [Audit Webhook 參考](./audit-webhook-reference.md#audit-log-的狀態)。設定的步驟見 [串接 API Server Audit Log](./audit-webhook.md)。

區塊中每一台 API Server 各有一張卡片（標題是節點的名稱）時，依下表處理：

| 卡片的狀態 | Dashboard 的 Event Sources 卡片 | 處理方式 |
|---|---|---|
| **Receiving** | 計為正在送出資料 | 不需要處理 |
| **Stopped**，紅色 | 紅色，`API Server on <節點>` | [某一台 API Server 顯示 Stopped 或紅色的 Nothing Received](#某一台-api-server-顯示-stopped-或紅色的-nothing-received) |
| **Nothing Received**，紅色 | 紅色，`API Server on <節點>` | [某一台 API Server 顯示 Stopped 或紅色的 Nothing Received](#某一台-api-server-顯示-stopped-或紅色的-nothing-received) |
| **Nothing Received**，灰色 | 不變 | 等待 2 分鐘。K8s Sentinel 或這一台 API Server 剛啟動，還沒有收到它的批次 |

區塊只有一張 **API server** 卡片時，依下表處理：

| 卡片的狀態 | Dashboard 的 Event Sources 卡片 | 處理方式 |
|---|---|---|
| **Receiving** | 計為正在送出資料 | 不需要處理。叢集有多台 control plane 節點時，見 [多台 control plane 的叢集只有一張卡片](#多台-control-plane-的叢集只有一張卡片) |
| **Refused** | 紅色，`API Server refused` | [Refused](#refused) |
| **Stopped** | 紅色，`API Server stopped` | [Stopped](#stopped) |
| **Nothing Received** | 灰色，`No API server events` | [Nothing Received](#nothing-received) |

## 某一台 API Server 顯示 Stopped 或紅色的 Nothing Received

![API Server 區塊中兩台 API Server 顯示 Receiving，一台顯示紅色的 Stopped](/img/features/namespace/api-server-not-sending.png)

![API Server 區塊中兩台 API Server 顯示 Receiving，一台顯示紅色的 Nothing Received，Last batch 為 None yet](/img/features/namespace/api-server-nothing-received-red.png)

其他 API Server 的 audit log 正在送達，這一台的沒有。經由這一台 API Server 被拒絕的請求不會出現在 Admission Events。Dashboard 的 Event Sources 卡片與紅色警示 banner 會列出節點的名稱：

![Dashboard 顯示紅色警示 banner 與 Event Sources 卡片，列出沒有送出 audit log 的 API Server 所在的節點](/img/features/dashboard/api-server-not-sending.png)

在卡片標題所示的 control plane 節點上依序檢查：

1. **兩個檔案與 manifest 的修改。** 這個節點必須有 `/etc/kubernetes/audit-policy.yaml`、`/etc/kubernetes/audit-webhook.yaml`，以及 kube-apiserver manifest 中的三個參數與兩個掛載：

   ```bash
   sudo ls -l /etc/kubernetes/audit-policy.yaml /etc/kubernetes/audit-webhook.yaml
   sudo grep audit /etc/kubernetes/manifests/kube-apiserver.yaml
   ```

   缺少任何一項時，在這個節點上完成 [串接 API Server Audit Log](./audit-webhook.md) 的步驟二到步驟四。

2. **設定檔中的位址與 Token。** 卡片有 **Last refused** 時，這個節點設定檔中的 Token 不正確的可能性最高。比對 `server` URL 與 K8s Sentinel Service 目前的 ClusterIP 及 Secret 中的 Token：

   ```bash
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

   不同時修正檔案，並 [重啟 API Server](./audit-webhook.md#重啟-api-server)。

3. **這一台 API Server 自己的 log。** 請求被拒絕或送不出去時，log 中有 `Error in audit plugin 'webhook'`：

   ```bash
   kubectl -n kube-system logs kube-apiserver-<node> | grep "audit plugin"
   ```

卡片在收到這一台的下一個批次時回到 **Receiving**。

## 多台 control plane 的叢集只有一張卡片

叢集有多台 control plane 節點，而 **API Server** 區塊只有一張 **API server** 卡片、狀態為 **Receiving** 時，K8s Sentinel 無法逐台辨識 API Server。這張卡片只代表至少有一台 API Server 的批次送達，不代表每一台都送達。

1. 確認每一台 control plane 節點的 `/etc/kubernetes/audit-policy.yaml` 內容相同，而且是 [步驟二](./audit-webhook.md#步驟二建立-audit-policy-檔案) 的內容。排除 `leases`、Namespace `kube-system` 或使用者 `system:apiserver` 的 Audit Policy 會讓 API Server 無法辨識。
2. 修改過檔案的節點 [重啟 API Server](./audit-webhook.md#重啟-api-server)。
3. 每一台 API Server 都被收到之後，各台的卡片在 2 分鐘內出現。

其他維持一張卡片的叢集見 [維持一張卡片的叢集](./audit-webhook-reference.md#維持一張卡片的叢集)。在這些叢集上，以每一台 control plane 節點上 kube-apiserver 的 log 確認：沒有 `Error in audit plugin 'webhook'` 的那一台正在送出。

## Refused

單一的 **API server** 卡片顯示 **Refused**：

![API server 卡片顯示 Refused，列出 Last batch、Last refused 與 Every post is refused: the token is wrong or missing](/img/features/namespace/api-server-refused.png)

API Server 送來的請求沒有 Token 或 Token 不正確，或 K8s Sentinel 沒有 Token。沒有任何一批 audit log 被收下，Admission Events 從 **Last batch** 的時間起缺少被拒絕的請求。卡片的最後一行說明是哪一種情況。

1. 確認 K8s Sentinel 有 Token。下列指令印出一串字元時，Token 存在：

   ```bash
   kubectl -n sentinel-system get secret sentinel-audit-webhook \
     -o jsonpath='{.data.token}' | base64 -d
   ```

   指令回覆 `not found` 時，依 [步驟一：取得 Token](./audit-webhook.md#步驟一取得-token) 建立 Secret。

2. 在每一台 control plane 節點上，比對 `/etc/kubernetes/audit-webhook.yaml` 的 `server` URL。URL 的最後一段必須是上一步印出的 Token：

   ```bash
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   ```

   | URL 的內容 | 修正方式 |
   |---|---|
   | URL 以 `/api/admission-events/webhook` 結尾，後面沒有 Token | 把 Token 加在 URL 的最後面 |
   | Token 寫在 `users` 的 `user.token`，不在 URL | 把 Token 移到 URL 的最後面。kube-apiserver 不會把 `user.token` 送到 `http://` 的伺服器 |
   | URL 最後面的 Token 與 Secret 中的值不同 | 改為 Secret 中的值。更換過 Token，或解除安裝後重新安裝過 K8s Sentinel 時會發生 |

3. [重啟 API Server](./audit-webhook.md#重啟-api-server)。
4. 卡片在第一批 audit log 被收下時回到 **Receiving**。

兩端的 log 會顯示同一個原因。K8s Sentinel 的 log 每分鐘最多一行：

```bash
kubectl -n sentinel-system logs deploy/sentinel | grep audit-webhook
# audit-webhook: rejected a request whose token is wrong or missing: the
# kube-apiserver's audit-webhook config must carry the token of the Secret
# sentinel-audit-webhook at the end of its server URL, ... its audit events
# are NOT being recorded
```

kube-apiserver 的 log：

```bash
kubectl -n kube-system logs kube-apiserver-<node> | grep "audit plugin"
# Error in audit plugin 'webhook' affecting 12 audit events: the server has
# asked for the client to provide credentials
```

被拒絕期間 API Server 放棄的 audit log 不會在修正後補送，見 [API Server 如何處理被拒絕的批次](./audit-webhook-reference.md#api-server-如何處理被拒絕的批次)。

## Stopped

![API server 卡片顯示 Stopped、Last batch 的時間與 The API server has stopped sending its audit log](/img/features/namespace/api-server-stopped.png)

audit log 曾經送達，之後停止的時間已經超過這個 API Server 平常安靜的時間。Admission Events 從 **Last batch** 的時間起缺少被拒絕的請求。

依序檢查：

1. **設定檔中的位址。** 比對 K8s Sentinel Service 目前的 ClusterIP 與每一台 control plane 上 `/etc/kubernetes/audit-webhook.yaml` 的 `server`：

   ```bash
   kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
   sudo grep server: /etc/kubernetes/audit-webhook.yaml
   ```

   位址不同時（打錯，或 Service 被刪除後重新建立而取得另一個位址），把檔案中的位址改為目前的 ClusterIP，並 [重啟 API Server](./audit-webhook.md#重啟-api-server)。要讓位址不再改變，見 [固定 Service 的 ClusterIP](./audit-webhook.md#固定-service-的-clusterip)。

2. **kube-apiserver 的參數。** 升級 control plane 之後，manifest 中的參數與掛載可能已經不在：

   ```bash
   sudo grep audit /etc/kubernetes/manifests/kube-apiserver.yaml
   ```

   沒有列出 `--audit-policy-file`、`--audit-webhook-config-file` 與兩個掛載時，重新執行 [步驟四：修改 kube-apiserver 的 manifest](./audit-webhook.md#步驟四修改-kube-apiserver-的-manifest)。

3. **NetworkPolicy。** 確認沒有 Network Policy 擋住 control plane 節點到 `sentinel-system` 中 K8s Sentinel Pod 的連線。

卡片在下一批 audit log 送達時回到 **Receiving**。

## Nothing Received

![API server 卡片顯示 Nothing Received，Last batch 為 None yet](/img/features/namespace/api-server-nothing-received.png)

最近 24 小時沒有任何一批 audit log 送達，或從來沒有送達過。Audit Webhook 尚未設定。Admission Events 只有會產生 Kubernetes Warning Event 的違規，`kubectl apply` 當下被拒絕的請求不會出現。

依 [串接 API Server Audit Log](./audit-webhook.md) 完成設定。

平常兩批 audit log 的間隔在 8 小時以上的叢集，在安靜 24 小時後也會顯示這個狀態，不會顯示 **Stopped**，見 [已知限制](./audit-webhook-reference.md#已知限制)。

## 卡片顯示 Receiving 與 Last refused

狀態是 **Receiving**，卡片另外有一行 **Last refused**：有請求被拒絕，同時仍有 audit log 被收下。這一行保留一天。

- 叢集只有一台 API Server 時，被拒絕的請求不是它送的。叢集中任何工作負載都可以向這個端點送出沒有 Token 的請求，這不代表 audit log 有問題
- 叢集有多台 API Server 而維持一張卡片時，其中一台的設定檔可能缺少 Token 或 Token 不正確。這種情況不會讓 Dashboard 的卡片變成紅色。在每一台 control plane 節點上查看 kube-apiserver 的 log，有 `Error in audit plugin 'webhook'` 的那一台依 [Refused](#refused) 的步驟修正。逐台列出 API Server 的叢集，那一台以自己的卡片顯示紅色

## Admission Events 顯示 Not read in full

Admission Events 頁面的統計列顯示 `Not read in full since <時間>: N audit requests` 時，有 audit 請求沒有被完整讀取，見 [Admission Events](../features/admission-events.md#沒有完整讀取的-audit-請求)。
