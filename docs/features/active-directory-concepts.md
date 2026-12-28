---
id: active-directory-concepts
title: 關於 Active Directory 登入
---

# 關於 Active Directory 登入

本頁說明 K8s Sentinel 以 Active Directory 帳號登入時的運作方式：密碼在哪裡檢查、存取權限如何決定、變更何時生效，以及這項功能的限制。

設定步驟見 [連接 Active Directory](./active-directory.md) 與 [授權 Active Directory 帳號與群組](./active-directory-access.md)，欄位與訊息見 [Active Directory 設定參考](./active-directory-reference.md)。

## 驗證在 Active Directory，授權在 K8s Sentinel

這項功能把兩件事分開：

- **這個人是誰**由 Active Directory 回答。K8s Sentinel 以 LDAPS（TCP 636）連到網域控制站，由網域控制站檢查密碼。K8s Sentinel 不保存任何 Active Directory 帳號的密碼，也不會在 Active Directory 中建立或修改任何東西
- **這個人能做什麼**由 K8s Sentinel 回答。角色與 Namespace 是在 K8s Sentinel 設定的，對象是單一帳號或一個 Active Directory 群組

因此 Active Directory 管理員不需要為 K8s Sentinel 調整目錄的結構，只需要提供一個可以讀取目錄的一般帳號。角色仍是 K8s Sentinel 自己的 [角色](./roles.md)，自訂角色與 [Namespace 限制](./namespace-access.md) 對 Active Directory 帳號同樣適用。

## 登入時發生的事

使用者在登入畫面送出帳號與密碼後：

1. K8s Sentinel 先把它當成本機帳號檢查。符合時直接登入，不會連到 Active Directory。
2. 不是本機帳號，且 Active Directory 登入已啟用時，K8s Sentinel 以 Bind 帳號連到網域控制站，在 Base DN 之下找出這個帳號，並讀取它所屬的所有群組，包含巢狀群組。
3. K8s Sentinel 另外開啟一條連線，以找到的帳號與使用者輸入的密碼向網域控制站登入。密碼正確與否、帳號是否被停用或鎖定，都由網域控制站判斷。
4. 密碼通過後，K8s Sentinel 依下一節的順序決定這個帳號的角色與 Namespace。

連線一律使用 LDAPS，並驗證網域控制站的憑證。沒有未加密的 LDAP，也沒有關閉憑證驗證的選項，因為這條連線上傳送的是使用者的密碼。

## 存取權限如何決定

```mermaid
flowchart TD
    A[Active Directory 已確認帳號與密碼] --> B{帳號在 Users 頁面\n有自己的角色?}
    B -- 有 --> C[使用該角色與 Namespace]
    B -- 沒有 --> D{帳號屬於 Group access\n列出的群組?}
    D -- 是 --> E[使用由上而下\n第一個符合的群組的設定]
    D -- 否 --> F[拒絕登入]
```

- **給單一帳號的角色優先於群組。** 在 Users 頁面加入的帳號，或是用「Access」修改過的帳號，以該處的設定為準，它所屬的群組不再有影響。這讓管理員可以為個別成員設定與群組不同的權限
- **群組之間，由上而下第一個符合的生效。** 一個帳號同時屬於多個列出的群組時，不會合併各群組的權限，而是只採用順序最前面的那一列。因此同時屬於兩個群組的人取得哪一組權限，取決於這兩列的順序
- **兩者都沒有的帳號被拒絕。** 密碼正確但沒有被授權的帳號，登入畫面會明確告知它沒有被授權，而不是顯示密碼錯誤。這樣使用者知道該找管理員，而不是去重設一組正確的密碼

經由群組登入的帳號，每一次登入都會依當時的群組重新決定角色與 Namespace。

## 變更何時生效

變更來自哪一邊，決定它多快生效。

**在 K8s Sentinel 做的變更立即生效。** 變更角色、變更 Namespace 或刪除帳號，都會影響該帳號已經開啟的 Session，因為 K8s Sentinel 在每一個請求都重新讀取帳號目前的設定。儲存 Active Directory 設定則會讓所有 Active Directory 帳號重新登入，因為它們的權限是依舊的設定決定的；儲存之前的 Session 之後不再有效，帳號被刪除之前的 Session 也是，即使之後又建立了同名的帳號。儲存當下正在進行的登入會被拒絕，使用者再登入一次即可。以名稱授權的角色在儲存後保留。

**在 Active Directory 做的變更在下次登入時生效。** K8s Sentinel 只在登入時詢問 Active Directory。帳號被停用、被鎖定或被移出群組後，已經開啟的 Session 會持續到它結束為止，最長是 [Session Timeout](./users-reference.md#session-timeout) 設定的時間。要讓它立即結束，在 Users 頁面刪除該帳號。

## 本機帳號的角色

本機帳號繼續存在，而且先被檢查。這有兩個結果：

- **網域控制站連不上時仍然進得去。** 本機帳號的登入不經過 Active Directory。K8s Sentinel 不允許刪除、降級或限制最後一個「角色為 Admin 且存取整個叢集」的本機帳號，Active Directory 帳號不計入這個條件。網域控制站連不上時，Active Directory 帳號的登入會顯示連不上，而不是密碼錯誤
- **本機帳號的名稱只屬於本機帳號。** 與本機帳號同名的名稱不會拿去問 Active Directory，Active Directory 中同名的帳號也無法登入

## 與 LDAP 同時啟用

Active Directory 登入可以與 [LDAP 登入](./ldap-concepts.md) 同時啟用。這時一個帳號來自其中一個目錄，而且之後一直屬於那個目錄；一個還沒有帳號的名稱，只有在兩個目錄都回應、且只有一個目錄有這個名稱時才能登入。完整的說明見 [兩個目錄同時啟用](./ldap-concepts.md#兩個目錄同時啟用)。

## 限制

- **不是免輸入密碼的單一登入。** 使用者仍然要在 K8s Sentinel 的登入畫面輸入一次 Active Directory 密碼。不支援 Kerberos、AD FS、SAML 與 OIDC
- **只有 LDAPS。** 連到網域控制站時不提供 389 Port 的未加密 LDAP，也不提供 StartTLS
- **一個伺服器位址、一個網域。** 第一台網域控制站連不上時，K8s Sentinel 不會改試第二台，也不會追蹤指向其他網域的 referral。有多台網域控制站時，Server URL 必須填入一個會連到存活那一台的名稱
- **帳號狀態只顯示一般訊息。** 密碼已到期、須變更密碼或被鎖定的帳號，看到的都是 `Invalid username or password`，原因在 K8s Sentinel 的 log，見 [帳號狀態與登入結果](./active-directory-reference.md#帳號狀態與登入結果)。密碼在 Active Directory 變更，不在 K8s Sentinel
- **Active Directory 本身會拒絕所屬群組超過大約一千個的帳號登入。**
- **以名稱填寫的群組符合每一個同名的群組。** Group access 中以名稱填寫的一列，符合 Base DN 之下任何 OU 中這個名稱的群組。以 DN 填寫的一列只符合那一個群組，見 [群組的比對](./active-directory-reference.md#群組的比對)
- **無法連線的網域控制站會被放棄。** 建立連線的時限是 10 秒，一次登入或一次 Test 向網域控制站提出的所有請求合計 20 秒
- **設定存放在資料目錄的 `directory.json`。** 使用預設的 `emptyDir` 時，Pod 被取代後設定與帳號都會消失，保留它們需要 PersistentVolume，見 [設定永久儲存（PV / PVC）](../installation/persistent-storage.md)
- **登入嘗試依來源位址限流。** 這與本機帳號相同。許多人從同一個位址（例如共用的 proxy）在同一時間登入時，可能被要求一分鐘後再試

## 測試範圍

這項功能在下列環境測試過：

- Windows Server 2019 的 Active Directory，單一網域、一台網域控制站
- 3000 個使用者、1200 個群組、20 層巢狀群組、一個屬於 1005 個群組的帳號，以及含有空白與非 ASCII 字元的名稱
- 直接開啟 K8s Sentinel、經由 Rancher 開啟，以及經由 Kubernetes API Server 的 service proxy 開啟
- 以 `deploy/install.sh` 安裝，以及以離線套件安裝

v0.98.0 的發行版本是以 Samba 的 Active Directory 網域控制站測試的，這項變更較早的版本以 Windows Server 測試過。

下列項目沒有測試過：

- 第二台網域控制站
- 子網域
- 第二個樹系
- 網域之間的信任關係
