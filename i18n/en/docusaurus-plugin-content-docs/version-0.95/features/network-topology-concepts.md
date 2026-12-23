---
id: network-topology-concepts
title: About Network Topology
---

# About Network Topology

This page explains why the Network Topology screen is the way it is: where the connections come from, why a pod is shown under its workload's name, why every way in is the same path, and why the ways in and the connections are two kinds of information from two sources.

The steps are in [Viewing the Network Topology](./network-topology.md); the legend, the fields and the rules are in the [Network Topology Reference](./network-topology-reference.md).

## The Connections Come from Observed Traffic

Network Topology draws the connections that happened, not the ones the configuration allows.

Cilium, as the cluster's CNI, observes all pod traffic in the data plane, including L7 protocol information. Each node's flows are gathered behind one gRPC endpoint by Hubble Relay, and K8s Sentinel reads the traffic of the whole cluster from Relay's `GetFlows` stream and aggregates it by pod, node and outside endpoint into the graph. On a cluster without Cilium, the flows come from K8s Sentinel's own flow agents.

A line therefore means that the two ends did connect in this period. A pod with no traffic is not on the graph, and a connection that stops leaves the live graph after 15 minutes. A connection a Network Policy denied comes from traffic too: it is a packet that was dropped, not something worked out from the policy.

## The Live Graph and the Past

The live graph keeps 15 minutes and shows the cluster as it is now. A denied connection nobody was watching for is gone with that window.

So that such a connection can be found afterwards, K8s Sentinel also keeps every connection by the hour. The past answers another question: what happened in this period. That is why it draws pods that no longer exist, and why a pair that was denied at any time in the period is drawn as denied.

## One Node per Pod, Named After the Workload

A pod's name carries the hashes of its ReplicaSet and of the pod, as in `nginx-7f8fbb96d-sskjp`. On a node it is cut off, and it does not say at a glance which workload the pod is part of. What is changed to deal with a pod's connections or ways in is the workload, not the pod.

The node therefore carries the workload's name, and the pod's full name is in Pod Detail. There is still one node per pod: traffic, denied connections, quarantine and the vulnerability mark all belong to a pod, and the replicas of one workload can differ in their connections and state. Three replicas are three nodes with the same name.

The search box follows the same reasoning. A pod's name holds its workload's name only by convention, and a Service's name has nothing to do with a pod's. The search box matches all three, the pod, the workload and the Service, so that a pod is found by any of them.

## Every Way In Is the Same Path

There are many ways into a pod from outside the cluster: NodePort, LoadBalancer, Ingress, Gateway API, Istio, an OpenShift Route, hostPort and more. K8s Sentinel shows every one of them as the same path:

**way in → route objects → Service → workload**

There are two rules:

- A layer that does not exist is left out. A NodePort has no route object, and hostPort and hostNetwork have no Service
- The path always ends at the workload

Each layer of the path is an object in the cluster, which is the object to change in order to close that way in. The Service and the workload are listed apart because their names often differ: a Service named `web-frontend` can select the pods of a Deployment named `nginx`. With the Service alone, nothing on the screen names the workload.

Where one Service selects the pods of two workloads, each pod's card ends at that pod's own workload, because the path describes how this pod is reached.

## Ways In Come from Configuration, Connections from Traffic

The Exposure cards and the lines on the graph are two kinds of information from two sources:

| | Source | The question it answers |
|---|---|---|
| **Exposure cards** | The cluster's configuration: Services, Ingresses, Routes and the like | Where this pod can be reached from |
| **Lines on the graph** | Observed traffic | Whom this pod did connect with |

They mean something when read against each other. A pod with a way in and no traffic from outside is a path that is open and not in use at the moment. A pod with no way in that receives traffic from outside is flagged, because the configuration does not account for the connection.

The same distinction explains how an ingress controller is shown. A pod behind an Ingress names the Ingress object in its card, while its traffic arrives from the controller's pod, and the client's address is only on the hop to the controller. The controller's pod shows how it is itself published. K8s Sentinel does not match an Ingress object to the controller pods that serve it; the link between the two is the connection drawn on the graph.

## Related Pages

- [Network Topology Reference](./network-topology-reference.md): the kinds of way in that are detected, and those that are not
- [Network Policy](./network-policy.md): writing rules from the connections observed on the graph
- [Quarantine](./quarantine.md): quarantining a pod on the graph
