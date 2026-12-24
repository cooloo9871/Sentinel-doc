---
id: active-directory-reference
title: Active Directory 設定參考
---

# Active Directory 設定參考

「**Settings → Active Directory**」頁面的欄位、檢查、測試結果，以及 Active Directory 帳號登入時的名稱寫法與帳號狀態對照。

查看這個頁面需要 System 的 View 權限，修改、測試與儲存需要 System 的 Manage 權限。被限制在部分 Namespace 的帳號看不到這個頁面。

## Connection

| 欄位 | 內容 |
|---|---|
| **Let Active Directory accounts sign in** | 勾選後，Active Directory 帳號才能登入。未勾選時其餘欄位可以不完整 |
| **Server URL** | 網域控制站的位址，格式為 `ldaps://主機[:Port]`，例如 `ldaps://dc01.example.com:636`。只接受 `ldaps`，只能填一台伺服器 |
| **Certificate name (optional)** | 驗證伺服器憑證時使用的名稱。Server URL 中的主機是 IP 位址，或與憑證上的名稱不同時填寫 |
| **CA certificate (PEM)** | 簽發網域控制站憑證的 CA 憑證，PEM 格式。伺服器的憑證一律會被驗證，沒有關閉驗證的選項。留空時以 K8s Sentinel 容器內的系統根憑證驗證 |
| **Bind account** | K8s Sentinel 用來讀取目錄的帳號，例如 `svc-sentinel@example.com`。一般的網域帳號，不需要特殊權限。在 Active Directory 登入停用的狀態下清空這個欄位並儲存，會一併刪除已儲存的 Bind 密碼；啟用的狀態下不接受空的 Bind 帳號 |
| **Bind password** | Bind 帳號的密碼。儲存後不會再顯示，欄位改為顯示提示文字 `Saved. Leave empty to keep it.`；Bind account 有值時，留空儲存會沿用已儲存的密碼，輸入另一個值則取代它。已儲存的密碼刪除後，欄位不再顯示這段提示文字，啟用 Active Directory 登入前必須重新輸入密碼 |
| **Base DN** | 搜尋帳號與群組的起點，例如 `DC=example,DC=com`。搜尋涵蓋它之下的整個子樹 |

連線行為：

| 項目 | 值 |
|---|---|
| 通訊協定 | LDAPS，TLS 1.2 以上 |
| 連線逾時 | 5 秒 |
| 每個操作的逾時 | 10 秒 |
| 伺服器數量 | 一台。連不上時不會改試另一台 |
| Referral | 不追蹤。伺服器回覆 referral 時當成錯誤 |

## Group access

每一列把一個 Active Directory 群組對應到一個角色與一組 Namespace。

| 欄位 | 內容 |
|---|---|
| **AD group (name or DN)** | 群組的名稱或 DN，必填 |
| **Role** | 成員取得的角色：`admin`、`viewer` 或自訂角色。新增一列時為 `viewer` |
| **Namespaces** | 成員可存取的 Namespace，以逗號分隔。留空表示整個叢集，欄位顯示 `Whole cluster` |
| 上、下箭頭 | 調整該列的順序 |
| 垃圾桶 | 移除該列 |

沒有任何一列時，頁面顯示 `No groups.`，只有在 Users 頁面加入的帳號可以登入。

### 群組名稱的比對

**AD group** 欄位的內容會與帳號所屬的每一個群組比對，符合下列任何一項即為符合，不分大小寫：

| 比對的對象 | 範例 |
|---|---|
| 群組的 CN，也就是 Active Directory 管理工具顯示的名稱 | `Platform-Admins` |
| 群組的 `sAMAccountName` | `Platform-Admins` |
| 群組的 DN | `CN=Platform-Admins,OU=Teams,DC=example,DC=com` |

- 帳號所屬的群組包含巢狀群組：帳號屬於群組 A，群組 A 屬於群組 B，則帳號也算群組 B 的成員
- 只會找到 Base DN 之下的群組

## Test

「**Test**」以畫面上目前的內容測試，不論是否已經儲存。Bind password 留空時使用已儲存的密碼。

| 結果 | 意義 |
|---|---|
| `Connected, and the bind account was accepted.` | 已連上伺服器，憑證通過驗證，Bind 帳號登入成功 |
| `No account named "<名稱>" was found under the base DN.` | 連線成功，但 Base DN 之下找不到 **Username** 填入的帳號 |
| `Account <名稱>` 與下一行的 DN | 找到的帳號，以及它在目錄中的 DN |
| `is disabled in Active Directory and cannot sign in` | 該帳號在 Active Directory 中已停用 |
| `Groups: ...` | 該帳號所屬的群組（包含巢狀群組），沒有時為 `none` |
| `By its groups: role <角色>, whole cluster.` 或 `... namespaces <清單>.` | Group access 給這個帳號的角色與範圍 |
| `In no group listed above. It can sign in only if it is added on the Users page.` | 該帳號不屬於 Group access 中的任何群組 |
| 紅色的錯誤訊息 | 設定未通過檢查，或連線、Bind、搜尋失敗。訊息內容是失敗的原因 |

## 儲存與測試時的檢查

| 訊息 | 條件 |
|---|---|
| `the server URL must look like ldaps://dc.example.com (only ldaps is accepted)` | Server URL 不是 `ldaps://` 開頭，或沒有主機 |
| `the server URL names one server; several are not tried in turn` | Server URL 含有逗號 |
| `the CA certificate is not a PEM certificate` | CA certificate 的內容不是 PEM 憑證 |
| `every mapping needs a group` | Group access 有一列的群組是空的 |
| `there is no role named "<角色>"` | Group access 有一列的角色不存在 |
| `the server URL is required` | 啟用或測試時 Server URL 是空的 |
| `the bind account and its password are required` | 啟用或測試時沒有 Bind 帳號或密碼 |
| `the base DN is required` | 啟用或測試時 Base DN 是空的 |

儲存成功後，所有 Active Directory 帳號的 Session 結束。經由群組取得存取權限的帳號會從 Users 列表移除，下次登入時重新加入。

## 登入名稱的寫法

Active Directory 帳號在登入畫面的 **Username** 可以輸入三種寫法：

| 寫法 | 範例 | K8s Sentinel 的處理 |
|---|---|---|
| 登入名稱 | `alice` | 以 `sAMAccountName` 搜尋 |
| 使用者主體名稱（UPN） | `alice@example.com` | 以 `userPrincipalName` 搜尋 |
| 網域加登入名稱 | `EXAMPLE\alice` | 取反斜線之後的部分，以 `sAMAccountName` 搜尋 |

不論以哪一種寫法登入，帳號在 K8s Sentinel 中的名稱都是它的 `sAMAccountName` 轉為小寫，例如 `alice`。Users 頁面與 Audit Log 顯示的是這個名稱。

Base DN 之下有兩個帳號符合同一個名稱時，視為找不到帳號。

## 帳號狀態與登入結果

Active Directory 拒絕帳號登入時，不論原因為何，登入畫面都顯示 `Invalid username or password`。實際的原因只寫在 K8s Sentinel 的 log。

| 帳號的狀態 | 登入畫面顯示 | log 中的原因 |
|---|---|---|
| 密碼錯誤 | `Invalid username or password` | `wrong password` |
| 找不到帳號 | `Invalid username or password` | `no such account` |
| 帳號已停用 | `Invalid username or password` | `the account is disabled` |
| 帳號被鎖定 | `Invalid username or password` | `the account is locked out` |
| 密碼已到期 | `Invalid username or password` | `the password has expired` |
| 下次登入須變更密碼 | `Invalid username or password` | `the password must be changed first` |
| 帳號已到期 | `Invalid username or password` | `the account has expired` |
| 不在允許的登入時段 | `Invalid username or password` | `not allowed to sign in at this time` |
| 有登入工作站的限制 | `Invalid username or password` | `not allowed to sign in from this machine` |
| 帳號所屬的群組過多，Active Directory 拒絕登入 | `Invalid username or password` | `the account is in too many groups for Active Directory to sign it in` |
| 輸入的名稱對應到的帳號與一個本機帳號同名 | `Invalid username or password` | `"<名稱>" is a local account` |

密碼已到期或須變更的帳號無法在 K8s Sentinel 變更密碼。密碼必須在 Active Directory 變更。

登入畫面的其他訊息（沒有被授權、Active Directory 連不上、嘗試次數過多）見 [登入參考](../login-reference.md#登入失敗的訊息)。

## log 的格式

Active Directory 登入失敗時，K8s Sentinel 寫入一行 log，內容在時間之後以 `auth: Active Directory` 開頭。查看方式：

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: Active Directory'
```

| 情況 | log 的內容 |
|---|---|
| Active Directory 拒絕這組帳號與密碼 | `auth: Active Directory sign-in of "alice" refused: invalid credentials: <原因> (<Active Directory 的回覆>)` |
| 帳號沒有被授權 | `auth: Active Directory sign-in of "alice" refused: no role given by name and in no mapped group` |
| 連不上伺服器，或 Bind 帳號被拒絕 | `auth: Active Directory sign-in of "alice" failed: Active Directory could not be reached: <原因>` |

`<原因>` 是上一節表格中的文字。括號內是 Active Directory 原始的回覆，其中 `data` 之後的代碼是 Active Directory 的子代碼，例如 `data 775` 表示帳號被鎖定。

範例：

```text
auth: Active Directory sign-in of "alice" refused: invalid credentials: the account is locked out (LDAP Result Code 49 "Invalid Credentials": ... data 775, ...)
```

## 儲存位置

| 檔案 | 內容 |
|---|---|
| `/data/sentinel/directory.json` | 本頁的所有設定，包含 Bind 帳號的密碼。只有 K8s Sentinel 的使用者可以讀取 |
| `/data/sentinel/users.json` | 已經授權或登入過的 Active Directory 帳號，以及它們的角色與 Namespace。不含 Active Directory 帳號的密碼 |

兩個檔案都位於資料目錄，見 [設定永久儲存（PV / PVC）](../installation/persistent-storage.md)。

## 稽核紀錄

| 操作 | Audit Log 的 Action |
|---|---|
| 儲存本頁的設定 | `Set Active Directory settings` |
| 按「Test」 | `Test Active Directory settings` |
| Active Directory 帳號的登入嘗試 | `Sign in (Active Directory)` |

見 [Audit Log 參考](./audit-log.md)。
