---
id: alerts-reference
title: Alerts Reference
---

# Alerts Reference

The list, the form, the way alerts are sent and the supported platforms of the "**Settings → Alerts**" page. For the steps, see [Setting Up Alerts](./alerts.md).

Viewing the page takes View on Notifications, which the built-in Viewer does not have, see [Roles and Permissions Reference](./roles.md). "**+ New Rule**" and the **Actions** column take Manage on Notifications. An account limited to namespaces does not see this page.

An account with View only, and the log, see only the **host name** of a webhook URL. The full URL, with the token in it, takes Manage.

## Rule List

Each rule is a row of the table. A disabled rule is shown fainter. With no rules the page shows `No alert rules.`

| Column | Content |
|---|---|
| **Name** | The rule's name |
| **Webhook URL** | The endpoint that receives the alerts |
| **Severity** | The severities the rule covers: `Warning`, `Critical` |
| **Namespaces** | The namespaces the rule covers. `All` when none is named |
| **Policies** | The policies the rule covers. `All` when none is named |
| **Cooldown** | The shortest time between two alerts, for example `5 min`. `None` when it is 0 |
| **Status** | `Enabled` or `Disabled`, and the delivery state, see below |
| **Actions** | **Test**, **Edit**, **Disable** (**Enable** on a disabled rule), **Delete** |

### Delivery State

A rule with messages that were not delivered since K8s Sentinel started is marked **N not delivered** in the **Status** column, N being the count. Hovering shows the last error and its time. The causes are a webhook that answered with an error, a webhook that could not be reached, or more alerts than could be sent. The error shown does not contain the webhook URL.

| Colour | Meaning |
|---|---|
| Red | The latest attempt failed too |
| Amber | A message has been delivered since the failure |

## Rule Form

The form opened by "**+ New Rule**" and by "**Edit**" has an address of its own. When editing, the page is titled `Edit <rule name>`.

| Field | Required | Description |
|---|---|---|
| **Name** | Yes | The rule's name |
| **Webhook URL** | Yes | The endpoint that receives the alerts. It must start with `http://` or `https://` and name a host |
| **Event type** | Yes | `Security Events` (Tetragon security events), `Admission Events` (Admission Policy violations). At least one is ticked; both are ticked by default |
| **Severity** | Yes | `Warning`, `Critical`. At least one is ticked; both are ticked by default |
| **Namespaces (comma-separated)** | No | Namespace names. While empty the field shows `All namespaces` and the rule covers every namespace |
| **Policies (comma-separated)** | No | Policy names. While empty the field shows `All policies` and the rule covers every policy |
| **Cooldown (minutes)** | No | The shortest time between two alerts of the same rule, in minutes. The default is `5` |

In **Namespaces** and **Policies**, commas, spaces, semicolons and line breaks all separate names. On leaving the field it shows the list separated by commas, which is what is saved.

"**Save**" cannot be clicked while a required field is empty. The server checks the rule as well; when it refuses, the page shows the reason, for example `webhook URL must start with http:// or https:// and name a host`.

A rule saved earlier that does not meet these conditions has to be edited and completed before it can be enabled or disabled.

## How Alerts Are Sent

When a new event reaches K8s Sentinel, for each enabled rule:

1. The event's type, severity, namespace and policy name are compared with the rule.
2. The rule's cooldown is checked. Inside the cooldown nothing is sent.
3. A message in Slack format is built and sent to the webhook URL with an HTTP POST.

Each webhook has a queue of its own, at most 4 MiB, sent in the order the events came. A webhook that does not answer holds up only itself, no other webhook and never the event lists:

| Case | Behaviour |
|---|---|
| Rate | About one message a second for each webhook |
| HTTP 429 received | Waits as `Retry-After` says and retries a few times |
| HTTP 5xx received | Retries |
| Another HTTP 4xx received | Does not retry |
| Queue full | The oldest waiting Warnings are given up before any Critical. What was given up is counted in the K8s Sentinel log, and on the Alerts page as a failed delivery |
| A burst of events | Thousands of alerts reach the receiver at the pace above, the last of them later by as many seconds |
| The rule is deleted or disabled while alerts wait | Nothing more of what waited is sent |
| The rule is changed while alerts wait | When its turn comes, each waiting alert is judged again by the rule's severities, namespaces, policies and event types as they are then, and goes to the webhook URL the rule has then. An alert that is sent carries the rule name it was made with |
| "**Test**" | Does not pass through the queue; it is sent synchronously and the page shows success or failure at once |

Slack limits the rate for each app: two rules pointing at different webhook URLs of the same Slack app share one limit.

## Supported Webhook Platforms

The message is in Slack format.

| Platform | Supported | Description |
|---|---|---|
| **Slack** | Yes | Use a Slack Incoming Webhook URL |
| **Discord** | Yes | Add `/slack` to the end of the Discord webhook URL |
| **Microsoft Teams** | No | Teams needs its own card format and cannot read a message in Slack format |
