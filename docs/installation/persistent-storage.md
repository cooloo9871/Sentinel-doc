---
id: persistent-storage
title: 設定永久儲存（PV / PVC）
sidebar_position: 5
---

# 設定永久儲存（PV / PVC）

K8s Sentinel 的資料目錄 `/data/sentinel` 必須掛載 PersistentVolume。官方 manifest 預設掛載的是 `emptyDir`：

```yaml
      volumes:
        - name: data
          emptyDir: {}
```

`emptyDir` 的生命週期跟著 Pod 走，Pod 重啟、被重新調度或升級時，以下資料會全部歸零：

- 使用者帳號與密碼（回到預設 `admin` / `admin`），包含已授權的 Active Directory 帳號與 LDAP 帳號
- [Active Directory](../features/active-directory.md) 的連線設定與群組授權（`directory.json`）
- [LDAP](../features/ldap.md) 的連線設定與群組授權（`ldap.json`）
- Alerts 告警規則與 Syslog 轉送設定
- 自訂 Templates
- Security Events / Admission Events 歷史事件
- [Audit Log](../features/audit-log.md)（`audit/`，每天一個檔案）、它的保留期限（`audit/retention`）與各個 Syslog 設定轉送 Audit Log 的位置（`audit-forward.json`）。三者只有在資料目錄掛載 PersistentVolume 時才會保留
- Network Topology 的連線歷史（`topology-history/`，每小時一個壓縮檔）
- [內部網路](../features/internal-networks.md) 清單（`internal-networks.json`）
- [Registry 掃描](../features/registry-scanning.md)的 Registry 設定（含認證）與掃描結果（`registries.json` 與 `registry-scans/`）
- 自訂的 [角色](../features/roles.md)（`roles.json`）
- Session Timeout 等系統設定
- Session 簽署金鑰（`.jwt-secret`）：金鑰重新產生後，所有使用者都會被登出

請在安裝完成後、進行任何初始設定（修改密碼、建立使用者與告警規則）之前完成本頁。`emptyDir` 中既有的資料不會搬移到 PVC，掛上 PVC 後 K8s Sentinel 會以全新狀態啟動。

## 前置需求

- 叢集中有可用的 StorageClass（例如 Longhorn、Rook-Ceph 或雲端供應商的 CSI 驅動），可供應 `ReadWriteOnce` 的儲存卷
- 儲存後端支援 Kubernetes 的 `fsGroup` 權限調整。K8s Sentinel 以非 root 身分執行（`runAsUser: 10001`），Deployment 已設定 `fsGroup: 10001`，掛載時儲存卷的群組會自動改為 10001

:::caution[以 NFS 為後端的 StorageClass]
NFS 不支援 `fsGroup` 權限調整。匯出目錄的擁有者必須是 UID 10001，否則 K8s Sentinel 會因無法寫入資料庫而啟動失敗：

```bash
sudo chown -R 10001:10001 <匯出目錄>
```
:::

---

## 步驟一：建立 PVC

```yaml title="sentinel-data-pvc.yaml"
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: sentinel-data
  namespace: sentinel-system
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: <storage-class-name>
  resources:
    requests:
      storage: 10Gi
```

`<storage-class-name>` 填入叢集中的 StorageClass 名稱（以 `kubectl get storageclass` 查詢）。

```bash
kubectl apply -f sentinel-data-pvc.yaml
```

資料卷的大小為 `10Gi`：

- 事件資料庫有筆數上限與 TTL 控管（見 [Event Retention](../features/event-retention.md)），拓撲歷史最多保留 7 天
- Audit Log 沒有筆數上限，預設永久保留，保留多久就成長多久。保留期限在 [Event Retention](../features/event-retention.md#設定-audit-log-的保留期限) 設定，最小為 180 天。上游實測一百萬筆紀錄（包含變更前後物件的變更、登入、設定與被拒絕的請求）佔用 1871 MB，平均每筆 1961 bytes，`10Gi` 在 K8s Sentinel 的其他資料之外可以容納約五百萬筆
- Audit Log 最多一次增加 32 MiB，之後每小時增加 120 MiB。以這個速度成長時，`10Gi` 可以使用三天以上

資料卷的剩餘空間少於 64 MiB 時，K8s Sentinel 拒絕變更（HTTP `507`），見 [資料卷已滿](../limits-reference.md#資料卷已滿)。「**Settings → Audit Log**」右上方顯示紀錄佔用的大小與資料卷的剩餘空間。

---

## 步驟二：將 PVC 掛載至 K8s Sentinel Deployment

將 Deployment 的 `data` volume 從 `emptyDir` 改為 PVC：

```bash
kubectl -n sentinel-system patch deployment sentinel --patch '
spec:
  template:
    spec:
      volumes:
        - name: data
          emptyDir: null
          persistentVolumeClaim:
            claimName: sentinel-data
'
```

Deployment 會自動滾動重啟 Pod 並掛上新的儲存卷。`tmp` volume 只存放暫存檔，維持 `emptyDir`。

:::caution[升級時]
重新套用未修改的 `deploy/sentinel.yaml` 會把 `data` volume 還原為 `emptyDir`。升級前請先把 `deploy/sentinel.yaml` 中的 `emptyDir: {}` 改為下列內容再套用，見 [安裝概覽](./index.md#重新套用-deploysentinelyaml-的注意事項)：

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```
:::

---

## 步驟三：驗證

確認 Pod 正常啟動且 PVC 為 `Bound`：

```bash
kubectl get pods,pvc -n sentinel-system
```

登入 K8s Sentinel 並變更 `admin` 密碼，接著重啟 Pod：

```bash
kubectl -n sentinel-system rollout restart deployment sentinel
```

Pod 重啟後以新密碼登入成功，代表永久儲存設定完成。

---

## JWT_SECRET 環境變數

Session 簽署金鑰存在 `/data/sentinel/.jwt-secret`，掛載 PersistentVolume 後會隨資料目錄保留，不需要其他設定。

要由 Kubernetes Secret 管理這把金鑰時，設定環境變數 `JWT_SECRET`（至少 32 字元），它會取代 `.jwt-secret` 檔案：

```bash
kubectl -n sentinel-system create secret generic sentinel-jwt \
  --from-literal=jwt-secret="$(openssl rand -hex 32)"
```

```yaml
        env:
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: sentinel-jwt
              key: jwt-secret
```

值少於 32 字元時 K8s Sentinel 會拒絕啟動。
