---
id: alerts
title: Alerts
sidebar_position: 14
---

# Alerts

## About This Feature

The Alerts page lets you configure **webhook alert rules** that trigger when Security Events or Admission Events match specified conditions. K8s Sentinel sends an HTTP POST to the configured webhook URL. The message is in **Slack format**, so it works directly with a Slack Incoming Webhook or any service that accepts the Slack format.

---

## Viewing Alert Rules

Navigate to **"Settings → Alerts"** to see all configured alert rules.

![Alerts page](/img/v0.94/features/alerts/overview.png)

A rule whose messages did not reach their destination since K8s Sentinel started is marked **N not delivered** (N is the count), with the last error and its time on hover. The causes are a webhook that answered an error, a webhook that could not be reached, or more alerts than could be sent. The webhook URL is never part of the error shown.

| Color | Meaning |
|---|---|
| Red | The last message sent failed too |
| Amber | A message has got through since the failure |

Alerts and Syslog need the Notifications permission, which the built-in Viewer does not have, see [Roles and Permissions](./roles.md). An account with View only, and the log, see only the **host** of a webhook URL; the full URL (including any token in it) is shown to accounts with Manage.

---

## Creating a New Alert Rule

Click **"+ New Rule"** in the top-right corner to open the rule creation page.

![New alert rule form](/img/v0.94/features/alerts/new-rule.png)

**Form fields:**

| Field | Required | Description |
|---|---|---|
| **Name** | ✅ | Display name for this alert rule |
| **Cooldown (minutes)** | ✅ | Minimum interval between triggers for this rule - prevents alert storms; default is 5 minutes |
| **Webhook URL** | ✅ | The webhook endpoint to POST to (e.g., a Slack Incoming Webhook URL). It must start with `http://` or `https://` and name a host |
| **Event Type** | ✅ | Check at least one event source to monitor: `Security Events`, `Admission Events`, or both |
| **Severity** | ✅ | Check at least one severity level to trigger on: `warning`, `critical`, or both |
| **Namespaces** | - | Comma-separated Namespace names to watch; leave empty to watch all Namespaces |
| **Policies** | - | Comma-separated Policy names to watch; leave empty to watch all Policies |

Click **"Save"** to activate the rule. It stays disabled while a required field is empty. The server checks the rule as well, and the page shows the reason when it is refused, for example `webhook URL must start with http:// or https:// and name a host`.

A rule saved earlier that does not meet these conditions has to be edited before it can be switched on or off.

---

## How Alerting Works

When a new security event arrives and matches a rule's conditions, the backend:

1. Checks whether the event's Namespace, Policy name, and severity match the rule
2. Verifies the rule is not within its cooldown period
3. Constructs an alert payload and sends it via HTTP POST to the webhook URL

**Throttling and retries:** all event-driven alerts (Security and Admission) go through a bounded queue to a **single sender**, which:

- Paces each webhook to about **one message per second**, so a burst of events does not become a burst of concurrent POSTs that trips the receiver's rate limit
- On **HTTP 429**, honours `Retry-After` with bounded backoff and retries a few times; **5xx** responses (usually transient) are also retried; plain 4xx (e.g. a deleted webhook) is not
- Drops with a log entry when the queue is full instead of growing memory without bound
- The manual "**Test**" button bypasses the queue and posts synchronously, so the UI gets an immediate success/failure result

:::note[Slack rate limits are per app]
Two rules pointing at different webhook URLs of the same Slack app share one quota. If the app is already inside a rate-limit window from earlier bursts, let it subside first.
:::

---

## Supported Platforms

The alert payload K8s Sentinel sends is in **Slack format**. Platform support is as follows:

| Platform | Supported | Notes |
|---|---|---|
| **Slack** | ✅ | Use a Slack Incoming Webhook URL |
| **Discord** | ✅ | Append `/slack` to the Discord Webhook URL and Discord accepts the Slack-format payload |
| **Microsoft Teams** | ❌ | Not supported: Teams requires its own card format and cannot interpret a Slack-format payload |
