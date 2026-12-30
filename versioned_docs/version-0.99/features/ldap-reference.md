---
id: ldap-reference
title: LDAP 設定參考
---

# LDAP 設定參考

「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁頁面的欄位、檢查、測試結果，以及 LDAP 帳號登入時的名稱、帳號狀態與兩個目錄同時啟用時的對照。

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
| **Let LDAP accounts sign in** | 勾選並儲存後，LDAP 帳號才能登入。未勾選時其餘欄位可以不完整 |
| **Encryption** | `LDAPS` 或 `StartTLS`。這個欄位就是 Server URL 的開頭：選擇 `LDAPS` 時改為 `ldaps://`，選擇 `StartTLS` 時改為 `ldap://`。Port 不會跟著改變 |
| **Server URL** | 伺服器的位址。`ldaps://主機[:Port]` 為 LDAPS，沒有 Port 時為 636。`ldap://主機[:Port]` 為 StartTLS，沒有 Port 時為 389。只能填一台伺服器 |
| **Certificate name (optional)** | 驗證伺服器憑證時使用的名稱。Server URL 中的主機是 IP 位址，或與憑證上的名稱不同時填寫 |
| **CA certificate (PEM)** | 簽發伺服器憑證的 CA 憑證，PEM 格式。以「**Get from server**」填入，見 [Get from server](#get-from-server)。伺服器的憑證一律會被驗證，沒有關閉驗證的選項。留空時以 K8s Sentinel 容器內的系統根憑證驗證 |
| **Bind account** | K8s Sentinel 用來讀取目錄的帳號，以 DN 表示，例如 `cn=sentinel,ou=services,dc=example,dc=com`。在 LDAP 登入停用的狀態下清空這個欄位並儲存，會一併刪除已儲存的 Bind 密碼；啟用的狀態下不接受空的 Bind 帳號 |
| **Bind password** | Bind 帳號的密碼。儲存後不會再顯示，欄位改為顯示提示文字 `Saved. Leave empty to keep it.`；Bind account 有值時，留空儲存會沿用已儲存的密碼，輸入另一個值則取代它。已儲存的密碼只會送到儲存時的那一台伺服器，見 [Bind 密碼必須重新輸入的情況](#bind-密碼必須重新輸入的情況) |
| **Base DN** | 搜尋帳號的起點，例如 `dc=example,dc=com`。搜尋涵蓋它之下的整個子樹。Group base DN 留空時，也是搜尋群組的起點 |

連線行為：

| 項目 | 值 |
|---|---|
| 通訊協定 | LDAPS 或 StartTLS，TLS 1.2 以上 |
| 未加密的 LDAP | 沒有。StartTLS 在 TLS 建立之前不傳送任何資料；不接受 StartTLS 的伺服器不會收到任何請求 |
| 建立連線的時限 | 10 秒，包含 StartTLS 與 TLS 交握 |
| 每個操作的逾時 | 10 秒 |
| 一次登入或一次 Test 的時限 | 20 秒，包含向目錄提出的所有請求 |
| 伺服器數量 | 一個目錄、一個伺服器位址。連不上時不會改試另一台 |
| Bind 的方式 | 以 Bind 帳號與密碼。不支援匿名 bind 與 SASL |

### Get from server

**CA certificate (PEM)** 右上方的「**Get from server**」連到 **Server URL**，並在欄位下方的面板列出伺服器出示的憑證。LDAPS 與 StartTLS 都可以使用。

| 面板的欄位 | 內容 |
|---|---|
| **Names** | 憑證上的名稱 |
| **Issuer** | 簽發這張憑證的 CA |
| **Expires** | 憑證的到期時間 |
| **SHA-256** | 伺服器憑證的 SHA-256 指紋 |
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
| 稽核紀錄 | 每一次取得是一筆 `Get the LDAP server's certificate` |
| 信任的憑證 | 伺服器送出的憑證鏈中最上層的 CA，因此這個 CA 之後簽發給伺服器的憑證也會被接受。伺服器沒有送出自己的 CA 時，信任的是伺服器本身的憑證，而且只有這一張 |
| 伺服器本身的憑證就是 CA（例如自簽憑證） | 顯示為 CA，並以 CA 信任：它簽發的憑證也會被接受 |
| K8s Sentinel 已經信任的公開 CA 簽發的憑證 | 不需要信任任何憑證，**CA certificate (PEM)** 維持空白 |
| **Certificate name** 的值 | 憑證帶有 **Server URL** 的主機時留空。否則是憑證上的一個名稱，依序選擇：帶有網域的 DNS 名稱、IP 位址、短名稱，最後是 `localhost` |
| **Server URL** 的主機是名稱，而面板標示 `Server URL has <主機>` | 這張憑證屬於另一個名稱，不是輸入的那一個。信任之前必須確認連到的是正確的伺服器 |
| 信任之後的連線 | 每一次登入與每一次 Test 都以這張憑證、名稱與有效期間核對，無法關閉 |
| 伺服器之後出示另一張憑證，而且不是信任的憑證所簽發 | 經由這個目錄的登入停止，「**Test**」顯示憑證已經變更與新憑證的指紋，見 [Test 顯示憑證已經變更](./ldap-troubleshooting.md#test-顯示憑證已經變更)。信任的是伺服器本身的憑證時，伺服器每一次更換憑證都會如此 |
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

伺服器沒有出示任何憑證時，訊息以 `presented no certificate` 結尾。

### Bind 密碼必須重新輸入的情況

**Bind password** 留空時，下列任何一項與已儲存的設定不同，「**Test**」與「**Save**」都以 `the bind password must be typed again for another server, CA certificate or certificate name` 拒絕：

| 項目 | 視為不同的情況 |
|---|---|
| **Server URL** | 主機、Port 或加密方式（`ldaps://` 與 `ldap://`）不同。主機的英文字母大小寫不算不同 |
| **CA certificate (PEM)** | 內容不同 |
| **Certificate name (optional)** | 內容不同 |

## Accounts and groups

| 欄位 | 預設值 | 內容 |
|---|---|---|
| **User name attribute** | `uid` | 帳號名稱所在的屬性。必須是屬性的名稱：以英文字母開頭，只含英文字母、數字與 `-` |
| **User filter** | `(objectClass=person)` | 項目必須符合才會被當成帳號的 LDAP 篩選條件，以括號包住。不符合的項目無法登入 |
| **Groups** | `Members by DN (groupOfNames, groupOfUniqueNames)` | 目錄記錄群組成員的方式，見 [群組的讀取方式](#群組的讀取方式) |
| **Group base DN** | 空白 | 讀取群組的起點，例如 `ou=groups,dc=example,dc=com`。只有它之下的項目是群組。留空時為 Base DN，欄位以提示文字顯示 Base DN |

**User name attribute** 與 **User filter** 清空後儲存，會回到預設值。

### 群組的讀取方式

| Groups 的選項 | 被當成群組的項目 | 成員的記錄方式 | 適用的目錄 |
|---|---|---|---|
| `Members by DN (groupOfNames, groupOfUniqueNames)` | object class 為 `groupOfNames` 或 `groupOfUniqueNames` 的項目 | 群組的 `member` 或 `uniqueMember` 列出成員的 DN | OpenLDAP、389 Directory Server、FreeIPA |
| `Members by name (posixGroup)` | object class 為 `posixGroup` 的項目 | 群組的 `memberUid` 列出成員的 `uid`。不論 User name attribute 為何，比對的都是帳號的 `uid` | 使用 `posixGroup` 的目錄 |
| `memberOf on the account` | 帳號的 `memberOf` 列出的項目中，位於 Group base DN 之下、object class 為 `groupOfNames` 或 `groupOfUniqueNames`，且 Bind 帳號可以讀取的項目 | 帳號自己的 `memberOf` | 389 Directory Server、FreeIPA |

- 不論哪一種方式，只有 Group base DN 之下的項目是群組
- 其他 object class 的項目即使有 `member` 屬性，也不是群組
- 群組的名稱是它的 DN 開頭的 `cn`。項目另外帶有的其他 `cn` 值不是它的名稱

### 巢狀群組

| Groups 的選項 | 群組中的群組 |
|---|---|
| `Members by DN (groupOfNames, groupOfUniqueNames)` | 計入，不限層數。K8s Sentinel 自行沿著群組逐層查詢，每個群組只讀取一次，互相包含的群組不會造成無限迴圈 |
| `memberOf on the account` | 計入。伺服器在帳號上列出的群組，以及那些群組的 `memberOf` 列出的群組都會讀取。FreeIPA 與 389 Directory Server 在帳號上列出巢狀群組，OpenLDAP 只列出直接所屬的群組 |
| `Members by name (posixGroup)` | 不計入。`posixGroup` 不能包含群組 |

帳號所屬的群組（包含巢狀群組）超過 1000 個，或超過伺服器在一次回覆中願意列出的數量時，帳號被拒絕登入，不會只依一部分群組決定。OpenLDAP 的數量限制預設為 500。登入畫面顯示 `Invalid username or password`，原因在 K8s Sentinel 的 log 與「**Test**」的結果。

## Group access

每一列把一個 LDAP 群組對應到一個角色與一組 Namespace。

| 欄位 | 內容 |
|---|---|
| **LDAP group (name or DN)** | 群組的名稱或 DN，必填。儲存後顯示的是群組的 DN |
| **Role** | 成員取得的角色：`admin`、`viewer` 或自訂角色。新增一列時為 `viewer` |
| **Whole cluster** | 成員可以存取整個叢集。新增一列時選擇的是這一項 |
| **Selected namespaces** | 成員只能存取勾選的 Namespace。選擇後列出叢集的 Namespace，每一個帶有勾選框，與 Users 頁面相同。沒有勾選任何 Namespace 時無法儲存 |
| 叢集中已經不存在的 Namespace | 群組已經取得、而叢集已經沒有的 Namespace 仍然列出並維持勾選，直到取消勾選 |
| 上、下箭頭 | 調整該列的順序 |
| 垃圾桶 | 移除該列 |

沒有任何一列時，頁面顯示 `No groups.`，只有在 Users 頁面加入的帳號可以登入。

### API 中的存取範圍

`PUT /api/settings/ldap` 與 `POST /api/settings/ldap/test` 的每一列群組以 `namespaces` 或 `wholeCluster` 表示存取範圍，兩者只能有一個。下列是 body 中的 `mappings`：

```json
{
  "mappings": [
    {"group": "cn=platform-admins,ou=groups,dc=example,dc=com", "role": "admin", "wholeCluster": true},
    {"group": "cn=platform-viewers,ou=groups,dc=example,dc=com", "role": "viewer", "namespaces": ["payments", "shop"]}
  ]
}
```

| 內容 | 結果 |
|---|---|
| `"wholeCluster": true`，沒有 `namespaces` | 整個叢集 |
| `namespaces` 有值，沒有 `wholeCluster` | 這些 Namespace |
| 沒有 `namespaces`，也沒有 `wholeCluster` | `400`，`the mapping "<群組>" has no namespace: tick at least one, or give it the whole cluster` |
| 兩者都有 | `400`，`the mapping "<群組>" is for the whole cluster and for namespaces: it is one or the other` |

`GET /api/settings/ldap` 回傳 `wholeCluster`。v0.98.0 以前，空的 `namespaces` 代表整個叢集。資料目錄中的檔案格式沒有改變。

### 群組的儲存與比對

群組一律以 DN 儲存。登入時，欄位中的 DN 與帳號所屬的每一個群組的 DN 比對，不比對名稱。

| 欄位中填入的內容 | LDAP 登入已啟用時按「Save」 |
|---|---|
| 群組的名稱（它的 DN 開頭的 `cn`） | K8s Sentinel 在 Group base DN 之下，依 Groups 的選項查詢這個名稱的群組。剛好一個時，儲存該群組的 DN，欄位改為顯示這個 DN。沒有或超過一個時拒絕儲存 |
| Group base DN 之下的 DN | 依輸入的內容儲存，不向目錄查詢。不是任何群組的 DN 也會被儲存，不會給任何人角色 |
| 不在 Group base DN 之下的 DN | 拒絕儲存 |

- 「**Test**」以畫面上的內容做相同的查詢與檢查
- LDAP 登入停用時，名稱依輸入的內容儲存，在啟用 LDAP 登入並儲存時才查詢
- 設定中有群組名稱或 Group base DN 時，儲存需要目錄回應。只有 DN 且 Group base DN 留空的設定，不需要目錄回應即可儲存
- 比對 DN 時，空白與 `A` 到 `Z` 的大小寫不算不同。ASCII 以外的字母必須與目錄中的寫法相同
- `memberOf on the account` 時，名稱在 object class 為 `groupOfNames` 或 `groupOfUniqueNames` 的項目中查詢

## Test

「**Test**」以畫面上目前的內容測試，不論是否已經儲存，也不論「**Let LDAP accounts sign in**」是否勾選。Bind password 留空時使用已儲存的密碼。

| 結果 | 意義 |
|---|---|
| `Connected, and the bind account was accepted.` | 已連上伺服器，憑證通過驗證，Bind 帳號登入成功 |
| `No account named "<名稱>" was found under the base DN.` | 連線成功，但 Base DN 之下沒有符合 User filter、且 User name attribute 為 **Username** 所填名稱的項目，或有兩個這樣的項目 |
| `Account <名稱>` 與下一行的 DN | 找到的帳號，以及它在目錄中的 DN |
| `is disabled in LDAP and cannot sign in` | 該帳號的 `nsAccountLock` 為 `true`（389 Directory Server 與 FreeIPA 停用帳號的方式） |
| `Groups: ...` | 該帳號所屬的群組（包含巢狀群組），沒有時為 `none` |
| `By its groups: role <角色>, whole cluster.` 或 `... namespaces <清單>.` | Group access 給這個帳號的角色與範圍 |
| `In no group listed above. It can sign in only if it is added on the Users page.` | 該帳號不屬於 Group access 中的任何群組 |
| 紅色的錯誤訊息 | 設定未通過檢查，或連線、Bind、搜尋失敗。訊息內容是失敗的原因 |

沒有填 **Username** 時，「**Test**」不搜尋帳號，因此不會檢查 Base DN 是否存在。

## 儲存與測試時的檢查

不需要目錄回應的檢查：

| 訊息 | 條件 |
|---|---|
| `the server URL must look like ldaps://ldap.example.com, or ldap://ldap.example.com for StartTLS` | Server URL 不是 `ldaps://` 或 `ldap://` 開頭，或沒有主機 |
| `the server URL names one server; several are not tried in turn` | Server URL 含有逗號 |
| `the CA certificate is not a PEM certificate` | CA certificate 的內容不是 PEM 憑證 |
| `the user name attribute must be an attribute's name, such as uid` | User name attribute 不是屬性的名稱 |
| `the user filter must be an LDAP filter in brackets, such as (objectClass=person)` | User filter 不是以括號包住的 LDAP 篩選條件 |
| `the group base DN must be a DN, such as ou=groups,dc=example,dc=com` | Group base DN 不是 DN |
| `every mapping needs a group` | Group access 有一列的群組是空的 |
| `the mapping "<DN>" reads as a DN that is not under <Group base DN>, so no group could match it` | Group access 有一列是 DN，但不在 Group base DN（留空時為 Base DN）之下 |
| `there is no role named "<角色>"` | Group access 有一列的角色不存在 |
| `the server URL is required` | 啟用或測試時 Server URL 是空的 |
| `the bind account and its password are required` | 啟用或測試時沒有 Bind 帳號或密碼 |
| `the base DN is required` | 啟用或測試時 Base DN 是空的 |
| `the bind password must be typed again for another server, CA certificate or certificate name` | Bind password 留空，而伺服器、CA 憑證或憑證名稱與已儲存的不同 |

向目錄查詢後的檢查，訊息以 `the settings do not fit the directory:` 開頭：

| 訊息 | 條件 |
|---|---|
| `the mapping "<名稱>": there is no group of that name under <Group base DN>` | Group base DN 之下沒有這個名稱的群組 |
| `the mapping "<名稱>": there are <數量> groups of that name under <Group base DN> (<各群組的 DN>); give the DN of the one that is meant` | Group base DN 之下有一個以上這個名稱的群組 |
| `the mapping "<名稱>": there are more than 20 groups of that name under <Group base DN>; give the DN of the one that is meant` | 這個名稱的群組超過 20 個 |
| `the group base DN <DN> was not found in the directory` | 目錄中沒有 Group base DN 這個項目 |

目錄連不上時，訊息以 `LDAP could not be reached:` 開頭。

儲存成功後，所有 LDAP 帳號的 Session 結束，儲存之前的 Session 不再有效。經由群組取得存取權限的帳號會從 Users 列表移除，下次登入時重新加入。以名稱授權的帳號保留它的角色。Active Directory 帳號不受影響。

## 登入名稱

LDAP 帳號在登入畫面的 **Username** 輸入 User name attribute 的值，例如 `erin`。K8s Sentinel 在 Base DN 之下搜尋符合 User filter 且該屬性等於輸入名稱的項目。

帳號在 K8s Sentinel 中的名稱是該屬性的值轉為小寫。Users 頁面與 Audit Log 顯示的是這個名稱。

下列情況視為找不到帳號：

| 情況 |
|---|
| Base DN 之下有兩個項目符合同一個名稱 |
| 項目的 User name attribute 有兩個值 |
| 名稱含有 `/` 或 `\` |
| 名稱轉為小寫後，是目錄中另一個項目的名稱 |
| 輸入的名稱含有 `\`。`EXAMPLE\name` 是 Active Directory 的寫法，不會向 LDAP 檢查 |

密碼是空的時，登入在詢問目錄之前就被拒絕。

## 帳號狀態與登入結果

LDAP 伺服器拒絕帳號登入時，不論原因為何，登入畫面都顯示 `Invalid username or password`。實際的原因只寫在 K8s Sentinel 的 log。

| 帳號的狀態 | 登入畫面顯示 | log 中的原因 |
|---|---|---|
| 密碼錯誤 | `Invalid username or password` | `invalid credentials:` 加上伺服器的回覆，例如 `LDAP Result Code 49 "Invalid Credentials"` |
| 找不到帳號 | `Invalid username or password` | `invalid credentials: no such account` |
| 帳號被伺服器停用或鎖定 | `Invalid username or password` | 伺服器回覆密碼錯誤時與第一列相同。389 Directory Server 與 FreeIPA 以其他代碼回覆時為 `the server would not sign the account in, and did not say the password is wrong:` 加上伺服器的回覆 |
| 帳號所屬的群組超過可以讀取的數量 | `Invalid username or password` | `the account is in more groups than can be read:` 加上原因 |
| 帳號的名稱與一個本機帳號或 Active Directory 帳號相同 | `Invalid username or password` | `"<名稱>" is an account from elsewhere (local)` 或 `(Active Directory)` |
| 密碼被目錄標記為須變更 | 伺服器接受這次 bind 時登入成功 | 無 |

- 密碼原則屬於目錄：在 K8s Sentinel 登入畫面輸入的錯誤密碼會計入目錄的鎖定次數
- LDAP 帳號的密碼無法在 K8s Sentinel 變更

登入畫面的其他訊息見 [登入參考](../login-reference.md#登入失敗的訊息)。

## 兩個目錄同時啟用時的登入

Active Directory 登入與 LDAP 登入同時啟用時，一個不是本機帳號的名稱向哪一個目錄檢查：

| 輸入的名稱 | 結果 |
|---|---|
| K8s Sentinel 已經有這個名稱的帳號（列在 Users 頁面） | 只向該帳號所屬的目錄檢查，不論名稱的寫法（大小寫、`EXAMPLE\name`），也不論另一個目錄是否連得上 |
| 已經有帳號，但它所屬的目錄已停用 | 拒絕，顯示 `Invalid username or password` |
| 沒有帳號，兩個目錄都回應，只有一個目錄有這個名稱 | 向該目錄檢查 |
| 沒有帳號，兩個目錄都有這個名稱 | 拒絕，顯示 `Invalid username or password`。Audit Log 的紀錄為 `Sign in`，原因為 `the name is an account in more than one directory; give the one that is meant a role by name on the Users page` |
| 沒有帳號，其中一個目錄連不上 | 拒絕（HTTP `503`），訊息指出連不上的目錄，例如 `LDAP could not be reached, so this account could not be checked. Local accounts still work.` |
| 沒有帳號，以 `EXAMPLE\name` 輸入 | 向 Active Directory 檢查。K8s Sentinel 仍會詢問 LDAP 是否也有這個名稱，等待最多 10 秒：LDAP 回答有時，視為兩個目錄都有；LDAP 沒有回應時，Active Directory 帳號登入並取得這個名稱 |
| 沒有帳號，名稱含有 `@` | 與一般名稱相同，等待兩個目錄回應 |

- 在決定向哪一個目錄檢查之前，密碼不會送到任何一個目錄
- 因目錄連不上而被拒絕的登入（`503`）不計入該位址一分鐘 5 次的登入嘗試

## log 的格式

LDAP 登入失敗時，K8s Sentinel 寫入一行 log，內容在時間之後以 `auth: LDAP` 開頭。查看方式：

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: LDAP'
```

| 情況 | log 的內容 |
|---|---|
| 伺服器拒絕這組帳號與密碼 | `auth: LDAP sign-in of "erin" refused: invalid credentials: <伺服器的回覆>` |
| 帳號沒有被授權 | `auth: LDAP sign-in of "frank" refused: no role given by name and in no mapped group` |
| 連不上伺服器，或 Bind 帳號被拒絕 | `auth: LDAP sign-in of "erin" failed: LDAP could not be reached: <原因>` |
| 目錄中沒有 Group base DN | `auth: LDAP sign-in of "erin" failed: the settings do not fit the directory: the group base DN <DN> was not found in the directory` |

範例：

```text
auth: LDAP sign-in of "dave" refused: invalid credentials: LDAP Result Code 49 "Invalid Credentials":
```

## 儲存位置

| 檔案 | 內容 |
|---|---|
| `/data/sentinel/ldap.json` | 本頁的所有設定，包含 Bind 帳號的密碼。只有 K8s Sentinel 的使用者可以讀取 |
| `/data/sentinel/users.json` | 已經授權或登入過的 LDAP 帳號，以及它們的角色與 Namespace。不含 LDAP 帳號的密碼 |

兩個檔案都位於資料目錄，見 [設定永久儲存（PV / PVC）](../installation/persistent-storage.md)。

## 稽核紀錄

| 操作 | Audit Log 的 Action |
|---|---|
| 儲存本頁的設定 | `Set LDAP settings`，列出每一個變更的欄位在變更前後的值，不含 Bind 密碼 |
| 按「Test」 | `Test LDAP settings` |
| LDAP 帳號的登入嘗試 | `Sign in (LDAP)` |

LDAP 帳號的紀錄在名稱旁帶有 **LDAP** 標記。見 [Audit Log 參考](./audit-log.md)。
