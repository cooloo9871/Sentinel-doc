---
id: audit-webhook-reference
title: Audit Webhook 參考
---

# Audit Webhook 參考

K8s Sentinel 接收 kube-apiserver audit log 的端點、Token、接收的上限、Event Sources 頁面上的狀態，以及 OpenShift 的 audit forwarder。設定的步驟見 [串接 API Server Audit Log](./audit-webhook.md)，各狀態的處理方式見 [排除 Audit Log 沒有送達的問題](./audit-webhook-troubleshooting.md)。

## 端點

| 項目 | 內容 |
|---|---|
| 路徑 | `POST /api/admission-events/webhook/<token>` |
| 位址 | K8s Sentinel Service 的 ClusterIP。kube-apiserver 以節點的 DNS 解析名稱，無法使用 `sentinel.sentinel-system.svc` |
| 驗證 | URL 最後一段的 Token。端點不在登入 Session 之內：API Server 沒有 Session |
| 內容 | `audit.k8s.io/v1` 的 `EventList` |

## Token

| 項目 | 內容 |
|---|---|
| 存放位置 | `sentinel-system` 的 Secret `sentinel-audit-webhook`，key 為 `token` |
| 建立者 | `deploy/install.sh`、安裝 Job 與離線套件的 `install.sh`，值為隨機產生。只以 `kubectl apply -f deploy/sentinel.yaml` 安裝時沒有這個 Secret |
| K8s Sentinel 讀取的方式 | `deploy/sentinel.yaml` 把 Secret 掛載到 `/etc/sentinel/audit-webhook`。Secret 建立或變更後，K8s Sentinel 在一到兩分鐘內讀到新的值，不需要重啟 |
| 沒有 Token 的 K8s Sentinel | 拒絕每一個請求。沒有開放端點的設定 |
| 既有的 Secret | 安裝程式不會取代既有的 Secret，也不會印出 Token。重新執行安裝程式或升級後，Token 不變。既有的 Secret 在 key `token` 之下沒有值時也會保留，安裝程式以一行訊息說明，此時 K8s Sentinel 沒有 Token |
| 解除安裝 | Secret 隨 Namespace 移除。之後的安裝產生新的 Token |
| 環境變數 `AUDIT_WEBHOOK_TOKEN` | v0.98 以前設定 Token 的方式。仍然接受，與 Secret 中的 Token 並存。`deploy/sentinel.yaml` 不再設定這個變數，套用它會把寫在 manifest 中的變數從 Deployment 移除。以 `kubectl set env` 設定的變數會保留 |
| log | Token 在寫入 log 之前從位址中移除。送到 Token 之前的路徑打錯的位址，或放在 query 中的 Token，記錄為 `<token>` 或不記錄 |

Token 也可以作為 bearer token 送出。kube-apiserver 不會把 kubeconfig 的 `user.token` 送到 `http://` 的伺服器，因此 [串接 API Server Audit Log](./audit-webhook.md) 把 Token 放在 URL。

## 回應

| 狀態碼 | 條件 | 儲存的內容 |
|---|---|---|
| `200` | 請求帶有正確的 Token | 請求中被拒絕與被警告的事件。沒有完整讀取的請求也回應 `200`，見下一節 |
| `400` | 請求的連線在 body 結束之前中斷 | 沒有 |
| `401` | Token 不正確或沒有 Token，或 K8s Sentinel 沒有 Token。在讀取 body 之前回應 | 沒有 |
| `429`，帶有 `Retry-After` | 進行中的請求合計已達 32 MiB，等待 2 秒後仍然沒有空間 | 沒有。API Server 與 audit forwarder 會重新送出 |

## 接收的上限

kube-apiserver 一個請求最多送出 400 筆事件（`--audit-webhook-batch-max-size`）。K8s Sentinel 一次讀取請求中的一筆事件，不論請求的大小。

| 上限 | 超過時 |
|---|---|
| 單一事件：4 MiB | 略過這一筆事件，其餘的事件照常讀取。這個請求計為沒有完整讀取 |
| 無法以 audit 事件讀到結尾的請求 | 儲存在那之前的事件。這個請求計為沒有完整讀取 |
| 進行中的請求合計保存的內容：32 MiB | 請求等待空間，最多 2 秒，之後回應 `429`，不儲存任何內容 |
| 一個請求送達的時間：30 秒 | 視為連線中斷，不儲存任何內容 |
| 一個請求中的事件：1000 筆以內 | body 結束時才儲存。連線在那之前中斷時不儲存，重新送出的批次只儲存一次。超過 1000 筆的請求邊讀邊儲存，中斷後重新送出時，已經送達的部分會儲存兩次 |
| Policy 的訊息：5120 bytes，其他文字：1024 bytes | 截斷，結尾為 `… [truncated]` |

- 沒有完整讀取的請求以請求計數，每個請求計一次，顯示在 Admission Events 頁面的統計列，並寫入 log。沒有讀到的部分有多少事件是未知的
- 因 `429` 而被拒絕的請求只計入 K8s Sentinel 的 log，不顯示在頁面：除非送出端放棄，否則沒有內容遺失
- K8s Sentinel 無法分辨重新送出的批次與內容相同的新批次。已經回應 `200` 的批次被重新送出時，其中的事件會被計算兩次

## Audit log 的狀態

「**Cluster → Event Sources**」的 **Audit log** 區塊在每一個叢集上都有 **API server** 卡片。

| 狀態 | 意義 | Dashboard 的 Event Sources 卡片 |
|---|---|---|
| **Receiving** | 帶有 Token 的批次正在送達。每一個批次都計入，不論其中是否有被拒絕的請求 | 計為正在送出資料 |
| **Refused** | 請求帶著不正確的 Token 或沒有 Token 送達，或 K8s Sentinel 沒有 Token，而且沒有任何批次被收下 | 紅色，`Audit log refused`，並顯示紅色警示 banner |
| **Stopped** | 批次曾經送達，之後停止的時間超過這個 API Server 平常安靜的時間 | 紅色，`Audit log stopped`，並顯示紅色警示 banner |
| **Nothing Received** | 最近 24 小時沒有任何批次，或從來沒有 | 灰色，`No audit log`，不計為正在送出資料 |

卡片的欄位：

| 欄位 | 內容 |
|---|---|
| **Last batch** | 最後一個被收下的批次的時間 |
| **Last refused** | 最後一個被拒絕的請求的時間，保留一天 |
| 最後一行 | 狀態為 Refused 時的原因，例如 `Every post is refused: the token is wrong or missing` |

### Stopped 的判斷

| 項目 | 內容 |
|---|---|
| 允許的安靜時間 | 這個 API Server 平常兩個批次間隔的三倍，最少 5 分鐘，最多 24 小時 |
| 平常的間隔 | 最近八天中第二長的間隔：一個間隔出現兩次才算數 |
| 使用 [步驟二](./audit-webhook.md#步驟二建立-audit-policy-檔案) 的 Audit Policy 的叢集 | 閒置時每隔幾秒送出一個批次，因此安靜 5 分鐘後顯示 **Stopped** |
| K8s Sentinel 停止的時間 | 不計入。啟動後，安靜的時間從啟動時算起 |
| 批次的紀錄 | 存放在資料目錄，Pod 重啟後是否保留取決於 [永久儲存](./persistent-storage.md) |

### Refused 的判斷

| 項目 | 內容 |
|---|---|
| 開始 | 有請求被拒絕，而且沒有批次送達的時間已經達到這個 API Server 平常兩個批次的間隔（最少 30 秒，最多 2 分鐘） |
| 結束 | 第一個被收下的批次，或最後一個被拒絕的請求之後 5 分鐘。之後卡片顯示沒有這些請求時的狀態 |
| 批次仍然送達時的被拒絕請求 | 狀態維持 **Receiving**，卡片顯示 **Last refused** |

有 audit forwarder 的叢集（OpenShift）只在批次送達 webhook 時顯示 **API server** 卡片。被拒絕的請求不會讓卡片出現，也不會讓 Dashboard 變成紅色。

## API Server 如何處理被拒絕的批次

| 項目 | 內容 |
|---|---|
| 重試 | 保留批次並重新送出四次，間隔約 10、15、22 與 34 秒（`--audit-webhook-initial-backoff` 為 10 秒，每次增加一半） |
| 放棄 | 約 80 秒後放棄這個批次。其中的事件計入 metric `apiserver_audit_error_total{plugin="webhook"}` |
| API Server 的 log | 寫入一行 `Error in audit plugin 'webhook' affecting N audit events`，之後是批次中的每一筆事件，每筆一行 `AUDIT:`，在 `Metadata` 層級約 450 bytes |
| log 的量 | 每秒 50 個被稽核的請求時，每天約 2 GB。kubelet 的 log rotation 因此只保留 API Server 最近幾分鐘的 log |
| 對 API 請求的影響 | 沒有。預設的 `batch` 模式中，事件在 10,000 筆的佇列中等待，與產生它們的請求分開。佇列已滿時，之後的事件被丟棄 |
| 記憶體 | 被拒絕的 API Server 保存最近 80 秒的 audit 事件。上游在 kind 叢集（Kubernetes 1.37，一台 API Server）每秒 460 個被稽核的請求下量測：批次全部被拒絕時 600 MiB，被收下時 380 MiB |
| 恢復 | Token 正確後就恢復。兩端都不需要清除任何東西。期間被放棄的內容不會補送 |

## OpenShift 的 audit forwarder

OpenShift 的 kube-apiserver 無法設定 audit webhook。安裝程式在 OpenShift 上套用 `deploy/audit-forwarder.yaml`。

| 項目 | 說明 |
|---|---|
| **安裝的內容** | DaemonSet `sentinel-audit-forwarder`，位於 `sentinel-system`，執行在 control-plane 節點。每個 Pod 追蹤 `/var/log/kube-apiserver/audit.log` 與 `/var/log/openshift-apiserver/audit.log`，後者涵蓋 OpenShift 自己的資源（例如 `Route`） |
| **離開節點的資料** | 只有被 Admission Policy 拒絕或警告的請求。audit log 其餘的內容在節點上讀取後就丟棄 |
| **如何送到 K8s Sentinel** | 使用 flow agent 的同一個 Port（9443），它只接受持有 K8s Sentinel 簽發憑證的呼叫者，見 [沒有 Cilium 的叢集](./without-cilium.md)。不使用 Token：不論有沒有 Secret，forwarder 都能運作 |
| **Event Sources 顯示的內容** | **Audit log** 區塊每個節點的 forwarder 一張卡片。webhook 的 **API server** 卡片只在帶有 Token 的批次送達 webhook 時出現 |
| **需要的權限** | 以 root 執行（audit log 只有 root 能讀），在啟用 SELinux 的節點上使用 unconfined type，並在 `privileged` security context constraint 下執行，由 `deploy/audit-forwarder.yaml` 中的 RoleBinding 只授予它的 ServiceAccount。它不是 privileged 容器：沒有任何 capability、不能提升權限、根檔案系統唯讀，兩個 log 目錄以唯讀掛載 |
| **連不上 K8s Sentinel 時** | forwarder 保留最新的 5000 筆事件，待連線恢復後送出。超過而放棄的事件會被計數，顯示在 [Event Sources](../features/namespace-view.md#audit-log-區塊) 頁面該節點的卡片 |
| **forwarder 重新啟動時** | 從上次讀到的位置繼續。K8s Sentinel 為每個節點保存這個位置，forwarder 沒有執行時被拒絕的請求仍在 log 中，會補送 |
| **不會涵蓋的部分** | forwarder 沒有執行的期間 log 被 rotate 時，rotate 出去的檔案不會被讀取。K8s Sentinel 沒有該節點的紀錄時（第一次安裝，或 K8s Sentinel 的資料遺失），forwarder 從 log 的結尾開始讀 |
| **Not Reporting** | forwarder 已經 90 秒沒有回報 |
| **audit profile** | 不需要更動，`Default` 就會記錄所需的內容 |
| **一個請求中的事件** | forwarder 一個請求送出 200 筆 |

同一個檔案也適用於 API Server 參數無法修改、但 audit log 位於 control-plane 節點上的叢集：把 `AUDIT_LOG_PATHS` 與兩個 `hostPath` volume 改成 log 實際的位置。

## 已知限制

- 多台 API Server 中有一台被拒絕、其他的批次仍然送達時，Dashboard 的卡片不會變成紅色。只有卡片上的 **Last refused** 與那一台 API Server 自己的 log 會顯示
- 在沒有送出 audit log 的叢集上，持續送達的沒有 Token 的請求會顯示為 **Refused**，約五分鐘。K8s Sentinel 無法分辨這些請求與設定檔缺少 Token 的 API Server
- 批次間隔很長的叢集在 K8s Sentinel 學到它的節奏之前會顯示兩次 **Stopped**：每小時送出一次的叢集在最初的兩個小時，只在白天有人操作的叢集在最初的兩個晚上。使用預設的 `emptyDir` 時，Pod 被取代後重新學習
- 平常的間隔在 8 小時以上的叢集，允許的安靜時間是 24 小時，而安靜 24 小時就是 **Nothing Received**：它在安靜一天後轉為灰色，真正的中斷也是如此，不會顯示 **Stopped**
- K8s Sentinel 重啟後，被拒絕的 audit log 約有 40 秒顯示為 **Receiving**，停止的 audit log 則有 5 分鐘，之後狀態才正確
- Dashboard 不會列出正在遺失事件的 audit forwarder。Event Sources 頁面以 **Losing Events** 與數量顯示它，Dashboard 只列出停止回報的 forwarder
- 上游沒有驗證多台 API Server 把 audit log 送到同一個 K8s Sentinel 的情況
