---
id: persistent-storage
title: Persistent Storage (PV / PVC)
sidebar_position: 5
---

# Persistent Storage (PV / PVC)

K8s Sentinel's data directory, `/data/sentinel`, must be on a PersistentVolume. The official manifest mounts it as an `emptyDir`:

```yaml
      volumes:
        - name: data
          emptyDir: {}
```

An `emptyDir` lives and dies with the Pod. A restart, a reschedule or an upgrade wipes all of the following:

- User accounts and passwords (back to the default `admin` / `admin`), the Active Directory accounts given access included
- The connection settings and group access of [Active Directory](../features/active-directory.md) (`directory.json`)
- Alert rules and Syslog forwarding configs
- Custom Templates
- Security Events / Admission Events history
- The Network Topology's connection history (`topology-history/`, one compressed file an hour)
- The list of [internal networks](../features/internal-networks.md) (`internal-networks.json`)
- The registry settings (including credentials) and scan results of [Registry Scanning](../features/registry-scanning.md) (`registries.json` and `registry-scans/`)
- The [roles](../features/roles.md) you make (`roles.json`)
- System settings such as Session Timeout
- The session-signing key (`.jwt-secret`): once it is regenerated, every user is logged out

Complete this page right after installing, before any initial configuration (passwords, users, alert rules). Data already in the `emptyDir` is not moved to the PVC: K8s Sentinel starts fresh once the PVC is mounted.

## Prerequisites

- The cluster has a StorageClass (for example Longhorn, Rook-Ceph or a cloud provider's CSI driver) that provisions `ReadWriteOnce` volumes
- The storage backend supports Kubernetes `fsGroup` ownership management. K8s Sentinel runs as a non-root user (`runAsUser: 10001`) and the Deployment sets `fsGroup: 10001`, so the volume's group is set to 10001 at mount time

:::caution[A StorageClass backed by NFS]
NFS does not support `fsGroup` ownership management. The export directory must be owned by UID 10001, or K8s Sentinel fails to start because it cannot write its database:

```bash
sudo chown -R 10001:10001 <export-directory>
```
:::

---

## Step 1: Create the PVC

```yaml title="sentinel-data-pvc.yaml"
apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: sentinel-data
  namespace: sentinel-system
spec:
  accessModes:
    - ReadWriteOnce
  storageClassName: <storage-class-name>
  resources:
    requests:
      storage: 2Gi
```

`<storage-class-name>` is the name of a StorageClass in the cluster (`kubectl get storageclass` lists them).

```bash
kubectl apply -f sentinel-data-pvc.yaml
```

The event database is bounded by a row cap and a TTL (see [Event Retention](../features/event-retention.md)) and the topology history is kept for 7 days, so `2Gi` holds it.

---

## Step 2: Mount the PVC in the K8s Sentinel Deployment

Switch the Deployment's `data` volume from `emptyDir` to the PVC:

```bash
kubectl -n sentinel-system patch deployment sentinel --patch '
spec:
  template:
    spec:
      volumes:
        - name: data
          emptyDir: null
          persistentVolumeClaim:
            claimName: sentinel-data
'
```

The Deployment rolls out a new Pod with the volume mounted. The `tmp` volume holds temporary files only and stays an `emptyDir`.

:::caution[When upgrading]
Re-applying an unmodified `deploy/sentinel.yaml` puts the `data` volume back to `emptyDir`. Before an upgrade, change `emptyDir: {}` in `deploy/sentinel.yaml` to the following and then apply it, see [Installation Overview](./index.md#upgrading-to-v095):

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```
:::

---

## Step 3: Verify

Confirm the Pod is running and the PVC is `Bound`:

```bash
kubectl get pods,pvc -n sentinel-system
```

Confirm the database files are on the persistent volume:

```bash
kubectl -n sentinel-system exec deploy/sentinel -- ls -la /data/sentinel
```

Log in to K8s Sentinel, change the `admin` password, then restart the Pod:

```bash
kubectl -n sentinel-system rollout restart deployment sentinel
```

Logging in with the new password after the restart confirms that persistent storage works.

---

## The JWT_SECRET Environment Variable

The session-signing key lives in `/data/sentinel/.jwt-secret`. On a PersistentVolume it is kept with the rest of the data directory, and nothing else needs setting.

To manage the key as a Kubernetes Secret, set the `JWT_SECRET` environment variable (at least 32 characters), which takes the place of the `.jwt-secret` file:

```bash
kubectl -n sentinel-system create secret generic sentinel-jwt \
  --from-literal=jwt-secret="$(openssl rand -hex 32)"
```

```yaml
        env:
        - name: JWT_SECRET
          valueFrom:
            secretKeyRef:
              name: sentinel-jwt
              key: jwt-secret
```

K8s Sentinel refuses to start when the value is shorter than 32 characters.
