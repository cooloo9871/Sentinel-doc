---
id: roles-manage
title: 管理角色
---

# 管理角色

本頁說明如何在「**Settings → Roles**」建立、修改與刪除角色，以及把角色指派給帳號。權限範圍、等級、內建角色與規則見 [角色與權限參考](./roles.md)。

以下操作需要 System 的 Manage 權限。

## 建立角色

1. 進入「**Settings → Roles**」，點擊頁面右上角的「**+ New Role**」。
2. 填寫 **Name**。名稱在建立後不能修改。
3. 為每一個範圍選擇 **None**、**View** 或 **Manage**。三個選項位於每一列的右側。
4. 按右下方的「**Create**」。

![New Role 表單，每一個範圍一列，右側是 None、View 與 Manage 三個選項](/img/features/roles/new-role.png)

建立成功時顯示 `Role "<名稱>" created.`。

## 修改角色

1. 在列表中點擊該角色列的「**Edit**」。
2. 變更各範圍的等級。
3. 按「**Save**」。

變更立即生效，包含已經開啟的 Session。

## 刪除角色

1. 在列表中點擊該角色列的「**Delete**」。
2. 在確認對話框按「**Delete**」。

角色仍在使用時會被拒絕：

| 訊息 | 處理方式 |
|---|---|
| `1 account has this role. Give them another role first.` | 在「**Settings → Users**」把使用這個角色的帳號改成其他角色，見下一節。再刪除角色 |
| `1 Active Directory group has this role. Give it another role first.` | 在「**Settings → Active Directory**」的 **Group access** 區塊，把對應到這個角色的群組改成其他角色，按「**Save**」。再刪除角色 |
| `1 LDAP group has this role. Give it another role first.` | 在「**Settings → LDAP**」的 **Group access** 區塊，把對應到這個角色的群組改成其他角色，按「**Save**」。再刪除角色 |

## 指派角色給帳號

建立帳號時，在 New User 表單的 **Role** 選擇角色，見 [建立本機帳號](./users.md#建立本機帳號)。

變更既有帳號的角色：

1. 進入「**Settings → Users**」，點擊該帳號列的「**Access**」。
2. 在 **Role** 選擇新的角色。
3. 按「**Save**」。

變更立即生效。
