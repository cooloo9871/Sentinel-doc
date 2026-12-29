---
id: ldap-access
title: 授權 LDAP 帳號與群組
---

# 授權 LDAP 帳號與群組

LDAP 帳號在 K8s Sentinel 中的角色與可存取的 Namespace，是在 K8s Sentinel 設定的，不是在 LDAP 目錄。本頁說明如何授權一個群組的成員、授權單一帳號、變更與移除授權，以及處理兩個目錄中同名的帳號。

操作需要 System 的 Manage 權限，且帳號必須能存取整個叢集。

一個帳號同時有多種授權時由哪一個決定，見 [存取權限如何決定](./ldap-concepts.md#存取權限如何決定)。

## 開始之前

- 已完成 [連接 LDAP 目錄](./ldap.md)
- 「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁中，**Connection** 區塊最上方的「**Let LDAP accounts sign in**」已經勾選並按過「**Save**」。沒有勾選並儲存時，沒有任何 LDAP 帳號可以登入，以名稱加入帳號會顯示 `LDAP is not set up; do that under Settings, Active Directory / LDAP first`

## 授權一個群組

群組的成員以這裡指定的角色與 Namespace 登入。

1. 進入「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁，在 **Group access** 區塊按「**+ Add Group**」。
2. 在 **LDAP group (name or DN)** 填入群組的名稱，也就是群組 DN 開頭的 `cn`，例如 `platform-admins`。
3. 在 **Role** 選擇角色。預設為 `viewer`。
4. 選擇成員的存取範圍。新增的一列為「**Whole cluster**」，成員可以存取整個叢集。要把成員限制在部分 Namespace 時，選擇「**Selected namespaces**」，並在列出的 Namespace 中勾選。選擇「**Selected namespaces**」而沒有勾選任何 Namespace 時無法儲存。
5. 有多列群組時，以每一列右側的上、下箭頭調整順序。同時屬於多個群組的帳號，採用由上而下第一個符合的那一列。
6. 在 **Test** 區塊的 **Username (optional)** 填入該群組一位成員的名稱，按「**Test**」。結果的最後一行顯示該帳號會取得的角色與範圍，例如：

   ```text
   By its groups: role viewer, namespaces payments, web-frontend.
   ```

7. 按「**Save**」。

儲存時，K8s Sentinel 在 **Group base DN** 之下查詢這個名稱的群組。剛好有一個時，儲存的是該群組的 DN，欄位也改為顯示這個 DN，例如 `cn=platform-admins,ou=groups,dc=example,dc=com`。登入時只比對 DN，不比對名稱。

沒有這個名稱的群組，或有一個以上時，儲存被拒絕，訊息指出是哪一列與哪些群組，處理方式見 [儲存或測試時群組名稱被拒絕](./ldap-troubleshooting.md#儲存或測試時群組名稱被拒絕)。

步驟 6 的測試結果：

![Test 區塊顯示帳號 erin 的 DN、所屬的兩個群組，以及由群組取得的 viewer 角色與兩個 Namespace](/img/features/ldap/test.png)

圖中的帳號 `erin` 是群組 `payments-team` 的成員，而 `payments-team` 是 `platform-viewers` 的成員，因此 `erin` 也算 `platform-viewers` 的成員。群組中的群組在 **Groups** 為 `Members by DN` 或 `memberOf on the account` 時計入，為 `Members by name (posixGroup)` 時不計入，見 [巢狀群組](./ldap-reference.md#巢狀群組)。

群組的成員在第一次登入之後才會出現在「**Settings → Users**」的列表中，並帶有 **LDAP** 與 **By group** 標記。

## 授權單一帳號

1. 進入「**Settings → Users**」，按「**+ New User**」。
2. 在 **Account** 選擇「**LDAP**」。
3. 在 **LDAP username** 填入該帳號的名稱，例如 `frank`。
4. 在 **Role** 選擇角色，在 **Access** 選擇 `Whole cluster` 或 `Selected namespaces`。
5. 按「**Add**」。

![New User 表單，Account 選擇 LDAP，LDAP username 填入 frank](/img/features/users/new-user-ldap.png)

K8s Sentinel 會先在 LDAP 目錄中查詢這個名稱，找到後才加入。它不會在目錄中建立或修改任何東西，也不會儲存該帳號的密碼。加入成功時顯示 `LDAP user "frank" added.`，帳號出現在列表中並帶有 **LDAP** 標記。

加入失敗時顯示的訊息：

| 訊息 | 原因 | 處理方式 |
|---|---|---|
| `LDAP is not set up; do that under Settings, Active Directory / LDAP first` | LDAP 登入尚未啟用 | 在「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁勾選「**Let LDAP accounts sign in**」並按「**Save**」，見 [連接 LDAP 目錄](./ldap.md#步驟四啟用並儲存) |
| `LDAP has no account named "<名稱>"` | Base DN 之下找不到這個名稱的帳號，或有兩個項目符合這個名稱 | 確認帳號的名稱，以及 **User name attribute** 與 **User filter** |
| `user "<名稱>" already exists` | 已經有同名的帳號：本機帳號、Active Directory 帳號，或已經由群組登入過、帶有 **By group** 標記的 LDAP 帳號 | 同名的是 LDAP 帳號時，對該帳號使用「**Access**」，見下一節 |

## 變更帳號的角色與 Namespace

1. 在「**Settings → Users**」點擊該帳號列的「**Access**」。
2. 選擇新的 **Role** 與存取範圍，按「**Save**」。

變更立即生效，包含該帳號已經開啟的 Session。

對帶有 **By group** 標記的帳號執行這個操作後，標記會消失：這個帳號從此以這裡設定的角色與 Namespace 為準，它所屬的群組不再決定它的存取權限。

## 移除帳號的授權

在「**Settings → Users**」點擊該帳號列的「**Delete**」。該帳號已經開啟的 Session 立即結束。

這個帳號如果仍屬於 **Group access** 中列出的群組，下次登入時會以該群組的角色與 Namespace 重新出現。要讓它完全無法登入，必須同時讓它不再屬於任何列出的群組：在 LDAP 目錄把它移出群組，或在 **Group access** 移除該群組。

## 移除群組的授權

1. 在「**Settings → Active Directory / LDAP**」的 **LDAP** 分頁的 **Group access** 區塊，按該列右側的垃圾桶圖示。
2. 按「**Save**」。

儲存後所有 LDAP 帳號都會被登出。只經由這個群組取得存取權限的帳號，再次登入時會被拒絕。

## 授權在兩個目錄中同名的帳號

Active Directory 登入與 LDAP 登入同時啟用時，一個在兩個目錄中都是帳號的名稱無法經由群組登入：登入畫面顯示 `Invalid username or password`，Audit Log 的紀錄寫明原因。必須由管理員指定這個名稱屬於哪一個目錄：

1. 進入「**Settings → Users**」，按「**+ New User**」。
2. 在 **Account** 選擇這個名稱所屬的目錄：「**LDAP**」或「**Active Directory**」。
3. 填入名稱，選擇 **Role** 與 **Access**，按「**Add**」。

加入之後，這個名稱只向所選的目錄檢查。另一個目錄中同名的人無法登入 K8s Sentinel。

要把這個名稱改給另一個目錄的人，先在「**Settings → Users**」刪除該帳號，再以另一個目錄重新加入。原本那個人已經開啟的 Session 不再有效。

運作方式見 [兩個目錄同時啟用](./ldap-concepts.md#兩個目錄同時啟用)。
