---
id: users-reference
title: Users 頁面參考
---

# Users 頁面參考

「**Settings → Users**」頁面的列表、表單、對話框與規則。操作步驟見 [管理使用者帳號](./users.md)。

查看這個頁面需要 System 的 View 權限，按鈕需要 System 的 Manage 權限。被限制在部分 Namespace 的帳號看不到這個頁面。

K8s Sentinel 有三種帳號：

| 種類 | 密碼 | 建立方式 |
|---|---|---|
| 本機帳號 | 密碼雜湊存於 K8s Sentinel | 在本頁建立 |
| Active Directory 帳號 | 由 Active Directory 檢查，K8s Sentinel 不保存 | 在本頁以名稱加入，或經由已授權的群組第一次登入時自動加入 |
| LDAP 帳號 | 由 LDAP 目錄檢查，K8s Sentinel 不保存 | 在本頁以名稱加入，或經由已授權的群組第一次登入時自動加入 |

Active Directory 帳號與 LDAP 帳號在本頁合稱目錄帳號。一個帳號來自一個目錄，之後一直屬於那個目錄。

三種帳號都以 JWT 維持 Session，資料存於資料目錄的 `users.json`。

## 使用者列表

每個帳號是表格中的一列。

| 欄位 | 內容 |
|---|---|
| **Name** | 登入用的帳號名稱。Active Directory 帳號為它的登入名稱轉為小寫，LDAP 帳號為 User name attribute 的值轉為小寫。名稱旁可能帶有下列標記 |
| **Role** | 帳號的角色：內建的 `Admin`、`Viewer`，或自訂角色，見 [角色與權限參考](./roles.md) |
| **Access** | 帳號可存取的範圍。沒有限制時為 `Whole cluster`，被限制在指定 Namespace 時列出這些 Namespace |
| **Created** | 帳號建立的日期，格式為 `2026/12/28`，台北時間 |
| **Actions** | 該帳號可以執行的操作，見下方 |

| 標記 | 意義 |
|---|---|
| **AD** | 這個帳號經由 Active Directory 登入 |
| **LDAP** | 這個帳號經由 LDAP 目錄登入 |
| **By group** | 這個目錄帳號的角色來自群組的授權。以「Access」變更後，角色成為帳號自己的，標記消失 |
| **You** | 目前登入的帳號 |

| 操作 | 說明 |
|---|---|
| **Change Password** | 變更該帳號的密碼。對話框的標題為 `Change Password: <帳號名稱>`。目錄帳號沒有這個按鈕 |
| **Access** | 變更該帳號的角色與可存取的範圍。自己的帳號沒有這個按鈕 |
| **Delete** | 刪除該帳號。自己的帳號沒有這個按鈕 |

## New User 表單

「**+ New User**」開啟的表單有獨立的網址。

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Account** | 是 | `Local`（預設）、`Active Directory` 或 `LDAP` |
| **Username** | 是 | Account 為 `Local` 時顯示。登入帳號名稱，建立後不可修改 |
| **Password** | 是 | Account 為 `Local` 時顯示。初始密碼，至少 8 個字元 |
| **Active Directory username** | 是 | Account 為 `Active Directory` 時顯示。帳號的登入名稱，例如 `alice` 或 `alice@example.com`。K8s Sentinel 會在 Active Directory 中查詢這個名稱 |
| **LDAP username** | 是 | Account 為 `LDAP` 時顯示。帳號的名稱，也就是 User name attribute 的值，例如 `frank`。K8s Sentinel 會在 LDAP 目錄中查詢這個名稱 |
| **Role** | 是 | `Admin`、`Viewer`，或在 Settings → Roles 建立的自訂角色。預設為 `Viewer` |
| **Access** | 是 | `Whole cluster`（預設）或 `Selected namespaces`。選擇後者時至少勾選一個 Namespace |

Account 為 `Local` 時按鈕為「**Create**」，為 `Active Directory` 或 `LDAP` 時按鈕為「**Add**」。

## Access 對話框

對話框的標題為 `Access: <帳號名稱>`。

| 欄位 | 說明 |
|---|---|
| **Role** | 帳號的角色 |
| `Whole cluster` / `Selected namespaces` | 帳號可存取的範圍，見 [依 Namespace 限制帳號存取](./namespace-access.md) |

儲存後立即生效，包含該帳號已經開啟的 Session。

## 各操作對各種帳號的行為

| 操作 | 本機帳號 | 目錄帳號（Active Directory、LDAP） |
|---|---|---|
| 變更自己的密碼（頁首的 Change password） | 需要輸入目前的密碼 | 沒有這個按鈕。密碼在帳號所屬的目錄變更 |
| 重設其他帳號的密碼（Change Password） | 不需要舊密碼 | 沒有這個按鈕 |
| Access | 變更角色與範圍 | 變更角色與範圍。帳號帶有 **By group** 時，變更後不再由群組決定 |
| Delete | 刪除帳號，Session 結束 | 刪除帳號，Session 結束。帳號仍屬於已授權的群組時，下次登入會以群組的設定重新加入 |

## 密碼規則

適用於本機帳號。

- 新密碼至少 8 個字元，由伺服器端檢查
- 變更自己的密碼需要輸入目前的密碼。首次登入的強制變更畫面不需要
- 重設其他帳號的密碼不需要舊密碼，需要 System 的 Manage 權限，且執行的帳號必須能存取整個叢集
- 每一次密碼變更，包含因目前密碼錯誤而被拒絕的嘗試，都記錄在 [Audit Log](./audit-log.md)
- 以預設的 `admin` / `admin` 首次登入時必須先設定新密碼，見 [登入參考](../login-reference.md#首次登入的強制變更密碼)

## 帳號的限制

- 最後一個「角色為 Admin 且存取整個叢集」的本機帳號不能被刪除、改成其他角色或限制在部分 Namespace。目錄帳號不計入這個條件
- 帳號不能刪除自己
- 一個名稱只能是一個帳號：本機帳號、Active Directory 帳號與 LDAP 帳號不能同名。與本機帳號同名的目錄帳號無法登入。在兩個目錄中都是帳號的名稱見 [授權在兩個目錄中同名的帳號](./ldap-access.md#授權在兩個目錄中同名的帳號)
- 帳號被刪除之前的 Session 不會對之後建立的同名帳號有效

## Session Timeout

| 設定項目 | 說明 |
|---|---|
| **Timeout (seconds)** | JWT Token 的有效時間，單位為秒，必須是正整數，預設為 `3600`（1 小時） |

- 儲存成功時顯示 `Session timeout updated. Takes effect on next login.`。變更在下次登入後生效，目前已登入的 Session 不受影響
- 帳號被刪除或密碼變更時，該帳號既有的 Session 立即失效並回到登入頁。儲存 Active Directory 或 LDAP 設定時，該目錄所有帳號的 Session 立即失效
- 角色與 Namespace 以帳號當下的設定為準，不是 token 內記載的內容
