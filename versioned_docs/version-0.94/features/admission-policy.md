---
id: admission-policy
title: Admission Policy
sidebar_position: 11
---

# Admission Policy

## 功能說明

Admission Policy 提供視覺化的 Kubernetes **ValidatingAdmissionPolicy（VAP）** 建立工具，讓使用者不需要手動撰寫 CEL 表達式，即可透過圖形化表單建立資源准入規則。所有透過 K8s Sentinel 建立的 ValidatingAdmissionPolicy 會直接套用於 Kubernetes API Server，在資源被建立或更新時即時進行驗證攔截。

---

## 頁面結構

Admission Policy 頁面分為兩個標籤頁：

- **Policies**：列出叢集中所有 ValidatingAdmissionPolicy 資源
- **Bindings**：列出所有 ValidatingAdmissionPolicyBinding 資源，用於將 Policy 綁定至特定 Namespace 或資源

![Admission Policy 列表頁](/img/features/admission-policy/list.png)

---

## 建立新 Policy

點擊頁面右上角的「**+ New Policy**」按鈕，進入圖形化建立介面。

![建立 Admission Policy 表單](/img/features/admission-policy/new-form.png)

:::note[名稱已存在時會被拒絕]
以已存在的名稱建立 Policy 或 Binding 會被拒絕，訊息為 `An admission policy named "..." already exists. Choose another name.`（Binding 則為 `A binding named ...`），不會覆蓋既有的物件。從列表編輯既有的 Policy 不受影響。
:::

### 支援的規則類型

K8s Sentinel 提供十九種內建規則類型，從「**Rule Type**」下拉選單選擇：

![Rule Type 下拉選單中的十九種規則類型](/img/features/admission-policy/rule-types.png)

| 規則類型 | 說明 |
|---|---|
| **Label Check** | 要求或拒絕具有特定 Label key=value 的資源，可多條規則 |
| **Annotation Check** | 要求或拒絕具有特定 Annotation 的資源 |
| **Image Policy** | 禁止 `:latest` 標籤、要求 Image 來自指定 Registry。涵蓋 **initContainers 與 ephemeral（debug）containers**，Registry 前綴比對不分大小寫，帶 port 的 Registry（`myreg:5000/app`）無標籤時也會被拒絕 |
| **Replica Limit** | 限制 Deployment / StatefulSet 的副本數上限。**`kubectl scale` 與 HPA 經由 scale 子資源的調整同樣受限** |
| **Resource Limits** | 以 **Limit Type** 選擇要求 Container 必須設定 CPU Limit、Memory Limit 或兩者，涵蓋所有工作負載類型與 initContainers。可另外為所要求的項目設定 **Max CPU limit** 與 **Max memory limit** 上限；只要求 CPU 時不會出現 Memory 的上限欄位，反之亦然。上限以 Kubernetes 的數量寫法填寫（如 `2`、`500m`、`4Gi`）；設定上限後，超過上限或**沒有設定該項 Limit** 的 Container 都會被拒絕 |
| **Security Context** | 禁止 privileged 容器、要求 runAsNonRoot（尊重 Pod 與 Container 層級的繼承）。涵蓋 ephemeral（debug）containers。可要求 `allowPrivilegeEscalation: false`（**No Privilege Escalation**）；此欄位必須明確寫出，因為未設定即代表允許 |
| **Host Access** | 禁止 hostNetwork、hostPID、hostIPC 等主機資源共用設定 |
| **ConfigMap Size** | 限制 ConfigMap 的**總大小**（KB，`data` 與 `binaryData` 合計、含 key 名稱）。新物件必須符合上限；既有超標物件可維持或縮小但**不可再成長** |
| **Secret Size** | 同樣的總大小上限套用於 Secret，`data` 以 base64 **解碼後**的實際大小計算；受管型別（`kubernetes.io/service-account-token`、`bootstrap.kubernetes.io/token`、`helm.sh/release.v1`）自動豁免 |
| **Vulnerability Limit** | 拒絕 Critical 或 High 弱點數量超過上限的 Image，依據 K8s Sentinel 自己的掃描結果。見 [以掃描結果阻擋部署](./vulnerability-admission.md) |
| **Blocked CVEs** | 拒絕含有指定弱點編號的 Image，不論嚴重性。見 [以掃描結果阻擋部署](./vulnerability-admission.md) |
| **Scanned Images** | 拒絕 K8s Sentinel 沒有掃描結果的 Image。見 [以掃描結果阻擋部署](./vulnerability-admission.md) |
| **Host Path Volumes** | 禁止 `hostPath` volume：全部（**Every hostPath volume**），或只禁止會觸及指定路徑者。指定 `/var/run` 時，`/var/run/docker.sock` 會被拒絕，包含它的 `/var` 與 `/`，以及刻意規避比對的寫法（`//var/run`）也會被拒絕 |
| **Environment Variables** | 要求每個 Container 都必須有指定的環境變數（**Required in every container**），並禁止其他變數（**Not allowed**），兩者都以逗號分隔。禁止的名稱採**完整比對、不分大小寫**（`pass` 會拒絕 `PASS` 與 `Pass`，但不會拒絕 `DB_PASS`）；必要的名稱則必須完全相同 |
| **Capabilities** | 禁止 Container 加入指定的 capability（**Not allowed, separated by commas**），並可要求每個 Container 都 drop `ALL`（**Every container must drop ALL**）。名稱有無 `CAP_` 前綴、大小寫都視為相同；加入 `ALL` 會連同指定的 capability 一起被拒絕。init 與 ephemeral containers 同樣受檢，因此要求 drop `ALL` 時，`kubectl debug` 必須加上 `--profile=restricted` |
| **Read-only Filesystem and Seccomp** | 要求每個 Container 與 init container 設定 `readOnlyRootFilesystem: true`（**Require a read-only root filesystem**），以及要求使用 `RuntimeDefault` 或 `Localhost` 的 seccomp profile（**Require the RuntimeDefault or a Localhost seccomp profile**）。Container 沒有自己的 profile 時採用 Pod 的設定；兩者都沒有設定的工作負載會被拒絕，不論節點的預設值為何 |
| **Host Ports** | 禁止 `hostPort`。**Host ports still allowed, separated by commas** 留空時全部禁止，填入 Port 時只允許清單內的 Port |
| **Service Account** | 禁止使用 `default` service account（**Forbid the default service account**），沒有指定 service account 的工作負載即屬於此類；以及要求 Pod spec 設定 `automountServiceAccountToken: false`（**Require automountServiceAccountToken: false**） |
| **Service Exposure** | 禁止類型為 `LoadBalancer`、`NodePort` 或 `ExternalName` 的 Service（各自勾選），以及禁止 `externalIPs`（**Forbid externalIPs**）。只套用於 Service |

### 表單欄位說明

| 欄位 | 說明 |
|---|---|
| **Policy Name** | ValidatingAdmissionPolicy 資源名稱，需符合 Kubernetes 命名規範 |
| **Rule Type** | 從下拉選單選擇上述十九種規則類型之一 |
| **Apply To** | 選擇此 Policy 適用的資源類型（All Workloads、Pod、Deployment、StatefulSet、DaemonSet、Job、CronJob、Namespaces）；工作負載規則同時涵蓋 ReplicationController。此欄位只在 Label Check 與 Annotation Check 出現，其他規則類型的適用資源是固定的 |
| **規則細節** | 依選擇的規則類型顯示對應的設定欄位；Violation Message 留空時使用具體的預設訊息（欄位的 placeholder 會即時預覽） |

每一條規則都必須填寫完整才能點擊 **Apply**。彼此矛盾、任何資源都無法同時符合的規則也無法套用：

- Label Check、Annotation Check：同一個 key 既要求等於某個值，又禁止該值
- Image Policy：同時要求兩個不同的 Registry
- Environment Variables：同一個變數同時列在必要與禁止的清單

:::note[已知的涵蓋範圍限制]
- Size 規則對超過 200 個 key 的物件會跳過驗證（成本上限保護，避免大物件在 `failurePolicy: Fail` 下永遠無法更新）
- Security Context 規則不涵蓋 capability、唯讀的根檔案系統與 seccomp；Host Access 規則不涵蓋 `hostPort`。這些設定由各自的規則類型負責
- Host Ports 規則：使用 host network 的 Pod，其宣告的每個 Port 都會被 API Server 補上 `hostPort`，因此也在限制範圍內。API Server 只對 Pod 這麼做，不會修改工作負載的 template，所以使用 host network 的 Deployment 會被接受，它的 Pod 之後才被拒絕
- Service Account 規則看不到 ServiceAccount 物件本身的 `automountServiceAccountToken` 設定
- Host Path Volumes 規則不檢查其他類型的 volume，也不會追蹤節點上的符號連結
- Environment Variables 規則看不到 Container 以 `envFrom` 取得的變數，因為那些名稱存放在 Policy 讀不到的 ConfigMap 或 Secret 中；禁止的名稱會一併檢查 init 與 ephemeral containers
:::

### YAML 即時預覽

表單右側提供 **Generated YAML** 即時預覽區，顯示根據表單設定自動產生的完整 `ValidatingAdmissionPolicy` YAML，方便確認 CEL 表達式與規則內容是否符合預期。

---

## 以 YAML 建立 Policy

表單無法表達的規則，點擊「**+ New YAML**」按鈕，直接貼上完整的 `ValidatingAdmissionPolicy` YAML 定義進行建立。

:::note[Edit 的開啟方式]
以表單建立的 Policy，點擊 `Edit` 會重新以**表單**開啟（kube-apiserver 自動補上的預設欄位如 `matchPolicy: Equivalent` 不影響判定）；以 `kubectl apply` 建立、或包含表單無法呈現之非預設設定的 Policy，則以 **YAML 編輯器**開啟，避免表單儲存時抹掉這些設定。Bindings 的行為相同。
:::

---

## Bindings 管理

切換至「**Bindings**」標籤頁可管理 `ValidatingAdmissionPolicyBinding` 資源。

![Bindings 標籤頁](/img/features/admission-policy/bindings.png)

Binding 用於將已建立的 ValidatingAdmissionPolicy 綁定至指定範圍，並設定違規時的行為（Deny / Audit / Warn）。**Deny** 與 **Warn** 不能同時選取（API Server 不接受這種組合），選取其中一個會取消另一個；**Audit** 可以與任一個搭配。

仍被 Binding 使用的 Policy 不能刪除，頁面會顯示 `admission policy "..." is used by binding "..."; delete the binding first`。必須先刪除 Binding，再刪除 Policy。

**Namespace 範圍**支援三種模式，皆可**多選**：

| 模式 | 說明 |
|---|---|
| **All namespaces** | 不過濾，全叢集生效（提示會註明包含 `kube-system`） |
| **Only these namespaces** | 僅在勾選的 Namespace 生效（`matchExpressions` 的 `In`） |
| **All except these namespaces** | 除勾選外全部生效（`NotIn`），例如排除 `kube-system` / `kube-public` / `kube-node-lease` 的經典全叢集防護 |

:::tip
使用 ConfigMap / Secret Size 規則時，必須以「All except」排除 `kube-system` 等系統 Namespace，否則 kubelet 與控制器超過上限的系統性寫入也會被拒絕。
:::

**執行原理：** K8s Sentinel 透過 Kubernetes API Server 建立 `ValidatingAdmissionPolicy` 與 `ValidatingAdmissionPolicyBinding` 資源。API Server 在處理每個符合 `matchConstraints` 的資源請求時，會自動評估 CEL 表達式，驗證不通過時依 `failurePolicy` 設定決定拒絕或警告。

## 被限制在部分 Namespace 的 Admin

被限制在部分 Namespace 的 Admin 可以為自己的 Namespace 建立 Policy 與 Binding，受限的 Viewer 可以查看。這類 Policy 會被標記所屬的 Namespace 並受到額外限制（Binding 只能是「Only these namespaces」、只比對 Namespace 層級資源等），詳見 [依 Namespace 限制帳號存取](./namespace-access.md)。

:::info
Admission Policy 需要 Kubernetes 1.26+ 並已啟用 `ValidatingAdmissionPolicy` feature gate（Kubernetes 1.28+ 預設啟用）。
:::
