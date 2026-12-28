---
id: index
title: Installation Overview
sidebar_position: 1
---

# Installation Overview

K8s Sentinel has three installation methods. They install the same things: K8s Sentinel, Tetragon and Trivy Operator, plus the flow agents on a cluster without Cilium. Which one applies depends on the cluster and the machine you install from:

| Method | When it applies | Requirements |
|---|---|---|
| [Kubernetes Job Installation](./job-install.md) | The cluster has internet access; installs what is on the `main` branch (image tag `latest`) | `kubectl` |
| [Local Script Installation](./script-install.md) | The cluster has internet access; installs a pinned version or a modified manifest | `bash`, `git`, `kubectl` |
| [Offline Installation](./offline-install.md) | The cluster has no internet access | A private registry, `kubectl` |

## Before You Install

- Kubernetes cluster is running (version 1.32+)
- `kubectl` is installed and configured with cluster-admin permissions
- A cluster that uses Cilium is set up as [Installing and Configuring Cilium](./cilium-install.md) describes

The full list is on the [Prerequisites](../prerequisites.md) page.

## After You Install

Complete the following in order:

1. [Persistent Storage (PV / PVC)](./persistent-storage.md): the default `emptyDir` wipes all accounts, rules, event data and the Audit Log whenever the Pod restarts
2. [Wiring Up the API Server Audit Log](./audit-webhook.md): Admission Events needs the API server's audit log to record requests rejected straight from `kubectl apply`. On OpenShift the installers take care of it

## Upgrading to v0.98

To upgrade from v0.97, complete the steps below in order. The manifests are unchanged and no new permission is needed. `directory.json` and `users.json` are read as they are. LDAP sign-in is off after the upgrade, until you set it up.

### Updating the Image

```bash
kubectl -n sentinel-system set image deployment/sentinel sentinel=ghcr.io/cooloo9871/sentinel:v0.98.0
```

A cluster installed offline is upgraded as described in [Offline Installation](./offline-install.md#upgrading). Apart from K8s Sentinel's own tag, the image list is the same as for v0.97.1.

After the upgrade, the bottom of the sidebar shows `v0.98.0`.

### Telling Active Directory Accounts to Sign In Again

At the upgrade, the open sessions of Active Directory accounts end once, and those people have to sign in again. Sessions of local accounts stay.

### Checking the Active Directory Group Access

On an installation that uses Active Directory sign-in, look at every row of the **Group access** card under "**Settings → Active Directory**":

- A row written as a DN is now compared with groups' DNs only, and matches that one group
- A row written as a name still matches every group of that name (its CN or its `sAMAccountName`) in any OU under the base DN. Change such a row to the group's DN, see [Giving a Group Access](../features/active-directory-access.md#giving-a-group-access)
- A row no group could match (a DN that is not under the base DN, or a mistyped DN) is refused at the next save of the settings. Sign-in with the saved settings is not affected. What to do is in [A Group Is Refused on Save](../features/active-directory-troubleshooting.md#a-group-is-refused-on-save)

### What Changed in This Release

- **Sign-in with accounts of an LDAP directory**, set up under "Settings → LDAP": OpenLDAP, 389 Directory Server and FreeIPA, over LDAPS or StartTLS, beside Active Directory or without it. A role is given to one account or to an LDAP group, see [Connecting to an LDAP Directory](../features/ldap.md)
- **With Active Directory and LDAP both switched on, an account is from one of them** and stays so. A name that is an account in both is refused until an administrator adds one of them by name on the Users page, see [Both Directories Switched On](../features/ldap-concepts.md#both-directories-switched-on)
- **The bind password is typed again when the server changes**: when the host, port or kind of encryption in the Server URL, the CA certificate or the certificate name differs from what is saved, "Test" and "Save" both ask for it, for Active Directory and for LDAP. With none of those changed, an empty field keeps the saved password as before
- **Saving a directory's settings makes every account of that directory sign in again**, and no session from before the save is good after it. Nor is one from before its account was deleted, also when an account of that name is made again
- **Active Directory logon names are compared as the directory returns them**: a logon name that differs from another only by a letter that looks the same (`K` and the Kelvin sign, `s` and the long s) is no longer taken for the other account's. A name that used to sign in as another account through such a spelling is refused now
- **A domain controller that does not answer is given up**: a connection has 10 seconds to be made, and everything asked for one sign-in or one Test has 20
- **A sign-in that failed because a directory could not be reached does not count** among the 5 attempts a minute
- **The Users page and the Audit Log show an LDAP badge**, and the Audit Log shows which directory an account signed in from. Every change to the LDAP settings is an entry with each changed field before and after, and no secret
- **The Roles forms**: in New Role, Edit and View, the three choices of every row are in one column at the right. LDAP is one of the pages of System
- **The quarantine time in the Audit Log** is shown like every other time, `2026/12/28 14:07:08`, in Taipei time
- The data volume holds one more file: `ldap.json`, with the LDAP settings
- A role given to an account by name is kept when a directory's settings are saved. After the settings are pointed at another directory, look those accounts over: the same name can be another person there

The known limits of this release are in [About LDAP Sign-In](../features/ldap-concepts.md#limits).

### Upgrading from v0.96

When upgrading from v0.96, also complete "Checking the Roles That Manage Syslog Configs" under "Upgrading to v0.97" in the v0.97 documentation. What changed in v0.97 is listed there too; switch to it with the version menu at the top of the page.

### Upgrading from v0.95 or Earlier

To upgrade from v0.95, complete [Checking the Data Volume](#checking-the-data-volume) before [Updating the Image](#updating-the-image), and the items of the previous section and [Switching Off the Version Check of Trivy Operator's Scans](#switching-off-the-version-check-of-trivy-operators-scans) after it. What changed in v0.96 is listed under "Upgrading to v0.96" in the v0.96 documentation; switch to it with the version menu at the top of the page.

An installation upgraded from v0.95.0 or v0.95.1 that had already cleared Bind account while Active Directory sign-in was switched off still holds the old bind password. After the upgrade, click "**Save**" once more under "Settings → Active Directory" to delete it, see [Deleting the Saved Bind Password](../features/active-directory.md#deleting-the-saved-bind-password).

Upgrading from v0.94.23 takes the same steps as upgrading from v0.95. Upgrading from v0.94.22 or earlier also requires re-applying `deploy/sentinel.yaml`, restarting K8s Sentinel, and completing the items listed under "Upgrading to v0.94" in the v0.94 docs. Switch to the v0.94 docs with the version menu at the top of the page.

```bash
kubectl apply -f deploy/sentinel.yaml
kubectl -n sentinel-system rollout restart deployment/sentinel
```

:::caution[Re-applying deploy/sentinel.yaml puts the data volume back]
Applied unmodified, `deploy/sentinel.yaml` puts the `data` volume back to `emptyDir`, which is an empty K8s Sentinel with only the `admin` / `admin` account. That holds even when the PVC was mounted with `kubectl patch`. Before applying, change `emptyDir: {}` of the `data` volume in the file to your PVC:

```yaml
      volumes:
        - name: data
          persistentVolumeClaim:
            claimName: sentinel-data
```

Other settings you added **by editing that file** (a pinned image tag, a `NodePort`) have to be carried into the new file as well. Environment variables added with `kubectl patch` (`AUDIT_WEBHOOK_TOKEN`, for example) and a `clusterIP` you chose are kept.
:::

#### Checking the Data Volume

The Audit Log is kept on the data volume and has no entry limit. It is only kept if that volume is a PersistentVolume.

- An install on the default `emptyDir`: the Audit Log is lost whenever the pod is replaced, this upgrade included. Mount a PersistentVolume before upgrading, as [Persistent Storage](./persistent-storage.md) shows
- An install that already has a PersistentVolume: nothing has to be moved, and the entries in `audit.json` are copied into the new files on the first start. Check the volume's free space before upgrading: changes are refused (HTTP `507`) below 64 MiB free

When the PVC is smaller than `10Gi`, expand it to `10Gi`. The StorageClass has to allow expansion (`allowVolumeExpansion: true`):

```bash
kubectl -n sentinel-system patch pvc sentinel-data \
  -p '{"spec":{"resources":{"requests":{"storage":"10Gi"}}}}'
```

#### Switching Off the Version Check of Trivy Operator's Scans

Once the new K8s Sentinel image runs, registry scans no longer contact `check.trivy.dev`. Trivy Operator's scans still contact `check.trivy.dev` and send usage data at every scan until the commands below are run, see [What Trivy Contacts Reference](./trivy-network.md).

1. Confirm that Trivy Operator has no Trivy config file yet. When the command below prints nothing, go on to the next step:

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   When it prints something, step 2 must not be run: it would replace the existing config file. Add `skip-version-check: true` and `disable-telemetry: true` under `scan:` in the existing file instead.

2. Write the setting:

   ```bash
   kubectl -n sentinel-system patch configmap trivy-operator-trivy-config --type merge \
     -p '{"data":{"trivy.configFile":"scan:\n  skip-version-check: true\n  disable-telemetry: true\n"}}'
   ```

3. Confirm that it is in effect:

   ```bash
   kubectl -n sentinel-system get configmap trivy-operator-trivy-config -o jsonpath='{.data.trivy\.configFile}'
   ```

   It prints the two settings, both `true`. The next scan runs without the call, and nothing needs a restart.

For a Trivy Operator in another namespace, replace `sentinel-system` in the commands with its namespace.
