---
id: users
title: 管理使用者帳號
sidebar_position: 13
---

# 管理使用者帳號

本頁說明如何在「**Settings → Users**」建立本機帳號、變更密碼、變更帳號的角色與 Namespace、刪除帳號，以及設定 Session 逾時時間。

建立、刪除帳號、變更角色與重設他人的密碼需要 System 的 Manage 權限。頁面上各欄位與標記的意義見 [Users 頁面參考](./users-reference.md)。

![Users 列表，欄位為 Name、Role、Access、Created 與 Actions，包含本機帳號、帶有 AD 標記的 Active Directory 帳號與帶有 LDAP 標記的 LDAP 帳號](/img/features/users/list.png)

## 建立本機帳號

1. 點擊頁面右上角的「**+ New User**」。
2. 在 **Account** 選擇「**Local**」。
3. 填寫 **Username** 與 **Password**。密碼至少 8 個字元。
4. 在 **Role** 選擇角色。
5. 在 **Access** 選擇 `Whole cluster` 或 `Selected namespaces`。選擇後者時勾選該帳號可存取的 Namespace，見 [依 Namespace 限制帳號存取](./namespace-access.md)。
6. 按「**Create**」。

![New User 表單，Account 選擇 Local，Access 選擇 Selected namespaces](/img/features/users/new-user.png)

## 加入 Active Directory 帳號

Active Directory 帳號以名稱加入，不需要密碼。步驟見 [授權單一帳號](./active-directory-access.md#授權單一帳號)。

## 加入 LDAP 帳號

LDAP 帳號以名稱加入，不需要密碼。步驟見 [授權單一帳號](./ldap-access.md#授權單一帳號)。

## 變更自己的密碼

1. 點擊頁面右上角的「**Change password**」。
2. 輸入 **Current Password** 與 **New Password**。
3. 按「**Update**」。

![從頁首開啟的 Change Password 對話框](/img/features/users/header-change-password.png)

變更後，目前的瀏覽器維持登入，該帳號的其他 Session 立即失效。密碼被拒絕時對話框不會關閉，並顯示原因。

Active Directory 帳號與 LDAP 帳號的密碼在它們的目錄變更，頁面上沒有這個按鈕。

## 重設其他帳號的密碼

1. 在使用者列表點擊該帳號列的「**Change Password**」。
2. 輸入新密碼並儲存。

![Change Password 對話框](/img/features/users/change-password.png)

這個操作需要 System 的 Manage 權限，且執行的帳號必須能存取整個叢集。該帳號既有的 Session 立即失效。

## 變更帳號的角色與 Namespace

1. 在使用者列表點擊該帳號列的「**Access**」。
2. 在 **Role** 選擇新的角色，並選擇 `Whole cluster` 或 `Selected namespaces`。
3. 按「**Save**」。

![Access 對話框](/img/features/users/access-dialog.png)

變更立即生效，包含該帳號已經開啟的 Session。

## 刪除帳號

1. 在使用者列表點擊該帳號列的「**Delete**」。
2. 在確認對話框按「**Delete**」。

該帳號既有的 Session 立即失效並回到登入頁。

## 設定 Session Timeout

1. 在頁面下方的 **Session Timeout** 區塊，於 **Timeout (seconds)** 輸入秒數。
2. 按該區塊右下方的「**Save**」。

儲存成功時顯示：

```text
Session timeout updated. Takes effect on next login.
```

新的逾時時間在下次登入後生效，目前已登入的 Session 不受影響。
