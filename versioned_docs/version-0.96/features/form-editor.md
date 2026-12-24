---
id: form-editor
title: 表單編輯器
sidebar_position: 3
---

# 表單編輯器

## 功能說明

表單編輯器提供圖形化的視覺介面，讓使用者不需要手寫 YAML 即可設定 TracingPolicy 的四個區段：Pod Selector（目標 Pod 選擇）、Containers（容器選擇）、Process Rules（行程規則）與 File Rules（檔案規則）。右側的 **Generated YAML** 面板會隨表單變更即時更新，方便確認產生的 TracingPolicy 內容。

點擊 Tracing Policy 列表頁的「**+ New Policy**」即進入表單編輯器；點擊既有 Policy 的「**Edit**」則以表單模式編輯該 Policy。若偏好直接撰寫 YAML，請改用「**+ New YAML**」（見 [YAML 編輯器](./yaml-editor.md)）。

![TracingPolicy 表單編輯器](/img/features/policy/create.png)

:::note
Pod 的**網路存取規則**不在 TracingPolicy 表單中，由 [Network Policy](./network-policy.md)（Cilium Network Policy）統一管理。唯一的例外：**綁定行程上下文的網路控制**（例如「非白名單內的 binary 一發起對外連線就終止」）是 CNP 無法表達的（CNP 以工作負載身分判斷，無法區分 Pod 內的行程），這類 `tcp_connect` kprobe 可透過 [YAML 編輯器](./yaml-editor.md)撰寫；含網路 kprobe 的 Policy 在編輯時會以 YAML 模式開啟，避免表單儲存時遺失規則。
:::

---

## Basic Information（基本資訊）

| 欄位 | 必填 | 說明 |
|---|---|---|
| **Policy Name** | ✅ | TracingPolicy 資源名稱，需符合 Kubernetes 命名規範（小寫英文、數字與連字號） |
| **Namespace** | ✅ | 選擇目標 Namespace（建立 `TracingPolicyNamespaced`），或選擇 **cluster-wide** 建立套用全叢集的 `TracingPolicy` |

**執行模式（Mode）**：頁面右上角的 **Mode** 下拉選單設定此 Policy 的執行模式：

| Mode | 說明 |
|---|---|
| **Monitoring** | 僅記錄偵測到的事件，不阻擋任何行為 |
| **Protect** | 同時記錄事件並主動阻擋違規行為 |

---

## Containers（容器選擇）

Containers 區段位於 Pod Selector 下方，用來指定 Policy 要套用到 Pod 中的哪些容器。

![表單的 Containers 區段](/img/features/policy/containers.png)

- 點擊「**+ Add Container**」後，從清單選擇容器，可新增多個；「**Remove**」移除。清單列出 Pod Selector 目前選到的 Pod 所擁有的容器（包含 init container）；選不到任何 Pod 時改為自行輸入名稱。所有容器都已選完時，按鈕會停用
- 沒有指定任何容器時顯示 `All containers`，Policy 套用到所選 Pod 的**每一個容器**，包含 sidecar、由 webhook 加入的容器與 init container。這些容器全部以同一組規則檢查，因此 Process 白名單必須列出每一個容器會執行的程式
- 指定主要容器的名稱後，其他容器不受這個 Policy 影響
- 產生的 YAML 為 `containerSelector`，以容器名稱比對（`name In [...]`）

以其他方式選擇容器的 Policy（例如依 Image repository，或以排除的方式）需要以 [YAML 編輯器](./yaml-editor.md) 撰寫與編輯。

---

## Pod Selector（目標選擇）

Pod Selector 區段允許您將此 TracingPolicy 的規則限縮到特定 Pod，而非套用至 Namespace 內所有 Pod。

**操作步驟：**

1. 點擊「**+ Add Label**」新增一組 key=value Label 篩選條件
2. 可新增多組 Label；所有條件之間為 AND 邏輯（Pod 必須同時符合所有 Label 才受此 Policy 管轄）
3. 若 Pod Selector 留空，則 Policy 套用至 Namespace 內全部 Pod（或 cluster-wide 時套用全叢集）

:::tip[Selector 即時預覽]
編輯 Pod Selector 時，表單會即時顯示目前選擇器**實際匹配到哪些 Pod**。選不到任何 Pod 時以紅色警示（通常是 Label 打錯字）、空選擇器將套用到全部 Pod 時以橘色警示，讓「選錯對象」在 Apply 之前就被發現。
:::

---

## Process Rules（行程規則）

Process Rules 用於控制 Pod 內可以執行的程式（process/binary）。

**Mode 選項說明：**

| Mode | 說明 |
|---|---|
| **Whitelist** | 白名單：僅允許列表中指定的執行檔執行，其餘程式一律阻擋 |
| **Blacklist** | 黑名單：僅阻擋列表中指定的執行檔，其餘程式皆可正常執行 |

**操作步驟：**

1. 從 Mode 下拉選單選擇 Whitelist 或 Blacklist
2. 點擊「**+ Add**」新增執行檔路徑，例如 `/bin/bash`、`/usr/bin/curl`
3. 可新增多筆路徑

:::caution
路徑必須是**絕對路徑且完整比對**，僅輸入程式名稱（例如 `curl`）不會被接受。
:::

**執行原理：** 比對的是程式**被啟動時使用的路徑**，不會解開連結：`/bin/sh` 就寫 `/bin/sh`，不論它連結到哪裡。Whitelist 模式以 `NotEqual` 運算子比對（不在列表內即違規）；Blacklist 模式以 `Equal` 運算子比對（在列表內即違規）。Monitoring 模式下違規僅記錄事件，Protect 模式下直接阻擋執行。

比對發生在 kernel 已經找到檔案之後（`security_bprm_check`），因此會沿著 `PATH` 逐一嘗試各目錄的程式（`env`、`nice`、`xargs`、`timeout`，或以程式名稱呼叫的 subprocess）不會因為指令不在的那些目錄而被擋下。

:::caution[v0.84.6 之前儲存的 Policy 需要重新套用]
v0.84.6 之前儲存的 Policy 是在 `execve` 呼叫時比對，上述的嘗試會被看見，在 Protect 下會被終止（例如白名單同時列了 `/usr/bin/ls` 與 `/usr/bin/env`，`env ls` 仍會被終止）。請開啟該 Policy 並按「**Apply**」重新儲存。新的寫法使用 kprobe 參數的 `resolve` 屬性，在 Tetragon 1.8.0 上量測，較舊的 Tetragon 可能不接受。
:::

---

## File Rules（檔案規則）

File Rules 用於控制 Pod 對檔案系統的存取行為。與 Process Rules 一樣提供 **Mode** 切換：

| Mode | 說明 |
|---|---|
| **Blacklist**（預設） | 僅監控/阻擋列表中指定的路徑，其餘路徑不受影響 |
| **Whitelist** | 僅排除列表中指定的路徑，**其餘所有檔案存取都被監控/阻擋** |

兩種模式的表單長相不同：

**Blacklist：每條路徑一則規則**，各自設定：

| 欄位 | 說明 |
|---|---|
| **Path** | 要管制的檔案或目錄路徑（例如 `/etc/shadow`、`/root/.ssh`），採**前綴（Prefix）比對**，填目錄即涵蓋其下所有檔案；**必須是絕對路徑** |
| **Permission** | 管制的存取類型：`Read & Write` / `Read only` / `Write only` |
| **Exceptions** | 選填；可**繞過此規則**的行程執行檔絕對路徑（例如允許備份程式讀取管制目錄），可多筆 |

**Whitelist：單一排除群組**（點「+ Add」展開），整組共用設定：

| 欄位 | 說明 |
|---|---|
| **Excluded paths** | 不需監控的路徑清單，**其餘所有路徑都會被監控** |
| **Monitored access** | 選擇監控哪種存取：`Read & Write` / `Read only` / `Write only`（選 Read only 代表寫入完全不監控，不是「只允許讀」） |
| **Exception processes** | 選填；這些行程的檔案存取完全不受監控 |

**執行原理：** Tetragon 掛載 `security_file_permission` kprobe（LSM hook）監控檔案存取。Blacklist 為每條路徑一個 `Prefix` selector（Tetragon 的 selector 之間為 OR）；Whitelist 則產生**單一** selector，以一個 `NotPrefix` 涵蓋所有排除路徑、一個 `matchBinaries: NotIn` 涵蓋所有例外行程（多 selector 的 OR 語意會讓排除失效，故必須合併為一組）。

### 例外行程以檔案本身指定

File Rules 的例外行程（**Exceptions**、**Exception processes**）要填**檔案本身的路徑，不是連結**。這與 Process Rules 以及事件顯示的名稱不同，後兩者用的是程式被啟動時的路徑，表單上也有說明。

例如 `/bin/cat` 是連到 `/bin/busybox` 的連結時，把 `/bin/cat` 設為例外不會有任何效果；要填 `/bin/busybox`，而且這會讓所有連結到它的指令都成為例外，因為實際上只有一個檔案。

### 讓 `kubectl exec` 在檔案規則下仍可使用

container runtime 進入容器時會讀取 `/etc/passwd` 與 `/etc/group`（用來決定執行的使用者）。對這些檔案設定規則並切換為 Protect 後，所有 `kubectl exec` 都會失敗（exit code 137）。

- runtime 被終止時會留下一筆 Security Event，註明 Pod 與容器，行程顯示為 runtime（例如 `runc`）。Monitoring 模式下 runtime 自己的讀取不會被記錄，因為那不是工作負載的行為
- 要讓 `kubectl exec` 繼續可用，請把 runtime 加入該規則的例外行程，路徑以事件顯示的為準（某個節點可能是 `/usr/local/sbin/runc`，另一個可能是 `/usr/bin/crun`，依 runtime 與安裝方式而不同）

:::note[YAML 中的 `/sentinel/none` selector 請保留]
同時有 Process Rules 與帶例外行程的 File Rules 時，表單產生的 YAML 會在檔案 kprobe 最前面多一個比對 `/sentinel/none`（不存在的路徑）的 selector。它只出現在 YAML，不出現在表單。少了它，例外行程啟動的任何程式都不會再受 Process Rules 檢查（Tetragon 1.8.0 的行為），因此**不可移除**。v0.84.8 之前儲存的這類 Policy 請開啟後按「**Apply**」重新儲存。
:::

:::note[表單無法呈現的 YAML 不會被改寫]
手寫 YAML 若使用表單無法表達的形態（混用 `Prefix` / `NotPrefix`、`Mask` 運算子、多值 permission 等），編輯時會維持以 YAML 編輯器開啟，不會被表單儲存時改寫。
:::

---

## Generated YAML（即時預覽）

表單右側的 **Generated YAML** 面板會即時顯示依表單內容產生的 TracingPolicy YAML，面板右上角同時標示資源類型（`TracingPolicy` 或 `TracingPolicyNamespaced`）。每當表單有任何變更，預覽立即同步更新，方便在套用前確認最終內容。

確認無誤後，點擊頁面右上角的「**Apply**」即建立（或更新）Policy 並套用至叢集，Tetragon Agent 會在數秒內載入新規則。沒有填寫名稱，或表單內容無法產生有效的 Policy 時，**Apply** 無法點擊。
