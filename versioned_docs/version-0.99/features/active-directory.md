---
id: active-directory
title: 連接 Active Directory
---

# 連接 Active Directory

本頁說明如何讓 K8s Sentinel 連到 Active Directory 的網域控制站，使用者之後就能在同一個登入畫面輸入 Active Directory 的帳號與密碼登入。

這項功能在完成本頁之前是關閉的。操作需要 System 的 Manage 權限，且帳號必須能存取整個叢集。

連線設定完成後，還沒有任何 Active Directory 帳號可以登入。哪些帳號可以登入、登入後能做什麼，依 [授權 Active Directory 帳號與群組](./active-directory-access.md) 設定。

Active Directory 登入可以與 [LDAP 登入](./ldap.md) 同時啟用。兩者同時啟用時的行為見 [兩個目錄同時啟用](./ldap-concepts.md#兩個目錄同時啟用)。

## 開始之前

向 Active Directory 管理員取得下列四項：

| 項目 | 說明 |
|---|---|
| **網域控制站的名稱** | 網域控制站的 DNS 名稱，例如 `dc01.example.com`。網域控制站必須有 LDAPS 憑證：網域有憑證授權單位（AD CS），或已經手動安裝伺服器憑證，否則它不會在 TCP 636 回應 |
| **憑證的 SHA-256 指紋** | 網域控制站憑證的 SHA-256 指紋，以及簽發它的 CA 憑證的 SHA-256 指紋。步驟一用它們核對 K8s Sentinel 從網域控制站取得的憑證 |
| **Bind 帳號與密碼** | 一個一般的網域帳號，K8s Sentinel 用它讀取目錄。不需要任何特殊權限，密碼必須設為不會到期 |
| **Base DN** | 搜尋帳號與群組的起點，例如 `DC=example,DC=com` |

另外確認：

- K8s Sentinel 的 Pod 可以連到網域控制站的 **TCP 636**
- 已完成 [設定永久儲存（PV / PVC）](../installation/persistent-storage.md)。使用預設的 `emptyDir` 時，本頁的設定會在 Pod 被取代時消失

## 步驟一：填寫連線設定

進入「**Settings → Active Directory / LDAP**」，選擇頁面上方的 **Active Directory** 分頁。**Connection** 區塊最上方的「**Let Active Directory accounts sign in**」在步驟三之前保持不勾選。

在 **Connection** 區塊填寫：

1. **Server URL**：`ldaps://` 加上網域控制站的名稱與 Port，例如 `ldaps://dc01.example.com:636`。
2. 按 **CA certificate (PEM)** 右上方的「**Get from server**」。K8s Sentinel 連到 **Server URL**，並在欄位下方列出網域控制站出示的憑證。
3. 核對 **SHA-256** 與管理員提供的網域控制站憑證指紋相同。面板有 **CA SHA-256** 時，另外核對它與管理員提供的 CA 憑證指紋相同。
4. 按「**Trust**」。**CA certificate (PEM)** 與 **Certificate name (optional)** 會被填入。此時尚未儲存任何設定。
5. **Bind account**：Bind 帳號，例如 `svc-sentinel@example.com`。
6. **Bind password**：Bind 帳號的密碼。
7. **Base DN**：例如 `DC=example,DC=com`。

![Active Directory 分頁的 Connection 區塊，CA certificate 欄位下方的面板列出 Names、Issuer、Expires、SHA-256、Certificate name 與 Trusts，以及 Trust 與 Cancel 按鈕](/img/v0.99/features/active-directory/get-from-server.png)

叢集的 DNS 解析不到網域控制站的名稱時，在 **Server URL** 填入網域控制站的 IP 位址（例如 `ldaps://192.0.2.10:636`）。面板的 **Certificate name** 顯示憑證上的名稱（例如 `dc01.example.com`），並標示 `Server URL has 192.0.2.10`。按「**Trust**」後，這個名稱會填入 **Certificate name (optional)**。

面板顯示錯誤訊息而沒有「**Trust**」時，這張憑證無法使用，見 [無法信任的憑證](./active-directory-reference.md#無法信任的憑證)。

每個欄位的完整說明見 [Active Directory 設定參考](./active-directory-reference.md)。

## 步驟二：測試連線

在 **Test** 區塊按「**Test**」。測試使用畫面上目前的內容，不需要先儲存。

連線成功時顯示：

```text
Connected, and the bind account was accepted.
```

接著在 **Username (optional)** 填入一個 Active Directory 帳號的名稱（例如 `alice`），再按一次「**Test**」。結果會列出該帳號的 DN 與它所屬的群組，表示 K8s Sentinel 可以在 Base DN 之下找到帳號。測試不會要求任何人的密碼。

測試顯示錯誤時，依 [排除 Active Directory 登入問題](./active-directory-troubleshooting.md) 處理。

## 步驟三：啟用並儲存

1. 勾選 **Connection** 區塊最上方的「**Let Active Directory accounts sign in**」。
2. 按「**Save**」。

沒有勾選就儲存時，連線設定會被保存，但沒有任何 Active Directory 帳號可以登入，也無法以名稱加入帳號。

儲存成功時顯示：

```text
Active Directory settings saved. Active Directory accounts sign in again.
```

重新整理頁面後，各欄位的內容仍在，**Bind password** 欄位是空的，並顯示提示文字 `Saved. Leave empty to keep it.`。

接著依 [授權 Active Directory 帳號與群組](./active-directory-access.md) 設定可以登入的帳號。

## 修改設定

修改任何欄位後按「**Save**」。**Bind password** 留空時，沿用已儲存的密碼。

變更下列任何一項時，必須在 **Bind password** 重新輸入 Bind 帳號的密碼，「**Test**」與「**Save**」都是如此：

- **Server URL** 的主機或 Port
- **CA certificate (PEM)**
- **Certificate name (optional)**

每一次儲存都會讓所有 Active Directory 帳號重新登入。經由群組取得存取權限的帳號會從 Users 列表消失，下次登入時再出現。LDAP 帳號不受影響。

把設定改為指向另一個網域之後，在「**Settings → Users**」檢查帶有 **AD** 標記的帳號：以名稱授權的角色會保留，而同一個名稱在另一個網域中可能是另一個人。

## 停用 Active Directory 登入

取消勾選「**Let Active Directory accounts sign in**」，按「**Save**」。已登入的 Active Directory 帳號會被登出，之後無法登入。本機帳號與 LDAP 帳號不受影響。各欄位的內容與已儲存的 Bind 密碼都會保留。

## 刪除已儲存的 Bind 密碼

1. 取消勾選「**Let Active Directory accounts sign in**」。
2. 清空 **Bind account**。
3. 按「**Save**」。

重新整理頁面後，**Bind password** 欄位不再顯示 `Saved. Leave empty to keep it.`。之後要再啟用 Active Directory 登入，必須重新填入 **Bind account** 與 **Bind password**。
