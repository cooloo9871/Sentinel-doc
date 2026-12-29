---
id: login-reference
title: 登入參考
---

# 登入參考

登入畫面的欄位、預設帳號、失敗訊息與登入的安全機制。操作步驟見 [登入 K8s Sentinel](./login.md)。

## 登入畫面

| 欄位 | 內容 |
|---|---|
| **Username** | 本機帳號的名稱、Active Directory 帳號的登入名稱（寫法見 [登入名稱的寫法](./features/active-directory-reference.md#登入名稱的寫法)），或 LDAP 帳號的名稱（見 [登入名稱](./features/ldap-reference.md#登入名稱)） |
| **Password** | 該帳號的密碼 |
| **Sign in** | 送出 |

本機帳號、Active Directory 帳號與 LDAP 帳號使用同一個畫面。輸入的名稱先當成本機帳號檢查；不是本機帳號，且 Active Directory 登入或 LDAP 登入已啟用時，才向目錄檢查。與本機帳號同名的名稱不會向任何目錄檢查。兩個目錄同時啟用時向哪一個檢查，見 [兩個目錄同時啟用時的登入](./features/ldap-reference.md#兩個目錄同時啟用時的登入)。

## 預設帳號

| 欄位 | 預設值 |
|------|--------|
| **Username** | `admin` |
| **Password** | `admin` |

## 首次登入的強制變更密碼

以預設的 `admin` / `admin` 登入後，必須先設定新密碼才能進入主控台。

| 欄位 | 說明 |
|---|---|
| **New password** | 新密碼，至少 8 個字元 |
| **Confirm new password** | 再次輸入新密碼 |
| **Set password and continue** | 儲存新密碼並進入主控台 |

- 這個畫面不要求輸入目前的密碼。旗標清除後，變更自己的密碼需要輸入目前的密碼
- 由伺服器端強制執行：旗標清除之前，後端只允許查詢自身帳號資訊與變更自身密碼兩個 API
- 密碼變更完成後旗標即清除

## 登入失敗的訊息

| 訊息 | HTTP 狀態碼 | 原因 |
|---|---|---|
| `Invalid username or password` | 401 | 帳號或密碼錯誤。目錄帳號被它的目錄拒絕時也顯示這個訊息，包含帳號被停用、被鎖定、密碼已到期等狀態，見 Active Directory 的 [帳號狀態與登入結果](./features/active-directory-reference.md#帳號狀態與登入結果) 與 LDAP 的 [帳號狀態與登入結果](./features/ldap-reference.md#帳號狀態與登入結果)。在 Active Directory 與 LDAP 目錄中都是帳號、且還沒有被指定屬於哪一個目錄的名稱也顯示這個訊息 |
| `This Active Directory account has not been given access to K8s Sentinel. Ask an administrator for it.` | 403 | Active Directory 帳號與密碼正確，但該帳號在 K8s Sentinel 沒有自己的角色，也不屬於任何已授權的群組 |
| `This LDAP account has not been given access to K8s Sentinel. Ask an administrator for it.` | 403 | LDAP 帳號與密碼正確，但該帳號在 K8s Sentinel 沒有自己的角色，也不屬於任何已授權的群組 |
| `Active Directory could not be reached, so this account could not be checked. Local accounts still work.` | 503 | K8s Sentinel 連不上網域控制站，或 Bind 帳號被拒絕。本機帳號仍可登入 |
| `LDAP could not be reached, so this account could not be checked. Local accounts still work.` | 503 | K8s Sentinel 連不上 LDAP 伺服器，或 Bind 帳號被拒絕。本機帳號仍可登入 |
| `LDAP sign-in is set up wrongly: its group base DN was not found. Ask an administrator.` | 503 | 目錄中沒有 LDAP 設定的 Group base DN。所有 LDAP 帳號都無法登入 |
| `The sign-in settings were changed just now. Sign in again.` | 503 | 這次登入進行期間，管理員儲存了該目錄的設定。再登入一次 |
| `Too many attempts. Try again in a minute.` | 429 | 同一個來源位址的登入嘗試超過速率限制 |
| `A sign-in from this address is under way. Try again in a moment.` | 429 | 同一個來源位址已有一個登入正在進行。帳號與密碼沒有被檢查 |
| `K8s Sentinel is busy with sign-ins. Try again in a moment.` | 503 | 等待檢查的登入已達上限。帳號與密碼沒有被檢查 |
| `Could not reach K8s Sentinel. Check the connection and try again.` | 無 | 瀏覽器連不到 K8s Sentinel |
| `Sign-in failed: the server answered HTTP <狀態碼>. The username and password were not checked.` | 其他 | 請求在到達 K8s Sentinel 之前或處理時失敗，帳號與密碼沒有被檢查 |

## 登入安全機制

| 機制 | 說明 |
|---|---|
| **登入速率限制** | 同一個來源 IP 在一分鐘內最多 5 次登入嘗試，之後的嘗試被拒絕，直到這一分鐘結束。登入成功會清除計數。以來源 IP 而不是帳號計數。目錄帳號的 `401` 與 `403` 計入；因目錄連不上或設定剛被變更而失敗的登入（`503`）不計入 |
| **同時檢查的登入** | 一個來源 IP 同時只進行一個登入，所有來源合計同時檢查三個密碼。超過時登入以 `429` 或 `503` 拒絕，沒有被檢查，不計入上述的 5 次，見 [登入](./limits-reference.md#登入) |
| **登入稽核** | 每一次登入嘗試（成功與失敗）都記錄在 [Audit Log](./features/audit-log.md)，包含目標帳號與來源 IP。被限流的嘗試與沒有被檢查的嘗試不記錄。密碼不會被記錄 |
| **目錄的時限** | 一次登入向 Active Directory 與 LDAP 目錄提出的所有請求合計 20 秒，建立一條連線的時限是 10 秒。瀏覽器離開時，進行中的請求隨之結束 |
| **Session 屬於一個帳號** | 帳號被刪除之前的 Session，以及目錄設定儲存之前的 Session，之後不再有效，即使之後建立了同名的帳號，或同名的帳號來自另一個目錄 |
| **JWT 認證** | 登入成功後 token 存於 `HttpOnly` cookie，網頁中的程式碼無法讀取，瀏覽器在後續每次 API 請求自動帶入。Token 逾期（Session Timeout 預設為 3600 秒）即登出。[`JWT_SECRET` 環境變數](./installation/persistent-storage.md#jwt_secret-環境變數)固定簽署金鑰後，Pod 重啟不會造成全員登出 |

## 來源 IP

速率限制與稽核記錄的來源 IP 預設取自連線本身（`RemoteAddr`）。

K8s Sentinel 部署在會設定 `X-Forwarded-For` 的 Proxy 或 Ingress 後方時，在 Sentinel 容器設定環境變數 `TRUST_PROXY_HEADERS=true`，來源 IP 才會是真實的用戶端。

## 經由 Rancher 開啟

K8s Sentinel 可以經由 Rancher 開啟，由 Rancher 透過 Kubernetes API Server 的 service proxy 轉送。Service 維持安裝時的 ClusterIP（Port 80），不需要任何設定。操作步驟見 [經由 Rancher 開啟 K8s Sentinel](./login.md#經由-rancher-開啟-k8s-sentinel)。

Rancher 的「**Service Discovery > Services**」中，`sentinel` 這一列 **Target** 欄的連結開啟的網址為：

```text
https://<rancher>/k8s/clusters/<cluster-id>/api/v1/namespaces/sentinel-system/services/http:sentinel:80/proxy/
```

| 項目 | 說明 |
|---|---|
| `<rancher>` | Rancher 的位址 |
| `<cluster-id>` | 叢集在 Rancher 中的 id，也就是該叢集頁面網址 `/dashboard/c/<cluster-id>/...` 中的那一段 |
| **Target** 欄的連結文字 | Service 的叢集 IP 與 Port |
| Namespace 篩選器 | 頁面上方的 Namespace 篩選器必須包含 `sentinel-system`，`sentinel` 這一列才會出現 |
| Service 被改為 NodePort 時 | **Target** 欄的連結改為 node port，直接連到節點，不經過 Rancher。上面的網址仍然可用 |

以上是 Rancher 2.13 顯示的內容。

- 以這種方式開啟時，先登入 Rancher，再登入 K8s Sentinel
- 本機帳號、Active Directory 帳號與 LDAP 帳號都可以這樣登入，不需要額外的設定
- 經由同一個 Rancher 位址開啟的兩個 K8s Sentinel 共用同一個登入 cookie：登入其中一個會登出另一個
- 其他的 reverse proxy 必須讓 K8s Sentinel 位於專屬主機名稱的根路徑
