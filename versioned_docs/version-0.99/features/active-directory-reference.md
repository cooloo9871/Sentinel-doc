---
id: active-directory-reference
title: Active Directory 設定參考
---

# Active Directory 設定參考

「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁頁面的欄位、檢查、測試結果，以及 Active Directory 帳號登入時的名稱寫法與帳號狀態對照。

查看這個頁面需要 System 的 View 權限，修改、測試與儲存需要 System 的 Manage 權限。被限制在部分 Namespace 的帳號看不到這個頁面。

## 頁面

Active Directory 與 LDAP 的設定在同一個頁面「**Settings → Active Directory / LDAP**」，頁面上方的 **Active Directory** 與 **LDAP** 分頁決定顯示哪一個目錄的設定。

| 項目 | 內容 |
|---|---|
| 分頁的作用 | 只決定顯示哪一個目錄的設定。兩個目錄各自啟用、測試與儲存，可以同時啟用 |
| 切換分頁 | 在一個分頁輸入而尚未儲存的內容，在顯示另一個分頁時保留 |
| 網址 | `/settings/directories/ad` 是 Active Directory，`/settings/directories/ldap` 是 LDAP |
| 沒有指定目錄的網址 | 開啟已啟用的那一個目錄。兩個都啟用或都沒有啟用時開啟 Active Directory |
| v0.98.0 以前的網址 | `/settings/directory` 與 `/settings/ldap` 會轉到對應的分頁 |

## Connection

| 欄位 | 內容 |
|---|---|
| **Let Active Directory accounts sign in** | 勾選並儲存後，Active Directory 帳號才能登入。未勾選時其餘欄位可以不完整 |
| **Server URL** | 網域控制站的位址，格式為 `ldaps://主機[:Port]`，例如 `ldaps://dc01.example.com:636`。只接受 `ldaps`，只能填一台伺服器 |
| **Certificate name (optional)** | 驗證伺服器憑證時使用的名稱。Server URL 中的主機是 IP 位址，或與憑證上的名稱不同時填寫 |
| **CA certificate (PEM)** | 簽發網域控制站憑證的 CA 憑證，PEM 格式。以「**Get from server**」填入，見 [Get from server](#get-from-server)。伺服器的憑證一律會被驗證，沒有關閉驗證的選項。留空時以 K8s Sentinel 容器內的系統根憑證驗證 |
| **Bind account** | K8s Sentinel 用來讀取目錄的帳號，例如 `svc-sentinel@example.com`。一般的網域帳號，不需要特殊權限。在 Active Directory 登入停用的狀態下清空這個欄位並儲存，會一併刪除已儲存的 Bind 密碼；啟用的狀態下不接受空的 Bind 帳號 |
| **Bind password** | Bind 帳號的密碼。儲存後不會再顯示，欄位改為顯示提示文字 `Saved. Leave empty to keep it.`；Bind account 有值時，留空儲存會沿用已儲存的密碼，輸入另一個值則取代它。已儲存的密碼刪除後，欄位不再顯示這段提示文字，啟用 Active Directory 登入前必須重新輸入密碼。已儲存的密碼只會送到儲存時的那一台伺服器，見 [Bind 密碼必須重新輸入的情況](#bind-密碼必須重新輸入的情況) |
| **Base DN** | 搜尋帳號與群組的起點，例如 `DC=example,DC=com`。搜尋涵蓋它之下的整個子樹 |

連線行為：

| 項目 | 值 |
|---|---|
| 通訊協定 | LDAPS，TLS 1.2 以上 |
| 建立連線的時限 | 10 秒，包含 TLS 交握 |
| 每個操作的逾時 | 10 秒 |
| 一次登入或一次 Test 的時限 | 20 秒，包含向網域控制站提出的所有請求 |
| 伺服器數量 | 一台。連不上時不會改試另一台 |
| Referral | 不追蹤。伺服器回覆 referral 時當成錯誤 |

### Get from server

**CA certificate (PEM)** 右上方的「**Get from server**」連到 **Server URL**，並在欄位下方的面板列出網域控制站出示的憑證。

| 面板的欄位 | 內容 |
|---|---|
| **Names** | 憑證上的名稱 |
| **Issuer** | 簽發這張憑證的 CA |
| **Expires** | 憑證的到期時間 |
| **SHA-256** | 網域控制站憑證的 SHA-256 指紋 |
| **Certificate name** | 之後每一次連線用來核對憑證的名稱。與 **Server URL** 的主機不同時，旁邊標示 `Server URL has <主機>` |
| **Trusts** | 按下「**Trust**」後會被信任的憑證：`This certificate`，或一張 CA 憑證的名稱加上 `(CA)` |
| **CA SHA-256** | 只在信任的是 CA 憑證時出現：該 CA 憑證的 SHA-256 指紋 |

| 按鈕 | 行為 |
|---|---|
| **Trust** | 填入 **CA certificate (PEM)** 與 **Certificate name (optional)**。按「**Save**」之前不會儲存任何設定 |
| **Cancel** | 關閉面板，不變更任何欄位 |

| 項目 | 行為 |
|---|---|
| 取得憑證時送出的內容 | 只有 TLS 交握。不送出 Bind 帳號，也不送出密碼 |
| 權限 | System 的 Manage |
| 稽核紀錄 | 每一次取得是一筆 `Get the Active Directory server's certificate` |
| 信任的憑證 | 網域控制站送出的憑證鏈中最上層的 CA，因此這個 CA 之後簽發給網域控制站的憑證也會被接受。網域控制站沒有送出自己的 CA 時，信任的是網域控制站本身的憑證，而且只有這一張 |
| 網域控制站本身的憑證就是 CA（例如自簽憑證） | 顯示為 CA，並以 CA 信任：它簽發的憑證也會被接受 |
| K8s Sentinel 已經信任的公開 CA 簽發的憑證 | 不需要信任任何憑證，**CA certificate (PEM)** 維持空白 |
| **Certificate name** 的值 | 憑證帶有 **Server URL** 的主機時留空。否則是憑證上的一個名稱，依序選擇：帶有網域的 DNS 名稱、IP 位址、短名稱，最後是 `localhost` |
| **Server URL** 的主機是名稱，而面板標示 `Server URL has <主機>` | 這張憑證屬於另一個名稱，不是輸入的那一個。信任之前必須確認連到的是正確的伺服器 |
| 信任之後的連線 | 每一次登入與每一次 Test 都以這張憑證、名稱與有效期間核對，無法關閉 |
| 網域控制站之後出示另一張憑證，而且不是信任的憑證所簽發 | 經由這個目錄的登入停止，「**Test**」顯示憑證已經變更與新憑證的指紋，見 [Test 顯示憑證已經變更](./active-directory-troubleshooting.md#test-顯示憑證已經變更)。信任的是網域控制站本身的憑證時，網域控制站每一次更換憑證都會如此 |
| 已儲存的 Bind 密碼 | 新的 CA 憑證或憑證名稱視為另一台伺服器，必須重新輸入密碼 |

### 無法信任的憑證

下列憑證在面板中顯示原因，沒有「**Trust**」，因為信任之後也不會有任何連線被接受：

| 憑證 | 面板顯示的原因 |
|---|---|
| 已經過期 | `the certificate expired on <時間>, so no connection to this server would be accepted; it needs a new certificate` |
| 尚未生效 | `the certificate is not valid before <時間>, so no connection to this server would be accepted` |
| 沒有 subject alternative name | 以 `the certificate has no subject alternative name` 開頭。subject 中的 common name 不會被當成伺服器的名稱 |
| 只有萬用字元名稱，而 **Server URL** 的主機是 IP 位址 | `the certificate is for <名稱> and the server URL has <位址>: put the server's DNS name in the server URL` |
| 不是伺服器用的憑證 | 以 `Sentinel could not verify this certificate even with it trusted` 開頭 |

網域控制站沒有出示任何憑證時，訊息以 `presented no certificate` 結尾。沒有 LDAPS 憑證的網域控制站會在 TCP 636 接受連線後直接結束連線。

### Bind 密碼必須重新輸入的情況

**Bind password** 留空時，下列任何一項與已儲存的設定不同，「**Test**」與「**Save**」都以 `the bind password must be typed again for another server, CA certificate or certificate name` 拒絕：

| 項目 | 視為不同的情況 |
|---|---|
| **Server URL** | 主機或 Port 不同。主機的英文字母大小寫不算不同 |
| **CA certificate (PEM)** | 內容不同 |
| **Certificate name (optional)** | 內容不同 |

## Group access

每一列把一個 Active Directory 群組對應到一個角色與一組 Namespace。

| 欄位 | 內容 |
|---|---|
| **AD group (name or DN)** | 群組的名稱或 DN，必填 |
| **Role** | 成員取得的角色：`admin`、`viewer` 或自訂角色。新增一列時為 `viewer` |
| **Whole cluster** | 成員可以存取整個叢集。新增一列時選擇的是這一項 |
| **Selected namespaces** | 成員只能存取勾選的 Namespace。選擇後列出叢集的 Namespace，每一個帶有勾選框，與 Users 頁面相同。沒有勾選任何 Namespace 時無法儲存 |
| 叢集中已經不存在的 Namespace | 群組已經取得、而叢集已經沒有的 Namespace 仍然列出並維持勾選，直到取消勾選 |
| 上、下箭頭 | 調整該列的順序 |
| 垃圾桶 | 移除該列 |

沒有任何一列時，頁面顯示 `No groups.`，只有在 Users 頁面加入的帳號可以登入。

### API 中的存取範圍

`PUT /api/settings/directory` 與 `POST /api/settings/directory/test` 的每一列群組以 `namespaces` 或 `wholeCluster` 表示存取範圍，兩者只能有一個。下列是 body 中的 `mappings`：

```json
{
  "mappings": [
    {"group": "CN=Platform-Admins,OU=Teams,DC=example,DC=com", "role": "admin", "wholeCluster": true},
    {"group": "CN=Platform-Viewers,OU=Teams,DC=example,DC=com", "role": "viewer", "namespaces": ["payments", "shop"]}
  ]
}
```

| 內容 | 結果 |
|---|---|
| `"wholeCluster": true`，沒有 `namespaces` | 整個叢集 |
| `namespaces` 有值，沒有 `wholeCluster` | 這些 Namespace |
| 沒有 `namespaces`，也沒有 `wholeCluster` | `400`，`the mapping "<群組>" has no namespace: tick at least one, or give it the whole cluster` |
| 兩者都有 | `400`，`the mapping "<群組>" is for the whole cluster and for namespaces: it is one or the other` |

`GET /api/settings/directory` 回傳 `wholeCluster`。v0.98.0 以前，空的 `namespaces` 代表整個叢集。資料目錄中的檔案格式沒有改變。

### 群組的比對

**AD group** 欄位的內容會與帳號所屬的每一個群組比對。欄位的內容是 DN 還是名稱，決定比對的方式：

| 欄位的內容 | 範例 | 符合的群組 |
|---|---|---|
| DN | `CN=Platform-Admins,OU=Teams,DC=example,DC=com` | DN 相同的那一個群組。只與群組的 DN 比對，不與名稱比對 |
| 名稱 | `Platform-Admins` | CN（Active Directory 管理工具顯示的名稱）或 `sAMAccountName` 為這個名稱的每一個群組，不論它位於 Base DN 之下的哪一個 OU |

- 比對時，`A` 到 `Z` 的大小寫不算不同。比對 DN 時空白也不算不同。ASCII 以外的字母必須與 Active Directory 中的寫法相同，外形相似的字母（`K` 與 Kelvin 符號、`s` 與長 s）是不同的字母
- 帳號所屬的群組包含巢狀群組：帳號屬於群組 A，群組 A 屬於群組 B，則帳號也算群組 B 的成員
- 只會找到 Base DN 之下的群組
- 沒有群組會符合的一列在儲存時被拒絕：不在 Base DN 之下的 DN，以及同時含有 `=` 與 `,` 但不是 DN 的內容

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
| `the mapping "<DN>" reads as a DN that is not under <Base DN>, so no group could match it` | Group access 有一列是 DN，但不在 Base DN 之下 |
| `the mapping "<內容>" is neither a group's name nor a DN, so no group could match it` | Group access 有一列同時含有 `=` 與 `,`，但不是 DN |
| `there is no role named "<角色>"` | Group access 有一列的角色不存在 |
| `the server URL is required` | 啟用或測試時 Server URL 是空的 |
| `the bind account and its password are required` | 啟用或測試時沒有 Bind 帳號或密碼 |
| `the base DN is required` | 啟用或測試時 Base DN 是空的 |
| `the bind password must be typed again for another server, CA certificate or certificate name` | Bind password 留空，而伺服器、CA 憑證或憑證名稱與已儲存的不同 |

儲存成功後，所有 Active Directory 帳號的 Session 結束，儲存之前的 Session 不再有效。經由群組取得存取權限的帳號會從 Users 列表移除，下次登入時重新加入。以名稱授權的帳號保留它的角色。LDAP 帳號不受影響。

## 登入名稱的寫法

Active Directory 帳號在登入畫面的 **Username** 可以輸入三種寫法：

| 寫法 | 範例 | K8s Sentinel 的處理 |
|---|---|---|
| 登入名稱 | `alice` | 以 `sAMAccountName` 搜尋 |
| 使用者主體名稱（UPN） | `alice@example.com` | 以 `userPrincipalName` 搜尋 |
| 網域加登入名稱 | `EXAMPLE\alice` | 取反斜線之後的部分，以 `sAMAccountName` 搜尋 |

不論以哪一種寫法登入，帳號在 K8s Sentinel 中的名稱都是它的 `sAMAccountName` 轉為小寫，例如 `alice`。Users 頁面與 Audit Log 顯示的是這個名稱。

下列情況視為找不到帳號：

| 情況 |
|---|
| Base DN 之下有兩個帳號符合同一個名稱 |
| 登入名稱轉為小寫後，是 Active Directory 中另一個帳號的名稱 |

兩個帳號是否相同，依 Active Directory 回覆的內容判斷，只有 `A` 到 `Z` 視為與小寫相同。只差一個外形相似字母的登入名稱（`K` 與 Kelvin 符號、`s` 與長 s）是不同的名稱，不會被當成另一個帳號。

LDAP 登入也已啟用時，一個名稱向哪一個目錄檢查，見 [兩個目錄同時啟用時的登入](./ldap-reference.md#兩個目錄同時啟用時的登入)。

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
| 輸入的名稱對應到的帳號與一個本機帳號或 LDAP 帳號同名 | `Invalid username or password` | `"<名稱>" is an account from elsewhere (local)` 或 `(LDAP)` |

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
| 儲存本頁的設定 | `Set Active Directory settings`，列出每一個變更的欄位在變更前後的值，不含 Bind 密碼 |
| 按「Test」 | `Test Active Directory settings` |
| Active Directory 帳號的登入嘗試 | `Sign in (Active Directory)` |

見 [Audit Log 參考](./audit-log.md)。
