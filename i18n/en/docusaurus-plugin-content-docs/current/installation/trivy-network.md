---
id: trivy-network
title: What Trivy Contacts Reference
---

# What Trivy Contacts Reference

This page lists what Trivy contacts outside the cluster during a vulnerability scan, and where K8s Sentinel switches off Trivy's version check and usage data.

## What Trivy Contacts

| What | Purpose | Where |
|---|---|---|
| The vulnerability databases | Downloads `trivy-db` and `trivy-java-db` before a scan | `mirror.gcr.io`. In a cluster [installed offline](./offline-install.md), the private registry |
| The image being scanned | Reads the image's content | The registry that image is in |

The Trivy image itself also comes from `mirror.gcr.io`, or from the private registry in a cluster installed offline.

Trivy contacts nothing else. In a cluster installed offline, Trivy asks for nothing outside the cluster.

## The Version Check and Usage Data That Are Switched Off

Left to itself, Trivy asks `https://check.trivy.dev/updates` at every scan whether a newer Trivy exists, and sends usage data with the request: an identifier for the installation, the command, the names of some flags, the operating system and the CPU architecture. K8s Sentinel switches both off in the two places it starts Trivy:

| Trivy is started by | Switched off with | Takes effect |
|---|---|---|
| K8s Sentinel, for a [registry scan](../features/registry-scanning.md) | The environment variables `TRIVY_SKIP_VERSION_CHECK` and `TRIVY_DISABLE_TELEMETRY` on the scan Job | When the K8s Sentinel v0.96.1 image starts running |
| Trivy Operator, for a scan of a running workload | `scan.skip-version-check` and `scan.disable-telemetry` in Trivy's config file. The file is the `trivy.configFile` key of the ConfigMap `trivy-operator-trivy-config`, set by the `trivy.configFile` value in `deploy/trivy-operator-values.yaml` | On a new install with the v0.96.1 installers. An existing install needs the step "Switching Off the Version Check of Trivy Operator's Scans" under "Upgrading to v0.99" in the v0.99 documentation, reached with the version menu at the top of the page |

Database downloads, registry access and scan results are not affected by the two settings.

The content of the config file:

```yaml
scan:
  skip-version-check: true
  disable-telemetry: true
```

Trivy Operator reads its configuration at every scan, so a change applies to the next scan without a restart. Once it applies, a scan pod has `--config /etc/trivy/trivy-config.yaml` in its command.

## What the Installers Do to an Existing Trivy Operator

All three installation methods skip a Trivy Operator that is already in the cluster, with this one exception:

| The existing Trivy Operator | What the installer does |
|---|---|
| In `sentinel-system`, with an empty `trivy.configFile` in its ConfigMap | Writes the config file content above. The Helm release and every other setting stay as they are |
| In `sentinel-system`, with a `trivy.configFile` that already holds something | Changes nothing and prints a line saying so |
| In another namespace | Changes nothing and prints a line saying so |

A later `helm upgrade` of Trivy Operator keeps the setting.

## Known Limits

- K8s Sentinel does not rewrite Trivy Operator's configuration by itself and has no permission to. Until the upgrade step is taken, the Trivy Operator of an existing install still contacts `check.trivy.dev` and sends usage data at every scan
- What upstream exercised: registry scans and Trivy Operator scans on a single-node test cluster, online and with no route to the internet (from a private registry filled by the offline bundle), judged by the names the scan pods asked DNS for. The versions were Trivy 0.76.1 and 0.77.0, Trivy Operator charts 0.38.1 and 0.39.0, and Helm 3.21
- What upstream did not exercise: `deploy/install-job.yaml` run as a Job (its Trivy Operator step was taken out and run as a script); a Trivy older than the two settings; `helm upgrade` with Helm 4
