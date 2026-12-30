---
id: ldap-troubleshooting
title: 排除 LDAP 登入問題
---

# 排除 LDAP 登入問題

本頁依症狀列出 LDAP 連線與登入失敗時的處理方式。前半是「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁的「**Test**」與「**Save**」顯示的錯誤，後半是使用者在登入畫面遇到的問題。

## Test 顯示憑證名稱不符

錯誤訊息含有下列其中一種文字：

```text
x509: cannot validate certificate for 192.0.2.20 because it doesn't contain any IP SANs
```

```text
x509: certificate is valid for ldap.example.com, not directory.example.com
```

**Server URL** 中的主機與伺服器憑證上的名稱不同。使用 StartTLS 時，同樣的訊息前面多了 `StartTLS:`。

在 **Certificate name (optional)** 填入憑證上的名稱（例如 `ldap.example.com`），再按「**Test**」。

## Test 顯示不明的 CA

錯誤訊息含有：

```text
x509: certificate signed by unknown authority
```

**CA certificate (PEM)** 的內容不是簽發伺服器憑證的那一個 CA。

1. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。
2. 核對面板的 **SHA-256** 與 **CA SHA-256** 和目錄的管理員提供的指紋相同。
3. 按「**Trust**」。
4. 在 **Bind password** 重新輸入 Bind 帳號的密碼。
5. 按「**Test**」，成功後按「**Save**」。

## Test 顯示憑證已經變更

錯誤訊息含有：

```text
the server's certificate is not the one in the settings, nor issued by it: the certificate has changed, or this is another server.
```

訊息接著列出伺服器出示的憑證、簽發者與 SHA-256 指紋。伺服器出示的憑證不是設定中信任的那一張，也不是它簽發的。在重新信任之前，經由這個目錄的登入都會失敗。

向目錄的管理員確認訊息中的指紋是伺服器目前的憑證，再執行下列步驟：

1. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。
2. 核對面板的 **SHA-256** 與 **CA SHA-256** 和目錄的管理員提供的指紋相同。
3. 按「**Trust**」。
4. 在 **Bind password** 重新輸入 Bind 帳號的密碼。
5. 按「**Test**」，成功後按「**Save**」。

## Test 顯示連不上伺服器

錯誤訊息以 `LDAP could not be reached:` 開頭，後面是連線失敗的原因，例如：

```text
LDAP could not be reached: dial tcp 192.0.2.20:636: connect: connection refused
```

依序確認：

1. **Server URL** 的主機與 Port 正確，且與 **Encryption** 相符：LDAPS 為 636，StartTLS 為 389。變更 **Encryption** 不會變更 URL 中的 Port。
2. K8s Sentinel 的 Pod 可以連到伺服器的這個 Port。節點的防火牆、叢集的 Network Policy 與伺服器前方的防火牆都必須放行。
3. 伺服器有憑證，並已啟用所選的加密方式。

伺服器接受連線但沒有回應時，「**Test**」在 10 秒後顯示逾時。

## Test 顯示 Bind 帳號被拒絕

錯誤訊息含有 `the bind account was refused:`，後面是伺服器的回覆，例如：

```text
LDAP could not be reached: the bind account was refused: LDAP Result Code 49 "Invalid Credentials":
```

在 **Bind account** 填入 Bind 帳號完整的 DN（例如 `cn=sentinel,ou=services,dc=example,dc=com`），在 **Bind password** 填入它的密碼，再按「**Test**」。

Bind 帳號被拒絕時，所有 LDAP 帳號的登入都會顯示 `LDAP could not be reached, so this account could not be checked. Local accounts still work.`。

## Test 或 Save 要求重新輸入 Bind 密碼

錯誤訊息：

```text
the bind password must be typed again for another server, CA certificate or certificate name
```

**Bind password** 是空的，而 **Server URL** 的主機、Port 或加密方式、**CA certificate (PEM)** 或 **Certificate name (optional)** 與已儲存的設定不同。已儲存的密碼只會送到儲存時的那一台伺服器。

在 **Bind password** 輸入 Bind 帳號的密碼，再按「**Test**」或「**Save**」。

## 儲存或測試時群組名稱被拒絕

**Group access** 中填入名稱的一列，在目錄中沒有對應到剛好一個群組。

沒有這個名稱的群組：

```text
the settings do not fit the directory: the mapping "platform-viewers": there is no group of that name under ou=groups,dc=example,dc=com
```

依序確認：

1. 名稱是群組 DN 開頭的 `cn`。
2. 群組位於 **Group base DN** 之下。**Group base DN** 留空時為 **Base DN**。
3. **Groups** 的選項與群組的 object class 相符，見 [群組的讀取方式](./ldap-reference.md#群組的讀取方式)。

有一個以上這個名稱的群組：

```text
the settings do not fit the directory: the mapping "platform-viewers": there are 2 groups of that name under dc=example,dc=com (cn=platform-viewers,ou=groups,dc=example,dc=com; cn=platform-viewers,ou=projects,dc=example,dc=com); give the DN of the one that is meant
```

訊息的括號中列出每一個同名群組的 DN。把 **Group base DN** 設為要授權的群組所在的分支（上例為 `ou=groups,dc=example,dc=com`），再按「**Save**」。同名的群組位於同一個分支之下時，在該列填入要授權的群組的 DN。

## 儲存或測試時 DN 被拒絕

錯誤訊息：

```text
the mapping "cn=platform-viewers,ou=projects,dc=example,dc=com" reads as a DN that is not under ou=groups,dc=example,dc=com, so no group could match it
```

**Group access** 中有一列是 DN，但它不在 **Group base DN** 之下，沒有群組會符合。

確認該列的 DN 沒有打錯。群組確實位於另一個分支時，把 **Group base DN** 改為涵蓋它的上層 DN。

## 儲存或測試時找不到 Group base DN

錯誤訊息：

```text
the settings do not fit the directory: the group base DN ou=teams,dc=example,dc=com was not found in the directory
```

目錄中沒有 **Group base DN** 這個項目。把 **Group base DN** 改為群組所在分支的 DN，再按「**Save**」。

## Test 找不到帳號或群組

**Test** 顯示 `No account named "<名稱>" was found under the base DN.`，或 **Groups** 沒有列出預期的群組。

找不到帳號時，依序確認：

1. 帳號位於 **Base DN** 之下。
2. **User name attribute** 是帳號名稱所在的屬性，且輸入的名稱是該屬性的值。
3. 帳號的項目符合 **User filter**。
4. Base DN 之下只有一個項目是這個名稱。有兩個時視為找不到。

沒有列出預期的群組時，依序確認：

1. 群組位於 **Group base DN** 之下。
2. **Groups** 的選項與群組的 object class 相符，見 [群組的讀取方式](./ldap-reference.md#群組的讀取方式)。
3. Bind 帳號可以讀取該群組。
4. **Groups** 為 `memberOf on the account` 時，伺服器會在帳號上寫入 `memberOf`，且 Bind 帳號可以讀取這個屬性。

## Test 顯示帳號所屬的群組過多

錯誤訊息含有：

```text
the account is in more groups than can be read
```

帳號所屬的群組超過 1000 個，或超過伺服器在一次回覆中願意列出的數量。這個帳號無法登入。OpenLDAP 的數量限制預設為 500，由目錄的管理員為 Bind 帳號調高。

## 使用者看到 Invalid username or password

LDAP 伺服器拒絕了這次登入，或 K8s Sentinel 無法把這個名稱對應到一個帳號。登入畫面不區分這些情況。

查看 K8s Sentinel 的 log 取得原因：

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: LDAP'
```

依 [帳號狀態與登入結果](./ldap-reference.md#帳號狀態與登入結果) 對照 log 中的文字。密碼必須在 LDAP 目錄變更。

log 中沒有這次登入，而 Active Directory 登入也已啟用時，在「**Settings → Audit Log**」查看這次登入的紀錄。原因為 `the name is an account in more than one directory` 時，依 [授權在兩個目錄中同名的帳號](./ldap-access.md#授權在兩個目錄中同名的帳號) 處理。

## 使用者看到帳號沒有被授權

登入畫面顯示：

```text
This LDAP account has not been given access to K8s Sentinel. Ask an administrator for it.
```

帳號與密碼正確，但該帳號在 Users 頁面沒有自己的角色，也不屬於 **Group access** 中的任何群組。

依 [授權 LDAP 帳號與群組](./ldap-access.md) 授權該帳號或它所屬的群組。要確認一個帳號屬於哪些群組，在「**Test**」的 **Username (optional)** 填入它的名稱。

## 使用者看到 LDAP 連不上

登入畫面顯示：

```text
LDAP could not be reached, so this account could not be checked. Local accounts still work.
```

K8s Sentinel 連不上 LDAP 伺服器，或 Bind 帳號被拒絕。Active Directory 登入也已啟用時，還沒有登入過的 Active Directory 帳號在這段期間同樣看到這個訊息，見 [其中一個目錄連不上時](./ldap-concepts.md#其中一個目錄連不上時)。

以本機的 Admin 帳號登入，在「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁按「**Test**」，依本頁前半對應的章節處理。

## 使用者看到 LDAP 設定錯誤

登入畫面顯示：

```text
LDAP sign-in is set up wrongly: its group base DN was not found. Ask an administrator.
```

**Group base DN** 的分支在設定儲存之後從目錄中移除了。所有 LDAP 帳號都無法登入。

以本機的 Admin 帳號登入，在「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁把 **Group base DN** 改為群組所在分支的 DN，按「**Save**」。

## 使用者看到設定剛被變更

登入畫面顯示：

```text
The sign-in settings were changed just now. Sign in again.
```

這次登入進行期間，管理員儲存了 LDAP 設定。再登入一次。

## 使用者看到 Too many attempts

登入畫面顯示：

```text
Too many attempts. Try again in a minute.
```

同一個來源位址在一分鐘內的登入嘗試達到上限。密碼錯誤與沒有被授權的登入會計入，因目錄連不上而失敗的登入不計入。許多人經由同一個位址（例如共用的 proxy）登入時，會共用這個上限。

等待一分鐘後再登入。K8s Sentinel 位於會設定 `X-Forwarded-For` 的 Proxy 或 Ingress 後方時，依 [登入參考](../login-reference.md#來源-ip) 設定 `TRUST_PROXY_HEADERS`。
