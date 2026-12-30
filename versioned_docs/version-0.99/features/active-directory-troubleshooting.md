---
id: active-directory-troubleshooting
title: 排除 Active Directory 登入問題
---

# 排除 Active Directory 登入問題

本頁依症狀列出 Active Directory 連線與登入失敗時的處理方式。前半是「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁的「**Test**」顯示的錯誤，後半是使用者在登入畫面遇到的問題。

## Test 顯示憑證名稱不符

錯誤訊息含有下列其中一種文字：

```text
x509: cannot validate certificate for 192.0.2.10 because it doesn't contain any IP SANs
```

```text
x509: certificate is valid for dc01.example.com, not dc.example.com
```

**Server URL** 中的主機與網域控制站憑證上的名稱不同。網域控制站的憑證記載的是它的 DNS 名稱，不是 IP 位址。

在 **Certificate name (optional)** 填入憑證上的名稱（例如 `dc01.example.com`），再按「**Test**」。

## Test 顯示不明的 CA

錯誤訊息含有：

```text
x509: certificate signed by unknown authority
```

**CA certificate (PEM)** 的內容不是簽發網域控制站憑證的那一個 CA。

1. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。
2. 核對面板的 **SHA-256** 與 **CA SHA-256** 和Active Directory 管理員提供的指紋相同。
3. 按「**Trust**」。
4. 在 **Bind password** 重新輸入 Bind 帳號的密碼。
5. 按「**Test**」，成功後按「**Save**」。

## Test 顯示憑證已經變更

錯誤訊息含有：

```text
the server's certificate is not the one in the settings, nor issued by it: the certificate has changed, or this is another server.
```

訊息接著列出網域控制站出示的憑證、簽發者與 SHA-256 指紋。網域控制站出示的憑證不是設定中信任的那一張，也不是它簽發的。在重新信任之前，經由這個目錄的登入都會失敗。

向Active Directory 管理員確認訊息中的指紋是網域控制站目前的憑證，再執行下列步驟：

1. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。
2. 核對面板的 **SHA-256** 與 **CA SHA-256** 和Active Directory 管理員提供的指紋相同。
3. 按「**Trust**」。
4. 在 **Bind password** 重新輸入 Bind 帳號的密碼。
5. 按「**Test**」，成功後按「**Save**」。

## Test 顯示連不上伺服器

錯誤訊息以 `Active Directory could not be reached:` 開頭，後面是連線失敗的原因，例如：

```text
Active Directory could not be reached: ... dial tcp 192.0.2.10:636: i/o timeout
```

依序確認：

1. **Server URL** 的主機與 Port 正確。
2. K8s Sentinel 的 Pod 可以連到網域控制站的 TCP 636。節點的防火牆、叢集的 Network Policy 與網域控制站前方的防火牆都必須放行。
3. 網域控制站有 LDAPS 憑證。沒有憑證的網域控制站不會在 636 回應。網域必須有憑證授權單位（AD CS），或在網域控制站上手動安裝伺服器憑證。

網域控制站沒有回應時，建立連線在 10 秒後逾時，一次「**Test**」最多 20 秒。

## Test 顯示 Bind 帳號被拒絕

錯誤訊息含有 `the bind account was refused:`，後面是原因，例如：

```text
Active Directory could not be reached: the bind account was refused: wrong password (...)
```

原因的文字與 [帳號狀態與登入結果](./active-directory-reference.md#帳號狀態與登入結果) 表格中的相同，例如 `wrong password`、`the password has expired`、`the account is locked out`。

在 Active Directory 修正 Bind 帳號的狀態，或在 **Bind account** 與 **Bind password** 填入正確的帳號與密碼，再按「**Test**」。

Bind 帳號被拒絕時，所有 Active Directory 帳號的登入都會顯示 `Active Directory could not be reached, so this account could not be checked. Local accounts still work.`。

## Test 或 Save 要求重新輸入 Bind 密碼

錯誤訊息：

```text
the bind password must be typed again for another server, CA certificate or certificate name
```

**Bind password** 是空的，而 **Server URL** 的主機或 Port、**CA certificate (PEM)** 或 **Certificate name (optional)** 與已儲存的設定不同。已儲存的密碼只會送到儲存時的那一台伺服器。

在 **Bind password** 輸入 Bind 帳號的密碼，再按「**Test**」或「**Save**」。

## Test 顯示 Referral

錯誤訊息含有：

```text
LDAP Result Code 10 "Referral"
```

**Base DN** 不屬於 **Server URL** 這台伺服器的網域。K8s Sentinel 不追蹤 referral。

把 **Base DN** 改為這台網域控制站所屬網域的 DN（例如網域 `example.com` 為 `DC=example,DC=com`），再按「**Test**」。

## 儲存時顯示 Server URL 只能填一台

錯誤訊息：

```text
the server URL names one server; several are not tried in turn
```

**Server URL** 中填了以逗號分隔的多個位址。K8s Sentinel 只使用一個伺服器位址。

只填入一個位址。有多台網域控制站時，填入一個會連到存活那一台的名稱。

## 儲存時群組被拒絕

錯誤訊息為下列其中一種：

```text
the mapping "CN=Platform-Admins,OU=Teams,DC=example,DC=org" reads as a DN that is not under DC=example,DC=com, so no group could match it
```

```text
the mapping "CN=Platform-Admins,OU" is neither a group's name nor a DN, so no group could match it
```

**Group access** 中有一列不會符合任何群組：它是不在 **Base DN** 之下的 DN，或是打錯的 DN。

把該列改為群組正確的 DN，再按「**Save**」。

## Test 找不到帳號或群組

**Test** 顯示 `No account named "<名稱>" was found under the base DN.`，或 **Groups** 沒有列出預期的群組。

K8s Sentinel 只搜尋 **Base DN** 之下的帳號與群組。確認該帳號與群組在目錄中的位置位於 Base DN 之下，必要時把 **Base DN** 改為涵蓋兩者的上層 DN。

## 使用者看到 Invalid username or password

Active Directory 拒絕了這次登入。原因可能是密碼錯誤，也可能是帳號被停用、被鎖定、密碼已到期或須變更密碼。登入畫面不區分這些情況。

查看 K8s Sentinel 的 log 取得原因：

```bash
kubectl -n sentinel-system logs deployment/sentinel | grep 'auth: Active Directory'
```

依 [帳號狀態與登入結果](./active-directory-reference.md#帳號狀態與登入結果) 對照 log 中的文字，在 Active Directory 修正帳號的狀態。密碼必須在 Active Directory 變更。

log 中沒有這次登入，而 LDAP 登入也已啟用時，在「**Settings → Audit Log**」查看這次登入的紀錄。原因為 `the name is an account in more than one directory` 時，依 [授權在兩個目錄中同名的帳號](./ldap-access.md#授權在兩個目錄中同名的帳號) 處理。

## 使用者看到帳號沒有被授權

登入畫面顯示：

```text
This Active Directory account has not been given access to K8s Sentinel. Ask an administrator for it.
```

![登入畫面顯示這個 Active Directory 帳號沒有被授權的訊息](/img/features/active-directory/sign-in-no-access.png)

帳號與密碼正確，但該帳號在 Users 頁面沒有自己的角色，也不屬於 **Group access** 中的任何群組。

依 [授權 Active Directory 帳號與群組](./active-directory-access.md) 授權該帳號或它所屬的群組。要確認一個帳號屬於哪些群組，在「**Test**」的 **Username (optional)** 填入它的名稱。

## 使用者看到 Active Directory 連不上

登入畫面顯示：

```text
Active Directory could not be reached, so this account could not be checked. Local accounts still work.
```

K8s Sentinel 連不上網域控制站，或 Bind 帳號被拒絕。LDAP 登入也已啟用時，還沒有登入過的 LDAP 帳號在這段期間同樣看到這個訊息，見 [其中一個目錄連不上時](./ldap-concepts.md#其中一個目錄連不上時)。

以本機的 Admin 帳號登入，在「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁按「**Test**」，依本頁前半對應的章節處理。

## 使用者看到設定剛被變更

登入畫面顯示：

```text
The sign-in settings were changed just now. Sign in again.
```

這次登入進行期間，管理員儲存了 Active Directory 設定。再登入一次。

## 使用者看到 Too many attempts

登入畫面顯示：

```text
Too many attempts. Try again in a minute.
```

同一個來源位址在一分鐘內的登入嘗試達到上限。密碼錯誤與沒有被授權的登入會計入，因 Active Directory 連不上而失敗的登入不計入。許多人經由同一個位址（例如共用的 proxy）登入時，會共用這個上限。

等待一分鐘後再登入。K8s Sentinel 位於會設定 `X-Forwarded-For` 的 Proxy 或 Ingress 後方時，依 [登入參考](../login-reference.md#來源-ip) 設定 `TRUST_PROXY_HEADERS`。
