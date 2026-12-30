---
id: ldap
title: 連接 LDAP 目錄
---

# 連接 LDAP 目錄

本頁說明如何讓 K8s Sentinel 連到一個 LDAP 目錄（OpenLDAP、389 Directory Server 或 FreeIPA），使用者之後就能在同一個登入畫面輸入該目錄的帳號與密碼登入。

這項功能在完成本頁之前是關閉的。操作需要 System 的 Manage 權限，且帳號必須能存取整個叢集。

連線設定完成後，還沒有任何 LDAP 帳號可以登入。哪些帳號可以登入、登入後能做什麼，依 [授權 LDAP 帳號與群組](./ldap-access.md) 設定。

LDAP 登入可以與 [Active Directory 登入](./active-directory.md) 同時啟用。兩者同時啟用時的行為見 [兩個目錄同時啟用](./ldap-concepts.md#兩個目錄同時啟用)。

## 開始之前

向目錄的管理員取得下列五項：

| 項目 | 說明 |
|---|---|
| **伺服器的名稱與加密方式** | LDAP 伺服器的 DNS 名稱，例如 `ldap.example.com`，以及它提供的加密方式：LDAPS（TCP 636）或 StartTLS（TCP 389） |
| **憑證的 SHA-256 指紋** | 伺服器憑證的 SHA-256 指紋，以及簽發它的 CA 憑證的 SHA-256 指紋。步驟一用它們核對 K8s Sentinel 從伺服器取得的憑證 |
| **Bind 帳號與密碼** | K8s Sentinel 用來讀取目錄的帳號，以它的 DN 表示，例如 `cn=sentinel,ou=services,dc=example,dc=com`。它必須能讀取與搜尋使用者與群組，不需要讀取使用者的密碼 |
| **Base DN** | 搜尋帳號與群組的起點，例如 `dc=example,dc=com` |
| **群組的種類與位置** | 群組的 object class（`groupOfNames`、`groupOfUniqueNames` 或 `posixGroup`），以及群組所在的分支，例如 `ou=groups,dc=example,dc=com` |

另外確認：

- K8s Sentinel 的 Pod 可以連到 LDAP 伺服器的 **TCP 636**（LDAPS）或 **TCP 389**（StartTLS）
- 已完成 [設定永久儲存（PV / PVC）](../installation/persistent-storage.md)。使用預設的 `emptyDir` 時，本頁的設定會在 Pod 被取代時消失

## 步驟一：填寫連線設定

進入「**Settings → Active Directory / LDAP**」，選擇頁面上方的 **LDAP** 分頁。**Connection** 區塊最上方的「**Let LDAP accounts sign in**」在步驟四之前保持不勾選。

在 **Connection** 區塊填寫：

1. **Encryption**：選擇伺服器提供的加密方式，`LDAPS` 或 `StartTLS`。選擇後 **Server URL** 的開頭會跟著改變：`LDAPS` 為 `ldaps://`，`StartTLS` 為 `ldap://`。
2. **Server URL**：伺服器的名稱與 Port。LDAPS 例如 `ldaps://ldap.example.com:636`，StartTLS 例如 `ldap://ldap.example.com:389`。
3. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。K8s Sentinel 連到 **Server URL**，並在欄位下方列出伺服器出示的憑證。
4. 核對 **SHA-256** 與管理員提供的伺服器憑證指紋相同。面板有 **CA SHA-256** 時，另外核對它與管理員提供的 CA 憑證指紋相同。
5. 按「**Trust**」。**CA certificate (PEM)** 與 **Certificate name (optional)** 會被填入。此時尚未儲存任何設定。
6. **Bind account**：Bind 帳號的 DN，例如 `cn=sentinel,ou=services,dc=example,dc=com`。
7. **Bind password**：Bind 帳號的密碼。
8. **Base DN**：例如 `dc=example,dc=com`。

![LDAP 分頁的 Connection 區塊，CA certificate 欄位下方的面板列出 Names、Issuer、Expires、SHA-256、Certificate name 與 Trusts，以及 Trust 與 Cancel 按鈕](/img/v0.99/features/ldap/get-from-server.png)

叢集的 DNS 解析不到伺服器的名稱時，在 **Server URL** 填入伺服器的 IP 位址（例如 `ldaps://192.0.2.20:636`）。面板的 **Certificate name** 顯示憑證上的名稱（例如 `ldap.example.com`），並標示 `Server URL has 192.0.2.20`。按「**Trust**」後，這個名稱會填入 **Certificate name (optional)**。

面板顯示錯誤訊息而沒有「**Trust**」時，這張憑證無法使用，見 [無法信任的憑證](./ldap-reference.md#無法信任的憑證)。

兩種加密方式都會驗證伺服器的憑證，在 TLS 建立之前不傳送任何資料。

## 步驟二：填寫帳號與群組的設定

**Accounts and groups** 區塊的四個欄位決定 K8s Sentinel 如何在目錄中找到帳號與群組。依目錄的種類填寫：

| 目錄 | Base DN | User name attribute | User filter | Groups |
|---|---|---|---|---|
| OpenLDAP，群組為 `groupOfNames` 或 `groupOfUniqueNames` | 目錄的 suffix，例如 `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |
| OpenLDAP，群組為 `posixGroup` | 目錄的 suffix，例如 `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by name (posixGroup)` |
| 389 Directory Server | 目錄的 suffix，例如 `dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |
| FreeIPA | `cn=accounts,dc=example,dc=com` | `uid` | `(objectClass=person)` | `Members by DN (groupOfNames, groupOfUniqueNames)` |

**User name attribute**、**User filter** 與 **Groups** 在新的安裝中已經是表中第一列的值。

在 **Group base DN** 填入群組所在的分支，例如 `ou=groups,dc=example,dc=com`。只有這個分支之下的項目會被當成群組。

每個欄位的完整說明見 [LDAP 設定參考](./ldap-reference.md)。

## 步驟三：測試連線

在 **Test** 區塊按「**Test**」。測試使用畫面上目前的內容，不需要先儲存。

連線成功時顯示：

```text
Connected, and the bind account was accepted.
```

接著在 **Username (optional)** 填入一個 LDAP 帳號的名稱（例如 `erin`），再按一次「**Test**」。結果會列出該帳號的 DN 與它所屬的群組，表示 K8s Sentinel 可以在 Base DN 之下找到帳號，並在 Group base DN 之下找到它的群組。測試不會要求任何人的密碼。

測試顯示錯誤時，依 [排除 LDAP 登入問題](./ldap-troubleshooting.md) 處理。

## 步驟四：啟用並儲存

1. 勾選 **Connection** 區塊最上方的「**Let LDAP accounts sign in**」。
2. 按「**Save**」。

儲存成功時顯示：

```text
LDAP settings saved. LDAP accounts sign in again.
```

重新整理頁面後，各欄位的內容仍在，**Bind password** 欄位是空的，並顯示提示文字 `Saved. Leave empty to keep it.`。

![Settings 的 LDAP 頁面，Connection 與 Accounts and groups 已填寫，Group access 有兩列以 DN 表示的群組](/img/v0.99/features/ldap/settings.png)

接著依 [授權 LDAP 帳號與群組](./ldap-access.md) 設定可以登入的帳號。

## 修改設定

修改任何欄位後按「**Save**」。**Bind password** 留空時，沿用已儲存的密碼。

變更下列任何一項時，必須在 **Bind password** 重新輸入 Bind 帳號的密碼，「**Test**」與「**Save**」都是如此：

- **Server URL** 的主機、Port 或加密方式
- **CA certificate (PEM)**
- **Certificate name (optional)**

每一次儲存都會讓所有 LDAP 帳號重新登入。經由群組取得存取權限的帳號會從 Users 列表消失，下次登入時再出現。Active Directory 帳號不受影響。

把設定改為指向另一個目錄之後，在「**Settings → Users**」檢查帶有 **LDAP** 標記的帳號：以名稱授權的角色會保留，而同一個名稱在另一個目錄中可能是另一個人。

## 停用 LDAP 登入

取消勾選「**Let LDAP accounts sign in**」，按「**Save**」。已登入的 LDAP 帳號會被登出，之後無法登入。本機帳號與 Active Directory 帳號不受影響。各欄位的內容與已儲存的 Bind 密碼都會保留。

## 刪除已儲存的 Bind 密碼

1. 取消勾選「**Let LDAP accounts sign in**」。
2. 清空 **Bind account**。
3. 按「**Save**」。

重新整理頁面後，**Bind password** 欄位不再顯示 `Saved. Leave empty to keep it.`。之後要再啟用 LDAP 登入，必須重新填入 **Bind account** 與 **Bind password**。
