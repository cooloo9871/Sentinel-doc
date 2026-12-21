---
id: cilium-install
title: 安裝與設定 Cilium
sidebar_position: 2
---

# 安裝與設定 Cilium

本頁說明使用 Cilium 的叢集必須具備的設定。沒有 Cilium 的叢集請見 [沒有 Cilium 的叢集](./without-cilium.md)。

| K8s Sentinel 功能 | 依賴的 Cilium 能力 |
|---|---|
| **Network Topology** | Hubble 流量觀測（含 L7），K8s Sentinel 透過 **Hubble Relay** 的 gRPC 串流讀取全叢集彙整後的 flow |
| **Network Policy** | `CiliumNetworkPolicy` / `CiliumClusterwideNetworkPolicy` CRD 與資料平面強制執行 |
| **Quarantine** | 以 Cilium 叢集層級 Policy（`sentinel-quarantine`）實現 Pod 網路隔離 |

---

## 步驟一：安裝 Cilium CLI

在可存取叢集的機器上安裝 [Cilium CLI](https://docs.cilium.io/en/stable/gettingstarted/k8s-install-default/)：

```bash
CILIUM_CLI_VERSION=$(curl -s https://raw.githubusercontent.com/cilium/cilium-cli/main/stable.txt)
CLI_ARCH=amd64
curl -L --fail --remote-name-all \
  https://github.com/cilium/cilium-cli/releases/download/${CILIUM_CLI_VERSION}/cilium-linux-${CLI_ARCH}.tar.gz{,.sha256sum}
sha256sum --check cilium-linux-${CLI_ARCH}.tar.gz.sha256sum
sudo tar xzvfC cilium-linux-${CLI_ARCH}.tar.gz /usr/local/bin
rm cilium-linux-${CLI_ARCH}.tar.gz{,.sha256sum}
```

---

## 步驟二：安裝 Cilium

執行以下指令將 Cilium 部署至叢集：

```bash
cilium install --version <version> \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost=<api-server-ip> \
  --set k8sServicePort=6443 \
  --set hubble.enabled=true \
  --set hubble.relay.enabled=true \
  --set hubble.metrics.enableNetworkPolicyCorrelation=true \
  --set rollOutCiliumPods=true \
  --set operator.rollOutPods=true
```

- `<version>`：要安裝的 Cilium 版本
- `<api-server-ip>`：kube-apiserver 的位址

每一個參數都必須設定：

| 參數 | 作用 |
|---|---|
| `hubble.enabled=true` | 開啟 Hubble 流量觀測，是 Network Topology 與 Cilium Policy 拒絕事件唯一的資料來源 |
| `hubble.relay.enabled=true` | 部署 **Hubble Relay**，將所有節點的 flow 彙整在單一 gRPC 端點後面。K8s Sentinel 連線 `hubble-relay` 讀取，不逐一連各節點的 agent；沒有 Relay 就沒有可讀的流量來源 |
| `hubble.metrics.enableNetworkPolicyCorrelation=true` | Hubble 回報被拒絕的流量時，標明是**哪一條** Policy 擋下的（`egress_denied_by` / `ingress_denied_by`），K8s Sentinel 直接顯示該名稱。未設定時 K8s Sentinel 只能以「哪些 Policy 管轄該 Pod 該方向」推論，會列出多個候選 |
| `kubeProxyReplacement=true` | Cilium 的 socket 層負載平衡會在流量被觀測**之前**將 Service 位址改寫為實際的 backend Pod，拓撲看到的才是真正的 Endpoint。交給 kube-proxy 時，flow 會帶著 ClusterIP，K8s Sentinel 會捨棄該連線（VIP 不是 Endpoint） |
| `k8sServiceHost` / `k8sServicePort` | kube-proxy 移除後，Cilium agent 無法再透過 Service VIP 連 kube-apiserver，必須直連（kubeadm 預設 `6443`） |
| `rollOutCiliumPods=true` / `operator.rollOutPods=true` | 設定變更時自動滾動重啟 agent 與 operator，`cilium upgrade` 的變更才會直接生效 |

:::note[Policy 名稱的適用範圍]
Hubble 只對**明確的** `ingressDeny` / `egressDeny` 規則回報 Policy 名稱。Whitelist 是以「缺少 allow 規則」達成拒絕，沒有規則可回報，K8s Sentinel 會以推論列出管轄該 Pod 的 Policy。
:::

:::note[不需要安裝的元件]
K8s Sentinel 本身就是 UI，不需要 Hubble UI。除上述 correlation 參數外的 `hubble.metrics` 也不需要，K8s Sentinel 不抓取 Hubble metrics。
:::

### 開放節點之間的 Port

Hubble Relay 透過 **TCP 4244** 讀取每個節點的 flow。節點有防火牆時，每個節點都必須對叢集內的其他節點開放下列 Port：

| Port | 用途 |
|---|---|
| **4244/tcp** | Hubble：Relay 讀取各節點的 flow |
| 4240/tcp | Cilium 節點健康檢查 |
| 8472/udp | VXLAN（Cilium 預設的 tunnel） |

使用 firewalld 的節點，在每個節點執行下列指令開放 4244：

```bash
sudo firewall-cmd --permanent --add-port=4244/tcp
sudo firewall-cmd --reload
```

上述指令作用於預設的 zone；節點網路介面屬於其他 zone 時，必須加上 `--zone=<zone>`。4244 只供叢集節點之間使用，不可對其他網路開放。

:::warning[4244 未開放時不會有明顯的錯誤]
Cilium 與 Hubble Relay 的 Pod 都會顯示正常，但 Relay 讀不到該節點的 flow：只有該節點看得到的連線不會出現在 Network Topology，該節點回報的 Policy 拒絕事件也會缺少。K8s Sentinel 會在 Dashboard、Event Sources 與 Network Topology 列出 Relay 連不到的節點。也可以用 [步驟三](#步驟三驗證安裝) 的 `hubble status` 確認。
:::

### 已安裝 Cilium 的叢集

叢集已安裝 Cilium 但缺少上述設定時，以 `cilium upgrade` 補上，並等待 Cilium Pod 滾動更新完成。`<version>` 必須填入叢集目前的 Cilium 版本（以 `cilium version` 查詢）：未指定時，`cilium upgrade` 會把 Cilium 升級到 CLI 內建的預設版本。既有的其他設定值會保留。

```bash
cilium upgrade --version <version> \
  --set hubble.enabled=true \
  --set hubble.relay.enabled=true \
  --set hubble.metrics.enableNetworkPolicyCorrelation=true
cilium status --wait
```

---

## 步驟三：驗證安裝

等待所有元件就緒：

```bash
cilium status --wait
```

預期 `Cilium`、`Operator`、`Hubble Relay` 皆顯示 `OK`。接著確認：

```bash
# Cilium DaemonSet 於每個節點正常運行
kubectl get pods -n kube-system -l k8s-app=cilium

# Hubble Relay 正常運行（K8s Sentinel 讀取 flow 的來源）
kubectl get pods -n kube-system -l k8s-app=hubble-relay

# Hubble Relay 連得到每個節點，Connected Nodes 必須等於節點總數（例如 2/2）
kubectl -n kube-system exec ds/cilium -c cilium-agent -- hubble status \
  --server "$(kubectl -n kube-system get svc hubble-relay -o jsonpath='{.spec.clusterIP}'):80"

# kube-proxy replacement 已啟用
kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep KubeProxyReplacement

# Policy correlation 已啟用，預期輸出 "true"
kubectl -n kube-system get cm cilium-config \
  -o jsonpath='{.data.hubble-network-policy-correlation-enabled}'

# Network Policy 所需的 CRD 已註冊
kubectl get crd | grep cilium.io
```

`kubectl get crd` 輸出必須包含 `ciliumnetworkpolicies.cilium.io` 與 `ciliumclusterwidenetworkpolicies.cilium.io`，這是 K8s Sentinel Network Policy 功能運作的前提。

:::note[Cilium 不在 kube-system 時]
K8s Sentinel 預設在 `kube-system` Namespace 尋找 Cilium。Cilium 安裝於其他 Namespace 時，必須在 K8s Sentinel 的 Deployment 上把環境變數 `CILIUM_NAMESPACE` 設為該 Namespace。
:::
