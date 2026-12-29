---
id: network-policy-from-traffic
title: Making a Network Policy from Traffic
---

# Making a Network Policy from Traffic

This page shows how to make a Network Policy with "**+ From Traffic**", from the connections a workload was seen to make. K8s Sentinel reads the connections of one Deployment, StatefulSet or DaemonSet from the connection history of [Network Topology](./network-topology.md), proposes rules, and previews what those rules would do to every connection before anything is applied.

The feature adds one policy named `<workload>-from-traffic` and neither changes nor deletes any existing policy. Nothing changes in the cluster until "**Apply**" is clicked in the last step.

For every mark, how the answers of the preview are decided and the limits, see [Network Policy from Traffic Reference](./network-policy-from-traffic-reference.md).

## Before You Begin

- The cluster runs **Cilium with Hubble**. On a cluster whose flows come from the flow agents ([Clusters Without Cilium](../installation/without-cilium.md)) the feature is not offered, and the button is shown disabled as "**+ From Traffic (Cilium not installed)**"
- The account has Manage on Network. An account limited to some namespaces can propose rules for workloads in those namespaces only
- Every connection the workload needs was made within the chosen period. A connection that was not made in the period is not among the proposed rules and is blocked once the policy is applied. For a job that runs once a week, choose `Last 7 days`

## Step 1: Choose the Workload and the Period

1. Open "**Policies → Network Policy**" and click "**+ From Traffic**".
2. Choose the namespace of the workload under **Namespace** and the workload under **Workload**.
3. Choose `Last 24 hours`, `Last 3 days` or `Last 7 days` under **Period**.

![The Workload step of From Traffic with the Deployment api of shop and Last 3 days chosen, Traffic Seen showing 72 / 72 hours recorded](/img/features/network-policy/from-traffic-workload.png)

The page shows what was recorded in the period:

| Block | Content |
|---|---|
| **Traffic Seen** | **Hours recorded** (the hours of the period that have a record), **Connections**, **Peers** and **Pods seen**, and whether each hour is `Traffic`, `No traffic` or `Not recorded` |
| **Also Selected** | Other workloads that the selector of this workload selects as well. The policy governs their Pods too, and their traffic is read with it |
| **Policies on This Workload** | The policies already applied to this workload, Cilium and Native |

When **Hours recorded** is less than the hours of the period, the connections made in the hours without a record are not among the proposed rules.

4. Click "**Propose Rules**".

## Step 2: Check the Rules

**Proposed Rules** lists the rules by direction, one row for each peer and port, with the count, the days it was seen, and when it was first and last seen. Ticked rows are written into the policy.

![The Proposed Rules step, one of four Ingress rows ticked and all three Egress rows ticked, the rows that are not ticked carrying the marks First seen and Owner unknown](/img/features/network-policy/from-traffic-rules.png)

1. Choose the kind of policy at the top right: **Cilium** or **Native**. Native cannot be chosen while a ticked row carries the mark **Cilium only**.
2. Check the rows that are not ticked. K8s Sentinel leaves the following cases unticked, and the mark says why:

   | Mark | Why it is not ticked |
   |---|---|
   | **Denied** (red) | A policy denied it the last time it was seen |
   | **First seen `<time>`** | The history is longer than two days, and this connection was first seen in the last 24 hours |
   | **Any peer**, **Any port** | The rule is wider than the connections that were seen |
   | **Owner unknown**, **Gone**, **Unknown identity** | A peer that cannot be written as a rule |

3. Tick the rows the workload needs and untick the rows it does not.

   :::caution[A row that is not ticked is blocked once the policy is applied]
   - **First seen**: a peer first seen in the last 24 hours is not ticked. When it is traffic the workload needs, tick the row before clicking "**Preview**"; otherwise the policy blocks it once it is applied.
   - **Owner unknown**: a Pod made directly, not by a Deployment or another workload, cannot be ticked, and the preview says **Not Known** for it. Once the policy is applied, its traffic is blocked. When the workload needs the traffic of this Pod, add a rule for it in the form in [step 4](#step-4-apply-the-policy), before clicking "**Apply**".
   :::

4. Click "**Preview**".

Connections that are rarely seen (marked **`n` of `m` hours**) are ticked by default.

## Step 3: Read the Preview

**Preview** judges every connection seen in the period with all the ticked rules and gives one of four answers:

![The Preview step, the number of connections for each answer at the top and the connections listed under Would Be Blocked, Not Known and Stays Allowed below](/img/features/network-policy/from-traffic-preview.png)

| Answer | Meaning | What to do |
|---|---|---|
| **Stays Allowed** | A ticked rule allows the connection, and K8s Sentinel can confirm that the present policies and labels let it through at both ends | Nothing |
| **Would Be Blocked** | The new policy governs the direction of the connection and no ticked rule covers it. It is blocked once the policy is applied | When the workload needs the connection, click "**Back**" and tick its row |
| **Blocked Today, Stays Blocked** | A policy denies it already | Nothing |
| **Not Known** | Everything else, with the reason on the row, for example an existing policy that may deny it or a peer with no running Pod | Decide by the reason on the row, see [Reasons for Not Known](./network-policy-from-traffic-reference.md#reasons-for-not-known) |

A direction with a rule becomes default deny for that direction: every connection that is not in the rules is blocked, even when no policy governed the direction before.

**Would Be Blocked** counts the new policy only. A connection that an existing policy still allows may be listed here and still get through after the policy is applied.

**Hours not recorded** at the top is the number of hours in the period with no record or a partial one. The preview speaks for the recorded hours only.

After checking the answers, click "**Open in Form**".

## Step 4: Apply the Policy

"**Open in Form**" opens [the Network Policy form](./network-policy.md#creating-a-policy-form) with everything filled in. The name is `<workload>-from-traffic`.

1. When the Rules step had a Pod marked **Owner unknown** that the workload needs, add a rule for it under [Ingress / Egress rules](./network-policy.md#ingress--egress-rules) in the form, selecting the Pod by its labels. The proposed rules do not include this Pod, and without this rule its traffic is blocked.
2. Check the **Generated YAML** on the right.
3. Click "**Apply**".

The numbers of the preview stay above the form. After any rule is changed, this row shows **Edited since preview**: the numbers no longer speak for the present content.

Once applied, the policy is in the Network Policy list, and it is edited and deleted like any other policy. The policy carries the annotation `sentinel.io/from-traffic`, whose value is the period the rules were proposed from.

## After Applying

Connections this policy denies after it is applied become [Security Events](./notifications.md) and are red on [Network Topology](./network-topology.md). When a connection the workload needs appears there, edit this policy in the Network Policy list and add a rule.
