---
id: login
title: 登入 K8s Sentinel
sidebar_position: 5
---

# 登入 K8s Sentinel

本頁說明如何登入 K8s Sentinel：安裝後以預設帳號首次登入，以及之後以本機帳號、Active Directory 帳號或 LDAP 帳號登入。

登入失敗的訊息、登入的安全機制與經由 Rancher 開啟時的網址，見 [登入參考](./login-reference.md)。

## 以預設帳號首次登入

1. 以瀏覽器開啟 K8s Sentinel 的網址，會看到登入畫面。

   ![K8s Sentinel 登入畫面](/img/access/login.png)

2. 在 **Username** 輸入 `admin`，在 **Password** 輸入 `admin`，按「**Sign in**」。
3. 系統要求先設定新密碼才能進入主控台。在 **New password** 輸入新密碼（至少 8 個字元），在 **Confirm new password** 再輸入一次。

   ![首次登入強制變更密碼](/img/access/first-login.png)

4. 按「**Set password and continue**」進入主控台。

:::warning
若尚未[設定永久儲存（PV / PVC）](./installation/persistent-storage.md)，帳號資料會存在 `emptyDir` 中，Pod 重啟後帳號將**還原為預設的 `admin` / `admin`**，屆時需重新走一次首次登入流程。
:::

## 以本機帳號登入

在登入畫面輸入帳號的 **Username** 與 **Password**，按「**Sign in**」。

本機帳號在「Settings → Users」建立，見 [管理使用者帳號](./features/users.md)。

## 以 Active Directory 帳號登入

管理員完成 [連接 Active Directory](./features/active-directory.md) 並 [授權](./features/active-directory-access.md) 你的帳號或你所屬的群組之後：

1. 在同一個登入畫面的 **Username** 輸入 Active Directory 的登入名稱，例如 `alice`。
2. 在 **Password** 輸入 Active Directory 的密碼。
3. 按「**Sign in**」。

Active Directory 帳號的密碼在 Active Directory 變更。以 Active Directory 帳號登入時，頁面右上角沒有「**Change password**」。

登入名稱可以使用的寫法見 [登入名稱的寫法](./features/active-directory-reference.md#登入名稱的寫法)。

## 以 LDAP 帳號登入

管理員完成 [連接 LDAP 目錄](./features/ldap.md) 並 [授權](./features/ldap-access.md) 你的帳號或你所屬的群組之後：

1. 在同一個登入畫面的 **Username** 輸入你在 LDAP 目錄中的帳號名稱，例如 `erin`。
2. 在 **Password** 輸入該帳號在 LDAP 目錄中的密碼。
3. 按「**Sign in**」。

LDAP 帳號的密碼在 LDAP 目錄變更。以 LDAP 帳號登入時，頁面右上角沒有「**Change password**」。

## 經由 Rancher 開啟 K8s Sentinel

K8s Sentinel 所在的叢集由 Rancher 管理時，可以從 Rancher 開啟 K8s Sentinel。Service 維持安裝時的 ClusterIP，不需要任何設定。以下是 Rancher 2.13 的畫面。

1. 登入 Rancher，進入 K8s Sentinel 所在的叢集。
2. 在頁面上方的 Namespace 篩選器選取 `sentinel-system`。
3. 進入「**Service Discovery > Services**」。
4. 在 `sentinel` 這一列的 **Target** 欄，點擊顯示為叢集 IP 與 Port 的連結（例如 `10.43.0.15:80`）。

K8s Sentinel 的登入畫面會在新分頁開啟，網址位於 Rancher 的位址之下。接著依上面的章節以本機帳號、Active Directory 帳號或 LDAP 帳號登入。

網址的格式與這種開啟方式的行為，見 [經由 Rancher 開啟](./login-reference.md#經由-rancher-開啟)。

## 登入失敗時

登入畫面會顯示失敗的原因，各訊息的意義見 [登入失敗的訊息](./login-reference.md#登入失敗的訊息)。

- 忘記本機管理員的密碼時，見 [重置管理員密碼](./troubleshooting.md#重置管理員密碼)
- Active Directory 帳號無法登入時，見 [排除 Active Directory 登入問題](./features/active-directory-troubleshooting.md)
- LDAP 帳號無法登入時，見 [排除 LDAP 登入問題](./features/ldap-troubleshooting.md)
