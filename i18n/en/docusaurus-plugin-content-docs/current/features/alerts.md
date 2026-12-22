---
id: alerts
title: Setting Up Alerts
sidebar_position: 14
---

# Setting Up Alerts

This page shows how to create, test, edit, disable and delete webhook alert rules under "**Settings → Alerts**". When a Security Event or an Admission Event matches a rule, K8s Sentinel sends a message in Slack format to the rule's webhook URL with an HTTP POST. The list columns, form fields, the way alerts are sent and the supported platforms are in the [Alerts Reference](./alerts-reference.md).

The steps below take Manage on Notifications.

![The Alerts page, rules in a table with Test, Edit, Disable and Delete on each row](/img/features/alerts/overview.png)

## Creating an Alert Rule

1. Open "**Settings → Alerts**" and click "**+ New Rule**" at the top right.
2. Fill in **Name**.
3. In **Webhook URL**, enter the webhook endpoint that receives the alerts, starting with `http://` or `https://`, for example `https://alerts.example.com/hooks/critical`. To send to Discord, add `/slack` to the end of the Discord webhook URL.
4. Under **Event type**, tick `Security Events`, `Admission Events`, at least one.
5. Under **Severity**, tick `Warning`, `Critical`, at least one.
6. To cover only some namespaces, enter their names in **Namespaces (comma-separated)**, separated by commas. While empty the field shows `All namespaces`, which means every namespace.
7. To cover only some policies, enter their names in **Policies (comma-separated)**, separated by commas. While empty the field shows `All policies`, which means every policy.
8. In **Cooldown (minutes)**, enter the shortest time between two alerts of the same rule, in minutes.
9. Click "**Save**" at the bottom right of the form.

![The New Alert Rule form](/img/features/alerts/new-rule.png)

When the rule is saved the page shows `Alert rule created.` and returns to the list. When the server refuses the rule, the page shows the reason and the form stays open.

## Testing an Alert Rule

Click "**Test**" on the rule's row in the list. K8s Sentinel sends a test message to the rule's webhook URL at once. When it is delivered the page shows:

```text
Test payload sent successfully.
```

When it fails the page shows the error.

## Editing an Alert Rule

1. Click "**Edit**" on the rule's row in the list.
2. Change the fields.
3. Click "**Save**".

When the rule is saved the page shows `Alert rule updated.`

## Disabling and Enabling an Alert Rule

Click "**Disable**" on the rule's row in the list. The **Status** column reads `Disabled` and the rule sends no more alerts. Click "**Enable**" to turn it back on.

## Deleting an Alert Rule

1. Click "**Delete**" on the rule's row in the list.
2. Click "**Delete**" in the confirmation dialog.
