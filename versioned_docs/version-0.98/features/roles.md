---
id: roles
title: 角色與權限參考
sidebar_position: 14
---

# 角色與權限參考

角色（Role）的權限範圍、等級、內建角色、表單欄位與規則。建立、修改、刪除與指派角色的步驟見 [管理角色](./roles-manage.md)。

每個帳號有一個角色。一個角色對產品的八個範圍分別授予 **None**、**View** 或 **Manage** 其中一級。**Admin** 與 **Viewer** 是內建角色，其他角色在「**Settings → Roles**」建立。

查看 Roles 頁面需要 System 的 View 權限。建立、修改、刪除角色，以及變更帳號的角色，需要 System 的 Manage 權限。

![Roles 列表，欄位為 Name、Permissions、Accounts 與 Actions](/img/features/roles/list.png)

---

## 權限範圍與等級

角色對下列每一個範圍各授予一個等級：

| 範圍 | 包含的頁面 |
|---|---|
| **Tracing Policy** | Tracing Policy、Behavior Discovery、Tracing Policy 的 Templates |
| **Network Policy** | Network Policy、Network Topology、Network Policy 的 Templates |
| **Admission Policy** | Admission Policy、Bindings、Admission Policy 的 Templates |
| **Quarantine** | Pod 的隔離與解除 |
| **Events** | Security Events、Admission Events、Event Sources |
| **Vulnerabilities** | Workloads、Registries |
| **Notifications** | Alerts、Syslog。勾選了 `Audit Log` 的 Syslog 設定另外需要 System 的 View，見 [權限](./audit-log-syslog-reference.md#權限) |
| **System** | Users、Roles、Active Directory、LDAP、Audit Log、Event Retention（包含 Network Topology 歷史的保留天數與 Audit Log 的保留期限）、Internal Networks、Session Timeout |

| 等級 | 說明 |
|---|---|
| **None** | 看不到該範圍的頁面，API 也會拒絕 |
| **View** | 可以讀取 |
| **Manage** | 可以新增、修改與刪除。Manage 包含 View |

[Templates](./templates.md) 頁面跟著三種 Policy 的權限：角色可以查看哪一種 Policy，就看得到該種範本的分頁；可以管理哪一種，就能新增、修改與刪除該種範本。New Role 表單只在 Tracing Policy 的說明文字中列出 Templates，但實際的權限如上所述。

角色沒有授予的頁面不只是被隱藏：側邊欄不會列出，直接開啟網址會被導回 Dashboard，API 也會拒絕讀取（回應 `this account's role does not allow this`）。Dashboard 上的卡片同樣只顯示角色看得到的部分。

---

## 內建角色

| 角色 | 權限 |
|---|---|
| **Admin** | 所有範圍皆為 Manage |
| **Viewer** | 除了 Notifications 與 System 之外，所有範圍皆為 View |

內建角色不能修改或刪除，在列表中以 **Built-in** 標示，只能點擊「**View**」查看內容。

:::note[Viewer 不能讀取通知與設定]
Viewer 看不到 Alerts、Syslog 與 Settings 的頁面，API 也不能直接讀取這些資料（`GET /api/alerts`、`GET /api/rsyslog`、`GET /api/settings/session-ttl`），因為通知目標的 URL 本身就是憑證。
:::

---

## Roles 列表

| 欄位 | 內容 |
|---|---|
| **Name** | 角色的名稱。內建角色帶有 **Built-in** 標記 |
| **Permissions** | 角色授予的權限摘要 |
| **Accounts** | 目前使用這個角色的帳號數量 |
| **Actions** | 內建角色為 **View**。自訂角色為 **Edit** 與 **Delete** |

---

## 角色表單

「**+ New Role**」與「**Edit**」開啟的表單有獨立的網址。

![New Role 表單，每個範圍一列，None、View 與 Manage 三個選項位於每一列的右側](/img/features/roles/new-role.png)

| 項目 | 說明 |
|---|---|
| **Name** | 1 到 40 個字元，可使用英文字母、數字、空格、`-` 與 `_`。名稱不分大小寫，不能與既有角色重複（包含 `admin` 與 `viewer`）。建立後不能修改，因為帳號以名稱參照角色 |
| 各範圍的等級 | 預設全部為 None。New Role、Edit 與 View 中，每一列的三個選項都位於右側的同一欄，範圍包含的頁面在自己的欄位內換行 |

System 設為 Manage 等同於擁有全部權限：管理 System 包含把任何帳號改成任何角色，擁有這個角色的帳號也包含在內。表單在 System 選擇 Manage 時顯示這段提醒。

---

## 角色的規則

- 修改角色授予的權限會立即生效，包含已經開啟的 Session，不需要重新登入
- 內建角色不能修改或刪除
- 仍有帳號使用的角色不能刪除，訊息為 `1 account has this role. Give them another role first.`（數量依實際情況）
- 仍有 Active Directory 群組或 LDAP 群組對應到的角色不能刪除，不論該群組是否已有成員登入。訊息為 `1 Active Directory group has this role. Give it another role first.`，有多個群組時為 `2 Active Directory groups have this role. Give them another role first.`（數量依實際情況）。LDAP 群組的訊息以 `LDAP` 取代 `Active Directory`
- 角色若已不存在，仍參照它的帳號不會有任何權限
- 叢集中最後一個「角色為 Admin 且存取整個叢集」的帳號，不能被刪除、不能改成其他角色，也不能被限制在部分 Namespace

---

## 與 Namespace 限制的關係

[依 Namespace 限制帳號存取](./namespace-access.md) 的設定**疊加在角色之上**：受限的帳號在自己的 Namespace 中，可以建立與編輯角色所管理的內容，讀取角色可以查看的內容。

Notifications 與 System 屬於整個叢集，受限的帳號不論角色為何都無法存取。

---

## 儲存位置

自訂的角色存放在資料目錄的 `roles.json`，需要 [持久化儲存](../installation/persistent-storage.md) 才能在 Pod 重啟後保留。
