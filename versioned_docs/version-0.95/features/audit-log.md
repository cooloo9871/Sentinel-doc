---
id: audit-log
title: Audit Log 參考
sidebar_position: 19
---

# Audit Log 參考

「**Settings → Audit Log**」頁面列出透過 K8s Sentinel 執行的每一筆寫入操作：誰、在什麼時候、對什麼對象、做了什麼、結果如何。

查看這個頁面需要 System 的 View 權限，見 [角色與權限](./roles.md)。內建的 Viewer 與被限制在部分 Namespace 的帳號看不到這個選單項目。

![Audit Log 頁面，Active Directory 帳號的紀錄帶有 AD 標記，登入列為 Sign in (Active Directory)](/img/v0.95/features/audit/list.png)

## 記錄的內容

| 類別 | 內容 |
|---|---|
| Policy | Tracing Policy、Network Policy 與 Admission Policy 的建立、修改、刪除，以及 Tracing Policy 的模式切換（含 Set all to Monitoring） |
| Quarantine | Pod 的隔離與解除 |
| 帳號 | 使用者與角色的管理、密碼變更 |
| 設定 | Alerts、Syslog、Event Retention、Internal Networks 與 Active Directory 的設定 |
| 登入 | 每一次登入嘗試，包含成功與失敗 |

- 只記錄寫入。讀取（GET）不記錄，查看 Audit Log 本身也不產生紀錄
- 被拒絕的操作也記錄，例如輸入錯誤目前密碼的改密碼請求（403）與密碼錯誤的登入（401）
- 被限流的登入（429）不記錄
- 密碼的內容不會被記錄

## 欄位

| 欄位 | 說明 |
|---|---|
| **Time** | 操作發生的時間 |
| **User** | 執行操作的帳號。登入嘗試記錄的是嘗試登入的名稱，包含不存在的名稱。Active Directory 帳號的紀錄在名稱旁帶有 **AD** 標記 |
| **Action** | 操作名稱，例如 `Quarantine pod`、`Delete network policy`、`Sign in`、`Change user password` |
| **Target** | 操作對象：Pod、Policy 或使用者名稱。登入嘗試記錄的是來源 IP |
| **Status** | 結果，見下表。滑鼠懸停顯示原始的 HTTP 狀態碼 |

**Status** 的文字：

| 文字 | HTTP 狀態碼 |
|---|---|
| `Success` | 200 到 299 |
| `Rejected` | 400 |
| `Unauthorized` | 401 |
| `Denied` | 403 |
| `Not found` | 404 |
| `Conflict` | 409 |
| `Rate limited` | 429 |
| `Error` | 500 以上 |
| `Failed` | 其他 |

## 登入的紀錄

| Action | 何時記錄 |
|---|---|
| `Sign in` | 以本機帳號檢查的登入嘗試 |
| `Sign in (Active Directory)` | 向 Active Directory 檢查的登入嘗試，帶有 **AD** 標記 |

`Sign in (Active Directory)` 的 **Status**：

| Status | 意義 |
|---|---|
| `Success` | 登入成功 |
| `Unauthorized` | Active Directory 拒絕了這組帳號與密碼。紀錄不含拒絕的原因，原因在 K8s Sentinel 的 log，見 [帳號狀態與登入結果](./active-directory-reference.md#帳號狀態與登入結果) |
| `Denied` | 帳號與密碼正確，但該帳號沒有被授權 |
| `Error` | K8s Sentinel 連不上 Active Directory |

## 篩選與匯出

| 項目 | 說明 |
|---|---|
| **Filter by user, action or target...** | 依使用者、操作或對象即時過濾列表 |
| **Export CSV** | 把目前畫面上顯示的紀錄匯出為 `audit-log.csv`，套用中的篩選條件也反映在檔案中。檔案帶有 UTF-8 BOM |

CSV 的欄位依序為：

| 欄位 | 內容 |
|---|---|
| `Time` | 時間 |
| `User` | 帳號 |
| `Action` | 操作名稱 |
| `Target` | 操作對象 |
| `Status` | 結果的文字 |
| `Method` | HTTP 方法 |
| `Path` | API 路徑 |
| `Account` | `Active Directory` 或 `Local` |

## 容量與保存

- 紀錄只能新增，並寫入資料目錄
- 上限為 5,000 筆，超過時淘汰最舊的紀錄
- Audit Log 不會轉送到 Syslog 或 Alerts。[Syslog](./syslog.md) 轉送的是 Security Events 與 Admission Events
