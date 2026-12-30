---
id: audit-webhook
title: Wiring Up the API Server Audit Log
sidebar_position: 6
---

# Wiring Up the API Server Audit Log

This page shows how to make kube-apiserver send its audit log to K8s Sentinel through the **audit webhook** on a kubeadm-deployed cluster. Once it is done, [Admission Events](../features/admission-events.md) records every request a ValidatingAdmissionPolicy refused or warned about, including requests refused at the moment of `kubectl apply`.

K8s Sentinel takes the audit log only with its token. A request without the token, or with a wrong one, is refused and nothing of it is stored.

- **Every control plane node needs step 2 to step 4.** Each node has an API server of its own, which reads the files on its own node. One that was left out sends no audit log, and the requests refused through it are missing from Admission Events
- Every node uses an audit policy file with the same content
- Install K8s Sentinel first: the configuration file needs the ClusterIP of the K8s Sentinel Service and the token
- OpenShift does not use the steps on this page, see [OpenShift](#openshift)

For the behaviour of the endpoint, the limits on what it takes and how each state is decided, see [Audit Webhook Reference](./audit-webhook-reference.md).

## Step 1: Get the token

The installers ([Kubernetes Job Installation](./job-install.md), [Local Script Installation](./script-install.md) and [Offline Installation](./offline-install.md)) generate a random token and store it in the Secret `sentinel-audit-webhook` in `sentinel-system`, under the key `token`. Read the token:

```bash
kubectl -n sentinel-system get secret sentinel-audit-webhook \
  -o jsonpath='{.data.token}' | base64 -d
```

When the command answers `secrets "sentinel-audit-webhook" not found`, this K8s Sentinel was installed with `kubectl apply -f deploy/sentinel.yaml` alone and has no token. Create the Secret, then read the token:

```bash
kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
  --from-literal=token="$(openssl rand -hex 24)"
```

K8s Sentinel reads a newly created Secret within a minute or two. No restart is needed.

## Step 2: Create the audit policy file

On every control plane node, create `/etc/kubernetes/audit-policy.yaml` with the same content:

```yaml title="/etc/kubernetes/audit-policy.yaml"
apiVersion: audit.k8s.io/v1
kind: Policy
rules:
  - level: Metadata
    verbs:
      - create
      - update
      - patch
      - delete
    omitStages:
      - RequestReceived
```

## Step 3: Create the audit webhook configuration file

Look up the ClusterIP of the K8s Sentinel Service:

```bash
kubectl -n sentinel-system get service sentinel -o jsonpath='{.spec.clusterIP}'
```

On every control plane node, create `/etc/kubernetes/audit-webhook.yaml`. Replace `<sentinel-clusterip>` with the ClusterIP, and `<token>` with the value read in step 1, at the **end** of the `server` URL:

```yaml title="/etc/kubernetes/audit-webhook.yaml"
apiVersion: v1
kind: Config
clusters:
  - name: sentinel
    cluster:
      server: http://<sentinel-clusterip>/api/admission-events/webhook/<token>
users:
  - name: sentinel
contexts:
  - name: default
    context:
      cluster: sentinel
      user: sentinel
current-context: default
```

The file holds the token, so let only root read it:

```bash
sudo chmod 600 /etc/kubernetes/audit-webhook.yaml
```

:::caution[The token goes in the URL, not in `user.token` of the kubeconfig]
kube-apiserver does not send `user.token` to an `http://` server, and neither side shows an error: every request is sent without the token and all of them are refused. A token at the end of the URL arrives as it is written.
:::

kube-apiserver runs on the host network and resolves names with the node's DNS, so `server` takes an IP address only, not `sentinel.sentinel-system.svc`.

## Step 4: Edit the kube-apiserver manifest

The API server of kubeadm is a static pod. It does not see the files of step 2 and step 3 unless the manifest mounts them. With the flags added and no mounts, the API server does not start again. The flags and the mounts therefore go in with one edit, and both files must exist before the manifest is saved.

On every control plane node, edit `/etc/kubernetes/manifests/kube-apiserver.yaml`:

```bash
sudo vi /etc/kubernetes/manifests/kube-apiserver.yaml
```

1. Add three flags under `command:`:

   ```yaml
       - --audit-policy-file=/etc/kubernetes/audit-policy.yaml
       - --audit-webhook-config-file=/etc/kubernetes/audit-webhook.yaml
       - --audit-webhook-batch-max-wait=5s
   ```

2. Add two entries to the existing `volumeMounts:` list:

   ```yaml
       - mountPath: /etc/kubernetes/audit-policy.yaml
         name: audit-policy
         readOnly: true
       - mountPath: /etc/kubernetes/audit-webhook.yaml
         name: audit-webhook
         readOnly: true
   ```

3. Add two entries to the existing `volumes:` list:

   ```yaml
     - name: audit-policy
       hostPath:
         path: /etc/kubernetes/audit-policy.yaml
         type: File
     - name: audit-webhook
       hostPath:
         path: /etc/kubernetes/audit-webhook.yaml
         type: File
   ```

After the manifest is saved, the kubelet restarts the API server and `kubectl` answers again within a minute. Confirm that the kube-apiserver container was created again:

```bash
sudo crictl ps --name kube-apiserver
```

A `CREATED` column of a few seconds ago means the API server started with the new flags.

On a cluster with several control plane nodes, each node needs both files and the manifest edit. Complete them one node at a time: edit the next node after the API server of the one before has started again.

## Step 5: Confirm the audit log of every API server arrives

1. List the control plane nodes of the cluster:

   ```bash
   kubectl get nodes -l node-role.kubernetes.io/control-plane
   ```

2. Open the **API Server** block under "**Cluster → Event Sources**". Each control plane node has a card titled with its name, and every card must show **Receiving**, with a **Last batch** within the last few seconds. For 2 minutes after an API server has started again, its card is a grey **Nothing Received**.

   ![The API Server block of the Event Sources page, one card for each of three control plane nodes, all showing Receiving and the time of the last batch](/img/features/namespace/api-server-receiving.png)

   | What the block shows | Meaning |
   |---|---|
   | As many cards as control plane nodes, all **Receiving** | The audit log of every API server arrives |
   | A card with a red **Stopped** or **Nothing Received** | That node is not sending, follow [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md#one-api-server-shows-stopped-or-a-red-nothing-received) |
   | The single card titled **API server**, with **Receiving** | K8s Sentinel cannot tell the API servers apart. On a cluster with one control plane node the setup is complete. With several, see [A cluster with several control plane nodes has the single card](./audit-webhook-troubleshooting.md#a-cluster-with-several-control-plane-nodes-has-the-single-card) |

3. Create a resource that violates a bound Admission Policy. Within a few seconds the event appears under "**Events → Admission Events**" with `API Server` in the **Source** column.

When a card shows another state, follow [Troubleshooting an Audit Log That Does Not Arrive](./audit-webhook-troubleshooting.md). For which clusters list the API servers one by one, see [A card for each API server](./audit-webhook-reference.md#a-card-for-each-api-server).

## Pin the ClusterIP of the Service

The ClusterIP does not change as long as the Service exists: restarting or upgrading K8s Sentinel does not change it. Deleting the Service does, and an uninstall followed by an install deletes the Service, after which the configuration file on every control plane node has to be changed. To keep the address across a reinstall, pick an unused address in the cluster's Service range and set it on the Service.

1. Look up the Service range of the cluster:

   ```bash
   kubectl cluster-info dump | grep -m1 service-cluster-ip-range
   ```

2. Create `sentinel-service.yaml` with the chosen address in `clusterIP`:

   ```yaml title="sentinel-service.yaml"
   apiVersion: v1
   kind: Service
   metadata:
     name: sentinel
     namespace: sentinel-system
   spec:
     clusterIP: 10.96.100.100
     selector:
       app: sentinel
     ports:
       - port: 80
         targetPort: 8080
     type: ClusterIP
   ```

3. The `clusterIP` of an existing Service cannot be changed. Delete the Service, then apply the file:

   ```bash
   kubectl -n sentinel-system delete service sentinel
   kubectl apply -f sentinel-service.yaml
   ```

4. On every control plane node, change the address in `/etc/kubernetes/audit-webhook.yaml` to the new ClusterIP and [restart the API server](#restart-the-api-server).

Keep this Service in its own file and apply it after `deploy/sentinel.yaml`. When `deploy/sentinel.yaml` is applied again later, the `clusterIP` you set stays.

## Restart the API server

The API server reads the two files only when it starts. It restarts by itself after the flags in the manifest change, and does not after a change to `/etc/kubernetes/audit-webhook.yaml` alone. Move the manifest out and back:

```bash
sudo mv /etc/kubernetes/manifests/kube-apiserver.yaml /tmp/ && sleep 5 && \
  sudo mv /tmp/kube-apiserver.yaml /etc/kubernetes/manifests/
```

On a cluster with several control plane nodes, restart them one at a time.

## Change the token

Between the first step and the last, the audit log is refused.

1. Delete the Secret and create it again:

   ```bash
   kubectl -n sentinel-system delete secret sentinel-audit-webhook
   kubectl -n sentinel-system create secret generic sentinel-audit-webhook \
     --from-literal=token="$(openssl rand -hex 24)"
   ```

2. Read the new token as in [step 1](#step-1-get-the-token).
3. On every control plane node, replace the token at the end of the URL in `/etc/kubernetes/audit-webhook.yaml` with the new value.
4. [Restart the API server](#restart-the-api-server).
5. Under "**Cluster → Event Sources**", confirm that every card in the **API Server** block is back to **Receiving**.

## After an uninstall

An uninstall removes the Secret with the namespace. An install after it generates a new token, and the Service gets a new address unless you [pinned the ClusterIP of the Service](#pin-the-clusterip-of-the-service). After the reinstall, write the new token and address into `/etc/kubernetes/audit-webhook.yaml` on every control plane node and [restart the API server](#restart-the-api-server).

## OpenShift

The flags of kube-apiserver on OpenShift belong to the platform, so it cannot be given an audit webhook and the steps on this page do not apply. On OpenShift the installer applies `deploy/audit-forwarder.yaml`: audit forwarders read the audit log on the control-plane nodes. No step on this page has to be performed by hand, and no token is used.

Confirm that the audit forwarder works:

```bash
kubectl -n sentinel-system logs ds/sentinel-audit-forwarder
# audit-forwarder: forwarding /var/log/kube-apiserver/audit.log, ... to https://sentinel-flows.sentinel-system.svc:9443/audit-events
```

For what the audit forwarder installs and how it behaves, see [Audit Webhook Reference](./audit-webhook-reference.md#the-audit-forwarder-on-openshift).
