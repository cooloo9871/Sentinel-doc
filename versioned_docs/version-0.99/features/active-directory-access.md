---
id: active-directory-access
title: 授權 Active Directory 帳號與群組
---

# 授權 Active Directory 帳號與群組

Active Directory 帳號在 K8s Sentinel 中的角色與可存取的 Namespace，是在 K8s Sentinel 設定的，不是在 Active Directory。本頁說明如何授權一個群組的成員、授權單一帳號，以及變更與移除授權。

操作需要 System 的 Manage 權限，且帳號必須能存取整個叢集。

一個帳號同時有多種授權時由哪一個決定，見 [關於 Active Directory 登入](./active-directory-concepts.md#存取權限如何決定)。

## 開始之前

- 已完成 [連接 Active Directory](./active-directory.md)
- 「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁中，**Connection** 區塊最上方的「**Let Active Directory accounts sign in**」已經勾選並按過「**Save**」。沒有勾選並儲存時，沒有任何 Active Directory 帳號可以登入，以名稱加入帳號會顯示 `Active Directory is not set up; do that under Settings, Active Directory / LDAP first`

## 授權一個群組

群組的成員（包含巢狀群組的成員）以這裡指定的角色與 Namespace 登入。

1. 進入「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁，在 **Group access** 區塊按「**+ Add Group**」。
2. 在 **AD group (name or DN)** 填入群組的 DN，例如 `CN=Platform-Admins,OU=Teams,DC=example,DC=com`。這一列只符合這一個群組。
3. 在 **Role** 選擇角色。預設為 `viewer`。
4. 選擇成員的存取範圍。新增的一列為「**Whole cluster**」，成員可以存取整個叢集。要把成員限制在部分 Namespace 時，選擇「**Selected namespaces**」，並在列出的 Namespace 中勾選。選擇「**Selected namespaces**」而沒有勾選任何 Namespace 時無法儲存。
5. 有多列群組時，以每一列右側的上、下箭頭調整順序。同時屬於多個群組的帳號，採用由上而下第一個符合的那一列。
6. 在 **Test** 區塊的 **Username (optional)** 填入該群組一位成員的名稱，按「**Test**」。結果的最後一行顯示該帳號會取得的角色與範圍，例如：

   ```text
   By its groups: role admin, whole cluster.
   ```

7. 按「**Save**」。

沒有群組會符合的一列（不在 Base DN 之下的 DN，或打錯的 DN）會使儲存被拒絕，見 [儲存時群組被拒絕](./active-directory-troubleshooting.md#儲存時群組被拒絕)。欄位內容與群組的比對方式見 [群組的比對](./active-directory-reference.md#群組的比對)。

![Settings 的 Active Directory 頁面，Connection 已填寫，Group access 有兩列以 DN 表示的群組，Platform-Admins 與 Platform-Viewers](/img/v0.99/features/active-directory/settings.png)

步驟 6 的測試結果：

![Test 區塊顯示帳號 bob 所屬的群組，以及由群組取得的 viewer 角色與兩個 Namespace](/img/features/active-directory/test.png)

群組的成員在第一次登入之後才會出現在「**Settings → Users**」的列表中，並帶有 **AD** 與 **By group** 標記。

## 授權單一帳號

1. 進入「**Settings → Users**」，按「**+ New User**」。
2. 在 **Account** 選擇「**Active Directory**」。
3. 在 **Active Directory username** 填入該帳號的登入名稱，例如 `alice`。
4. 在 **Role** 選擇角色，在 **Access** 選擇 `Whole cluster` 或 `Selected namespaces`。
5. 按「**Add**」。

![New User 表單，Account 選擇 Active Directory，Active Directory username 填入 carol](/img/features/users/new-user-ad.png)

K8s Sentinel 會先在 Active Directory 中查詢這個名稱，找到後才加入。它不會在 Active Directory 中建立或修改任何東西，也不會儲存該帳號的密碼。加入成功時顯示 `Active Directory user "alice" added.`，帳號出現在列表中並帶有 **AD** 標記。

加入失敗時顯示的訊息：

| 訊息 | 原因 | 處理方式 |
|---|---|---|
| `Active Directory is not set up; do that under Settings, Active Directory / LDAP first` | Active Directory 登入尚未啟用 | 在「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁勾選「**Let Active Directory accounts sign in**」並按「**Save**」，見 [連接 Active Directory](./active-directory.md#步驟三啟用並儲存) |
| `Active Directory has no account named "<名稱>"` | Base DN 之下找不到這個名稱的帳號 | 確認登入名稱 |
| `user "<名稱>" already exists` | 已經有同名的帳號：本機帳號、LDAP 帳號，或已經由群組登入過、帶有 **By group** 標記的 Active Directory 帳號 | 同名的是 Active Directory 帳號時，對該帳號使用「**Access**」，見下一節 |

## 變更帳號的角色與 Namespace

1. 在「**Settings → Users**」點擊該帳號列的「**Access**」。
2. 選擇新的 **Role** 與存取範圍，按「**Save**」。

變更立即生效，包含該帳號已經開啟的 Session。

對帶有 **By group** 標記的帳號執行這個操作後，標記會消失：這個帳號從此以這裡設定的角色與 Namespace 為準，它所屬的群組不再決定它的存取權限。

## 移除帳號的授權

在「**Settings → Users**」點擊該帳號列的「**Delete**」。該帳號已經開啟的 Session 立即結束。

這個帳號如果仍屬於 **Group access** 中列出的群組，下次登入時會以該群組的角色與 Namespace 重新出現。要讓它完全無法登入，必須同時讓它不再屬於任何列出的群組：在 Active Directory 把它移出群組，或在 **Group access** 移除該群組。

## 移除群組的授權

1. 在「**Settings → Active Directory / LDAP**」的 **Active Directory** 分頁的 **Group access** 區塊，按該列右側的垃圾桶圖示。
2. 按「**Save**」。

儲存後所有 Active Directory 帳號都會被登出。只經由這個群組取得存取權限的帳號，再次登入時會被拒絕。

## 授權在兩個目錄中同名的帳號

LDAP 登入也已啟用時，一個在 Active Directory 與 LDAP 目錄中都是帳號的名稱無法經由群組登入。處理方式見 [授權在兩個目錄中同名的帳號](./ldap-access.md#授權在兩個目錄中同名的帳號)。
