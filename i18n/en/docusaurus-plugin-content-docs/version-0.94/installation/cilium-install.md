---
id: cilium-install
title: Installing and Configuring Cilium
sidebar_position: 2
---

# Installing and Configuring Cilium

This page lists the settings a cluster that uses Cilium must have. For a cluster without Cilium, see [Clusters Without Cilium](./without-cilium.md).

| K8s Sentinel feature | Required Cilium capability |
|---|---|
| **Network Topology** | Hubble flow observation (including L7). K8s Sentinel reads the cluster-wide aggregated flows from **Hubble Relay** over gRPC |
| **Network Policy** | The `CiliumNetworkPolicy` / `CiliumClusterwideNetworkPolicy` CRDs and data-plane enforcement |
| **Quarantine** | Pod network isolation is implemented with a cluster-wide Cilium policy (`sentinel-quarantine`) |

---

## Step 1: Install the Cilium CLI

On a machine with cluster access, install the [Cilium CLI](https://docs.cilium.io/en/stable/gettingstarted/k8s-install-default/):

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

## Step 2: Install Cilium

Deploy Cilium to the cluster:

```bash
cilium install --version <version> \
  --set kubeProxyReplacement=true \
  --set k8sServiceHost=<api-server-ip> \
  --set k8sServicePort=6443 \
  --set hubble.enabled=true \
  --set hubble.relay.enabled=true \
  --set rollOutCiliumPods=true \
  --set operator.rollOutPods=true
```

- `<version>`: the Cilium version to install
- `<api-server-ip>`: the address of the kube-apiserver

Every flag is required:

| Flag | What it does |
|---|---|
| `hubble.enabled=true` | Turns on Hubble flow observation, the only source for Network Topology and Cilium policy denials |
| `hubble.relay.enabled=true` | Deploys **Hubble Relay**, which aggregates every node's flows behind one gRPC endpoint. K8s Sentinel connects to `hubble-relay` and does not reach into each node's agent; without Relay there is no flow source to read |
| `kubeProxyReplacement=true` | Cilium's socket-level load balancer rewrites a Service address to the backend pod **before** the flow is observed, so the topology sees the real endpoint. Left to kube-proxy, the flow carries the ClusterIP and K8s Sentinel drops that connection (a VIP is not an endpoint) |
| `k8sServiceHost` / `k8sServicePort` | Once kube-proxy is gone, the Cilium agents can no longer reach the kube-apiserver through a Service VIP and must connect to it directly (`6443` by default on kubeadm) |
| `rollOutCiliumPods=true` / `operator.rollOutPods=true` | Restart the agent and the operator on a configuration change, so a change made with `cilium upgrade` takes effect at once |

:::note[Policy correlation needs no setting]
When Hubble reports a denied flow it names **which** policy denied it (`egress_denied_by` / `ingress_denied_by`), and K8s Sentinel shows that name. The feature is `hubble.networkPolicyCorrelation.enabled`, which is `true` by default since Cilium 1.18, so the install command does not carry it. Cilium 1.17 and earlier do not have it; there, or where it is switched off, K8s Sentinel can only infer the policy by asking which ones govern that pod in that direction, and lists several candidates.
:::

:::note[Where the policy name applies]
Hubble names a policy only for an **explicit** `ingressDeny` / `egressDeny` rule. A whitelist denies by the absence of an allow rule, so there is no rule to report, and K8s Sentinel lists the policies that govern the pod by inference.
:::

:::note[Components that are not needed]
K8s Sentinel is the UI, so Hubble UI is not needed. Neither is `hubble.metrics`: K8s Sentinel does not scrape Hubble metrics.
:::

### Open the Ports Between the Nodes

Hubble Relay reads every node's flows over **TCP 4244**. When the nodes have a firewall, every node must open these ports to the other nodes of the cluster:

| Port | For |
|---|---|
| **4244/tcp** | Hubble: Relay reads each node's flows |
| 4240/tcp | Cilium health checks between nodes |
| 8472/udp | VXLAN (Cilium's default tunnel) |

On nodes that use firewalld, open 4244 by running this on every node:

```bash
sudo firewall-cmd --permanent --add-port=4244/tcp
sudo firewall-cmd --reload
```

The commands act on the default zone; when the node's network interface is in another zone, `--zone=<zone>` must be added. Port 4244 is for the cluster's nodes only and must not be open to other networks.

:::warning[A closed 4244 shows no obvious error]
The Cilium and Hubble Relay pods all look healthy, but Relay cannot read that node's flows: connections only that node sees are missing from Network Topology, and so are the policy denials it reports. K8s Sentinel names the nodes Relay cannot reach on the Dashboard, Event Sources and Network Topology. Relay itself can be asked with `hubble status` in [Step 3](#step-3-verify).
:::

### A Cluster That Already Has Cilium

When Cilium is installed but lacks these settings, add them with `cilium upgrade` and wait for the Cilium pods to roll out. `<version>` must be the Cilium version the cluster runs now (`cilium version` shows it): without it, `cilium upgrade` moves Cilium to the CLI's built-in default version. Every other value already set is kept.

```bash
cilium upgrade --version <version> \
  --set hubble.enabled=true \
  --set hubble.relay.enabled=true
cilium status --wait
```

---

## Step 3: Verify

Wait for all components to become ready:

```bash
cilium status --wait
```

`Cilium`, `Operator`, and `Hubble Relay` all report `OK`. Then confirm:

```bash
# Cilium DaemonSet running on every node
kubectl get pods -n kube-system -l k8s-app=cilium

# Hubble Relay running (the flow source K8s Sentinel reads)
kubectl get pods -n kube-system -l k8s-app=hubble-relay

# Hubble Relay reaches every node; Connected Nodes must equal the number of nodes (for example 2/2)
kubectl -n kube-system exec ds/cilium -c cilium-agent -- hubble status \
  --server "$(kubectl -n kube-system get svc hubble-relay -o jsonpath='{.spec.clusterIP}'):80"

# kube-proxy replacement is active
kubectl -n kube-system exec ds/cilium -- cilium-dbg status | grep KubeProxyReplacement

# Policy correlation is on; the expected output is "true" (the default since Cilium 1.18)
kubectl -n kube-system get cm cilium-config \
  -o jsonpath='{.data.hubble-network-policy-correlation-enabled}'

# CRDs needed by the Network Policy feature are registered
kubectl get crd | grep cilium.io
```

The `kubectl get crd` output must include `ciliumnetworkpolicies.cilium.io` and `ciliumclusterwidenetworkpolicies.cilium.io`, which K8s Sentinel's Network Policy feature depends on.

:::note[When Cilium is not in kube-system]
K8s Sentinel looks for Cilium in the `kube-system` namespace. When Cilium is installed elsewhere, the `CILIUM_NAMESPACE` environment variable on the K8s Sentinel Deployment must name that namespace.
:::
