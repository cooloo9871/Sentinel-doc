---
id: trivy-network
title: Trivy 的對外連線參考
---

# Trivy 的對外連線參考

本頁列出弱點掃描時 Trivy 連線到叢集外部的對象，以及 K8s Sentinel 關閉 Trivy 版本檢查與使用資料回報的位置。

## Trivy 連線的對象

| 對象 | 用途 | 位置 |
|---|---|---|
| 弱點資料庫 | 掃描前下載 `trivy-db` 與 `trivy-java-db` | `mirror.gcr.io`。[離線安裝](./offline-install.md) 的叢集為私有 Registry |
| 被掃描的 Image | 讀取 Image 的內容 | 該 Image 所在的 Registry |

Trivy 的 Image 本身同樣來自 `mirror.gcr.io`，離線安裝的叢集為私有 Registry。

Trivy 不連線到其他位置。離線安裝的叢集中，Trivy 不向叢集外部提出任何請求。

## 已關閉的版本檢查與使用資料回報

Trivy 預設在每一次掃描時向 `https://check.trivy.dev/updates` 詢問是否有新版本，並隨請求送出使用資料：安裝的識別碼、執行的指令、部分參數的名稱、作業系統與 CPU 架構。K8s Sentinel 在啟動 Trivy 的兩個位置都關閉了這兩項：

| 啟動 Trivy 的元件 | 關閉的設定 | 生效的時間 |
|---|---|---|
| K8s Sentinel，執行 [Registry 掃描](../features/registry-scanning.md) | 掃描 Job 上的環境變數 `TRIVY_SKIP_VERSION_CHECK` 與 `TRIVY_DISABLE_TELEMETRY` | K8s Sentinel v0.96.1 的 Image 開始執行時 |
| Trivy Operator，掃描執行中的工作負載 | Trivy 設定檔中的 `scan.skip-version-check` 與 `scan.disable-telemetry`。設定檔是 ConfigMap `trivy-operator-trivy-config` 的 `trivy.configFile`，由 `deploy/trivy-operator-values.yaml` 的 `trivy.configFile` 設定 | 以 v0.96.1 的安裝程式新安裝時。既有的安裝必須執行 v0.99 文件「升級到 v0.99」中「關閉 Trivy Operator 掃描的版本檢查」的步驟，以頁面上方的版本選單切換到 v0.99 的文件 |

弱點資料庫的下載、Registry 的存取與掃描結果不受這兩項設定影響。

設定檔的內容：

```yaml
scan:
  skip-version-check: true
  disable-telemetry: true
```

Trivy Operator 在每一次掃描時讀取設定，變更後下一次掃描就生效，不需要重啟。生效後，掃描 Pod 的指令帶有 `--config /etc/trivy/trivy-config.yaml`。

## 安裝程式對既有 Trivy Operator 的處理

三種安裝方式遇到叢集中既有的 Trivy Operator 時都會跳過，只有下列一項例外：

| 既有的 Trivy Operator | 安裝程式的處理 |
|---|---|
| 位於 `sentinel-system`，ConfigMap 的 `trivy.configFile` 是空的 | 寫入上述設定檔的內容。Helm release 與其他設定不變 |
| 位於 `sentinel-system`，`trivy.configFile` 已有內容 | 不變更，並輸出一行說明 |
| 位於其他 Namespace | 不變更，並輸出一行說明 |

之後以 `helm upgrade` 升級 Trivy Operator 時，這項設定會保留。

## 已知限制

- K8s Sentinel 不會自行改寫 Trivy Operator 的設定，也沒有這個權限。既有安裝的 Trivy Operator 在執行升級步驟之前，每一次掃描仍然會連線到 `check.trivy.dev` 並送出使用資料
- 上游驗證的範圍：單節點測試叢集上的 Registry 掃描與 Trivy Operator 掃描，包含可連網與無法連網（以離線套件填入的私有 Registry）兩種情況，依掃描 Pod 查詢的 DNS 名稱判定。使用的版本為 Trivy 0.76.1 與 0.77.0、Trivy Operator chart 0.38.1 與 0.39.0、Helm 3.21
- 上游沒有驗證的項目：`deploy/install-job.yaml` 以 Job 執行（其中 Trivy Operator 的步驟是取出後以腳本執行）；早於這兩項設定的 Trivy 版本；Helm 4 的 `helm upgrade`
