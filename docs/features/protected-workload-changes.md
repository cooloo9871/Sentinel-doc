---
id: protected-workload-changes
title: 變更受保護的工作負載而不中斷保護
sidebar_position: 8
---

# 變更受保護的工作負載而不中斷保護

本頁說明工作負載已經由 Protect 模式的 Tracing Policy 保護時，如何修改 Policy、上線新版本、變更 Label 與容器、維護節點，而不讓保護中斷。

這些步驟來自兩個事實：

- **直接修改 Policy 會讓它短暫失效。** Tetragon 套用修改的方式是先卸載舊的 Policy，再載入新的。每一次按下「**Apply**」或切換 **Mode**，每個節點上約有一秒這個 Policy 不生效：不阻擋，也不產生事件。新增或刪除一個 Policy 不會影響其他 Policy
- **行程必須在每一個選到該 Pod 的 Whitelist 上。** 多個 Policy 選到同一個 Pod 時，任何一個 Policy 不允許的行程都會被終止

Network Policy 的新增與修改不需要本頁的步驟：修改期間，已經允許的連線不會中斷。

---

## 修改 Protect 中的 Policy

修改規則（Process Rules、File Rules）或切換 Mode 時，先建立一個內容等於修改結果的暫時 Policy，再修改原 Policy。原 Policy 重新載入的那一秒，由暫時 Policy 繼續生效。

1. 在「**Tracing Policy**」頁面點擊「**+ New Policy**」，建立暫時 Policy：

   | 欄位 | 內容 |
   |---|---|
   | **Policy Name** | 尚未使用的名稱，例如 `<原 Policy 名稱>-temp` |
   | **Namespace**、**Pod Selector**、**Containers** | 與原 Policy 相同 |
   | **Process Rules**、**File Rules** | **修改完成後**要的內容 |
   | **Mode**（頁面右上角） | 修改完成後要的模式。新表單的預設值是 `Monitoring` |

   點擊「**Apply**」。

2. 確認每個節點的 Tetragon 都已載入暫時 Policy：

   ```bash
   for pod in $(kubectl -n sentinel-system get pods -l app.kubernetes.io/name=tetragon -o name); do
     echo "$pod"
     kubectl -n sentinel-system exec "$pod" -c tetragon -- tetra tracingpolicy list
   done
   ```

   每個節點的輸出都必須列出暫時 Policy，而且 `STATE` 是 `enabled`。同時記下原 Policy 的 `ID`，步驟 4 會用到：

   ```text
   pod/tetragon-gjg8w
   ID   NAME             DOMAIN   STATE     FILTERID   NAMESPACE   SENSORS          KERNELMEMORY   MODE      NPOST   NENFORCE   NMONITOR
   3    web-allow        k8s      enabled   3          shop        generic_kprobe   874.02 kB      enforce   37      37         0
   4    web-allow-temp   k8s      enabled   4          shop        generic_kprobe   874.02 kB      enforce   0       0          0
   ```

   `MODE` 欄位的 `enforce` 是 Protect，`monitor_only` 是 Monitoring。

3. 修改原 Policy：
   - 修改規則：點擊原 Policy 的「**Edit**」，把內容改成與暫時 Policy 相同，點擊「**Apply**」
   - 只切換模式：在列表的 **Mode** 欄位選擇目標模式，在確認對話框點擊「**Switch to Protect**」或「**Switch to Monitoring**」

4. 再次執行步驟 2 的指令。每個節點上，原 Policy 的 `STATE` 必須是 `enabled`，而且 `ID` 與步驟 2 記下的不同（代表新的內容已經載入）。

5. 點擊暫時 Policy 的「**Delete**」並確認。再次執行步驟 2 的指令，確認它已經不在任何節點的清單中。

Tetragon 位於其他 Namespace 時，把指令中的 `sentinel-system` 換成該 Namespace。列表中標示 **Not active** 的 Policy 沒有被載入。這個標示在儲存後自行出現，不需要按「**Refresh**」，見 [Not active](./tracing-policy.md#not-active)。

修改的內容在不同的步驟生效：

| 修改 | 生效的時間 |
|---|---|
| 收緊：Whitelist 移除路徑、Blacklist 加入程式、Monitoring 改為 Protect | 步驟 1，暫時 Policy 載入後 |
| 放寬：Whitelist 加入路徑、Blacklist 移除程式、Protect 改為 Monitoring | 步驟 3，原 Policy 重新載入時 |

### 以 YAML 編輯器開啟的 Policy

原 Policy 的「**Edit**」以 [YAML 編輯器](./yaml-editor.md) 開啟時，步驟 1 改為點擊「**+ New YAML**」，貼上修改完成後要的 YAML，並把 `metadata.name` 改為暫時的名稱。YAML 中的模式由 `action` 決定：`Sigkill` 是 Protect，`Post` 是 Monitoring。其餘步驟相同。

---

## 上線會執行不同程式的新版本

新版本執行的程式不在 Whitelist 上時，新 Pod 的這些程式會被終止。上線之前先把新的路徑加入 Whitelist。

1. **找出新版本的路徑。** 在測試環境執行新版本，進入 [Behavior Discovery](./behavior-discovery.md) 頁面，讀取該工作負載卡片上的 Process 列表（滑鼠懸停可見完整路徑）。不在現有 Whitelist 上的路徑就是要加入的路徑。

2. **把新的路徑加入 Whitelist。** 依 [修改 Protect 中的 Policy](#修改-protect-中的-policy) 進行，暫時 Policy 的 Whitelist 是「舊版本的路徑加上新版本的路徑」。

3. **在 Deployment 設定 `minReadySeconds` 與 `maxUnavailable`：**

   ```yaml
   spec:
     minReadySeconds: 10
     strategy:
       rollingUpdate:
         maxUnavailable: 0
   ```

   Tetragon 在容器啟動後片刻才把 Policy 套用上去，因此執行了不在 Whitelist 上的程式的新 Pod，會先成為 Ready，啟動後一到三秒程式才被終止。沒有 `minReadySeconds` 時，Deployment 把這個 Pod 算成可用，`kubectl rollout status` 回報成功，舊 Pod 被刪除，新 Pod 則反覆重啟，服務中斷。設定 `minReadySeconds: 10` 之後，舊 Pod 會留著繼續服務，rollout 不會完成。

4. **上線新版本，等待完成：**

   ```bash
   kubectl -n <namespace> rollout status deployment/<name>
   ```

   rollout 沒有完成時，「**Events → Security Events**」會列出新 Pod 被終止的程式。Tracing Policy 列表不會有任何標示。

   舊版本的路徑仍然在 Whitelist 上，因此可以退回舊版本：

   ```bash
   kubectl -n <namespace> rollout undo deployment/<name>
   ```

5. **不再需要退回舊版本之後，移除舊的路徑。** 同樣依 [修改 Protect 中的 Policy](#修改-protect-中的-policy) 進行，暫時 Policy 的 Whitelist 只有新版本的路徑。

Policy 以 Label 選取 Pod，不是以 Deployment。Canary Deployment 的 Pod 帶有 Policy 選取的 Label 時，步驟相同：步驟 2 在 canary 上線之前完成，步驟 5 在所有 Pod 都是新版本之後進行。

---

## Image Lockdown 的工作負載換成帶有新檔案的 Image

[Image Lockdown](./image-lockdown.md) 的清單要等新 Image 的容器開始執行後才會重新讀取。新 Image 一啟動就執行舊 Image 沒有的檔案時，先以一個手動建立的 Whitelist 接手保護，再讓鎖定離開 Protect。

1. **建立手動的 Whitelist。** 在「**Tracing Policy**」頁面點擊「**+ New Policy**」：

   | 欄位 | 內容 |
   |---|---|
   | **Policy Name** | 尚未使用的名稱，例如 `<工作負載名稱>-rollout` |
   | **Namespace** | 工作負載的 Namespace |
   | **Pod Selector** | 工作負載 selector 的 Label |
   | **Containers** | 工作負載的容器 |
   | **Process Rules** | `Whitelist`，列出新舊兩個版本會執行的路徑。路徑依 [上線會執行不同程式的新版本](#上線會執行不同程式的新版本) 的步驟 1 取得 |
   | **Mode**（頁面右上角） | `Protect` |

   點擊「**Apply**」，並以 [修改 Protect 中的 Policy](#修改-protect-中的-policy) 步驟 2 的指令確認每個節點都已載入。

2. **把鎖定切換為 Monitoring。** 在列表中 `image-lock-<工作負載名稱>` 的 **Mode** 欄位選擇 `Monitoring`。

3. **上線新的 Image，等待完成：**

   ```bash
   kubectl -n <namespace> rollout status deployment/<name>
   ```

4. **等待 K8s Sentinel 重新讀取清單。** 鎖定的 Policy 以註記記錄清單是從哪些 Image 讀取的：

   ```bash
   kubectl -n <namespace> get tracingpolicynamespaced image-lock-<name> \
     -o jsonpath='{.metadata.annotations.sentinel\.io/image-lock-built-from}{"\n"}'
   ```

   輸出列出新 Image 的 digest 時，清單已經重新讀取。執行中 Pod 的 digest 以下列指令查看：

   ```bash
   kubectl -n <namespace> get pods -l <label> \
     -o jsonpath='{range .items[*]}{.metadata.name}{" "}{.status.containerStatuses[*].imageID}{"\n"}{end}'
   ```

5. **把鎖定切回 Protect**，並以同一個指令確認每個節點上 `image-lock-<name>` 的 `STATE` 是 `enabled`、`MODE` 是 `enforce`。

6. **刪除步驟 1 建立的 Whitelist。**

Whitelist 比對的是程式被啟動時使用的路徑，Image Lockdown 比對的是檔案本身。指令都連結到同一個檔案的 Image（例如以 busybox 為基礎的 Image），Whitelist 要列出指令的路徑（`/bin/sh`），不是連結指向的檔案。Behavior Discovery 列出的就是啟動時使用的路徑。

---

## 變更 Label、容器名稱或加入容器之前

Policy 以 **Pod Selector** 的 Label 與 **Containers** 的容器名稱選取對象。工作負載改掉其中任何一個之後，Policy 不再選到新的 Pod 或容器，保護就此結束，而 K8s Sentinel **不會提示**：Tracing Policy 列表仍然顯示 `Protect`，沒有任何標示。

| 變更 | 沒有先處理的結果 |
|---|---|
| Pod 的 Label 改掉，Policy 的 Pod Selector 使用該 Label | 新的 Pod 完全不受這個 Policy 保護 |
| 容器改名，Policy 的 Containers 指定了舊名稱 | 新的 Pod 完全不受這個 Policy 保護 |
| 加入 sidecar 或 init container，Policy 的 Containers 指定了其他容器 | 新加入的容器不受這個 Policy 保護 |
| 加入 sidecar 或 init container，Policy 的 Containers 是 `All containers` | 新加入的容器受同一個 Whitelist 檢查，它的程式不在 Whitelist 上時會被終止 |

在變更之前：

1. **確認 Policy 目前選到什麼。** 點擊 Policy 的「**Edit**」，Pod Selector 下方會列出目前選到的 Pod，例如 `Selects 2 pods in shop: web-567797d7b6-bjs5c, web-567797d7b6-w7x4t`；Containers 區段列出指定的容器，沒有指定時顯示 `All containers`。

2. **讓新的 Pod 與容器在上線時就有 Policy：**

   | 變更 | 上線之前 |
   |---|---|
   | Label 改掉 | 建立另一個 Policy，規則與 Mode 相同，Pod Selector 使用新的 Label |
   | 容器改名，或加入容器而 Policy 指定了容器 | 建立另一個 Policy，規則依該容器執行的程式填寫，Mode 相同，以新的容器名稱選取 |
   | 加入容器而 Policy 是 `All containers` | 依 [修改 Protect 中的 Policy](#修改-protect-中的-policy) 把新容器執行的路徑加入 Whitelist |

   表單的 Containers 清單只列出目前選到的 Pod 所擁有的容器。以尚未存在的容器名稱建立 Policy 時，點擊「**+ New YAML**」，貼上原 Policy 的 YAML，改掉 `metadata.name`，並把 `containerSelector` 的值改為新的容器名稱：

   ```yaml
     containerSelector:
       matchExpressions:
       - key: name
         operator: In
         values:
         - <新的容器名稱>
   ```

   以 [修改 Protect 中的 Policy](#修改-protect-中的-policy) 步驟 2 的指令確認每個節點都已載入新的 Policy。

3. **上線變更。**

4. **確認新的 Pod 已被選到。** 點擊新 Policy 的「**Edit**」，Pod Selector 下方必須列出新的 Pod。

5. **所有舊的 Pod 都被取代之後，刪除不再選到任何對象的原 Policy。** Label 改掉之後，原 Policy 的 Pod Selector 下方顯示 `Selects no pods in <namespace> right now. A typo in a label selects nothing, silently.`

---

## 加入或重啟節點

節點上的 Tetragon 尚未就緒並載入 Policy 之前啟動的 Pod 不受保護，直到 Tetragon 就緒為止。新節點加入叢集，或節點重啟時，依下列順序進行：

1. 讓節點不接受新的 Pod。新節點在加入叢集後立刻執行，要重啟的節點在重啟之前執行：

   ```bash
   kubectl cordon <node>
   ```

2. 等待該節點的 Tetragon 就緒：

   ```bash
   kubectl -n sentinel-system rollout status daemonset/tetragon
   kubectl -n sentinel-system get pods -l app.kubernetes.io/name=tetragon -o wide \
     --field-selector spec.nodeName=<node>
   ```

3. 確認該節點的 Tetragon 已載入 Policy（每一個 Policy 的 `STATE` 都是 `enabled`）：

   ```bash
   kubectl -n sentinel-system exec <該節點的 tetragon Pod> -c tetragon -- tetra tracingpolicy list
   ```

4. 讓節點恢復接受 Pod：

   ```bash
   kubectl uncordon <node>
   ```

`kubectl cordon` 只擋下之後才排程到該節點的 Pod。DaemonSet 的 Pod、指定了 `nodeName` 的 Pod，以及在原地重啟的容器不受影響。

### 重啟 Tetragon

Tetragon 重啟時，該節點上所有 Policy 有四到五秒完全不生效，Process Rules 與 File Rules 都是。Tetragon 回來後會自動重新載入每一個 Policy，不需要手動處理。

```bash
kubectl -n sentinel-system rollout restart daemonset/tetragon
kubectl -n sentinel-system rollout status daemonset/tetragon
```

DaemonSet 一次重啟一個節點，前一個節點完成後才處理下一個，因此不會有兩個節點同時沒有保護。

Tetragon 回來後就開始阻擋。K8s Sentinel 監看 Tetragon 的 Pod，新的 Pod 一進入 Running 就重新連線，不需要手動處理，也不需要等待。

K8s Sentinel 沒有讀取該節點的那段時間，被阻擋的行為不會出現在 Security Events，也無法補回。這段時間不需要自行推算：

- 「**Events → Security Events**」依時間列出一秒以上的每一段，例如 `demo-worker · not recorded · 2026/12/30 08:36:02 – 08:36:07 · 5 s`，見 [沒有被記錄的時間](./notifications.md#沒有被記錄的時間)
- 「**Cluster → Event Sources**」該節點的卡片在重新連線期間顯示 **Reconnecting**，並以 **Not recorded** 顯示最近的一段

---

## Rollout 之前保留被隔離的 Pod

[Quarantine](./quarantine.md) 的隔離記錄在 Pod 上，不是在工作負載上。Deployment 進行 rollout 時，沒有被保留的隔離 Pod 會與其他舊 Pod 一起被刪除，容器中的證據隨之消失，取代它的新 Pod 沒有被隔離。

不需要手動變更 Pod 的 Label：

- 隔離時，確認對話框的「**Keep through rollouts**」預設為勾選。以這種方式隔離的 Pod 已經從 Deployment 移出
- 已經被隔離而沒有保留的 Pod，在 rollout 之前進入「**Policies → Quarantine**」，點擊該列的「**Keep**」。**Kept** 欄位為 `Yes` 之後再進行 rollout

被保留的 Pod：

- 不再屬於 Deployment 的 ReplicaSet，rollout、rollback 與調整副本數都不會刪除它
- 其他 Label 都保留，因此選到它的 Tracing Policy 繼續生效，隔離也繼續生效
- Deployment 會立刻補上一個新的 Pod，副本數不變

只有 Deployment 的 Pod 可以保留。被保留的 Pod 仍然會因為節點 drain、節點遺失與驅逐而消失，Service 與 PodDisruptionBudget 也仍然計入它，見 [Quarantine 參考](./quarantine-reference.md)。

調查完成後刪除這個 Pod：

```bash
kubectl -n <namespace> delete pod <pod-name>
```
