import type { Module } from "@/types/curriculum";

export const module02Compute: Module = {
  id: "compute-containers",
  number: "02",
  title: "Compute, Containers & Serverless",
  subtitle: "From hypervisors and Firecracker microVMs to Kubernetes scheduling, Karpenter, and cold starts.",
  accentColor: "#0891b2",
  lessons: [
    {
      slug: "vms-containers-firecracker",
      moduleId: "compute-containers",
      number: 6,
      title: "VMs, Containers & MicroVMs",
      durationMin: 7,
      difficulty: "Beginner",
      scenario: "You need to run untrusted customer code in a multi-tenant cloud platform. Why aren't standard Docker containers isolated enough, and how do Firecracker microVMs bridge the gap?",
      youWillLearn: [
        "How VMs virtualize hardware + guest kernels vs. containers sharing the host kernel",
        "What Linux namespaces (visibility) and cgroups (resource caps) actually isolate",
        "How Firecracker microVMs boot a dedicated kernel in ~125 ms with < 5 MiB overhead",
      ],
      deepDive: {
        overview:
          "Traditional VMs give strong hardware-enforced isolation via a hypervisor (KVM/Nitro) and separate guest OS kernels, but boot in tens of seconds. Containers share the host Linux kernel via namespaces and cgroups, booting in milliseconds—but a kernel syscall vulnerability affects all tenants on the host. Firecracker strips legacy devices (PCI, BIOS) from KVM to boot minimal microVMs in ~125 ms.",
        productionCode: {
          title: "Inspecting Container Namespaces & Cgroup Limits on Linux",
          language: "bash",
          code: `# View namespaces for a running container PID
ls -la /proc/$PID/ns/
# Check cgroup v2 memory limit (e.g. 512 MiB)
cat /sys/fs/cgroup/memory.max
cat /sys/fs/cgroup/cpu.max`,
        },
        tradeoffs: [
          {
            option: "Containers (Docker / containerd)",
            pros: "Sub-second start, near-zero memory overhead, dense bin-packing for trusted internal microservices.",
            cons: "Shared host kernel — weaker boundary for untrusted multi-tenant code.",
          },
          {
            option: "MicroVMs (Firecracker / Kata)",
            pros: "Hardware KVM isolation + dedicated guest kernel in ~125 ms; powers AWS Lambda & Fargate.",
            cons: "Small ~5 MiB per-VM memory overhead; cannot share host page cache across VMs.",
          },
        ],
        pitfalls: [
          "Running containers with `--privileged` or mounting `/var/run/docker.sock` completely breaks container isolation.",
          "Assuming cgroup memory limits prevent OOMs inside Java/Node apps that read host `/proc/meminfo` instead of cgroup limits.",
          "Packing too many noisy-neighbor containers onto one VM without CPU/IO cgroup limits.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Shared Kernel Risk",
          title: "Containers Share One Host Kernel",
          description: "Tenant A and Tenant B run in separate containers on the same EC2 host. Both make syscalls to the exact same Linux kernel.",
          body: [
            "Containers use Linux namespaces (PID, NET, MNT) so Tenant A can't see Tenant B's processes, and cgroups so Tenant A can't starve Tenant B's RAM.",
            "However, there is still only ONE Linux kernel. If Tenant A triggers a kernel privilege-escalation exploit via a syscall, Tenant B is compromised.",
          ],
          nodes: [
            { id: "ta", label: "Tenant A Container", sublabel: "Untrusted Code", kind: "worker", x: 24, y: 26, status: "warning", badge: "Shared Kernel" },
            { id: "tb", label: "Tenant B Container", sublabel: "Sensitive Data", kind: "worker", x: 76, y: 26, status: "active" },
            { id: "kern", label: "Host Linux Kernel", sublabel: "Single Attack Surface", kind: "server", x: 50, y: 74, status: "error", badge: "Shared" },
          ],
          edges: [
            { id: "e1", from: "ta", to: "kern", label: "Syscalls", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "tb", to: "kern", label: "Syscalls", active: true, variant: "normal", packets: 2 },
          ],
          metrics: [
            { label: "Boot Time", value: "< 500 ms", tone: "good" },
            { label: "RAM Overhead", value: "~1 MiB", tone: "good" },
            { label: "Kernel Boundary", value: "Shared", tone: "bad" },
            { label: "Multi-Tenant Safe", value: "No", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Firecracker MicroVM",
          title: "Hardware Isolation at Container Speed",
          changes: ["+ KVM Hardware Boundary", "+ 125 ms MicroVM boot", "~ < 5 MiB overhead"],
          description: "Firecracker gives each tenant a minimal KVM virtual machine with its own guest kernel in ~125 ms.",
          body: [
            "Instead of emulating BIOS, USB, and PCI buses like QEMU, Firecracker exposes only 4 minimal virtio devices (net, block, vsock, serial) over KVM.",
            "Each tenant gets a dedicated guest kernel and hardware-enforced VT-x/AMD-V memory isolation—booting in 125 ms with less than 5 MiB overhead.",
          ],
          nodes: [
            { id: "ta", label: "MicroVM A", sublabel: "Own Guest Kernel", kind: "worker", x: 24, y: 26, status: "success", badge: "125ms Boot" },
            { id: "tb", label: "MicroVM B", sublabel: "Own Guest Kernel", kind: "worker", x: 76, y: 26, status: "success", badge: "Isolated" },
            { id: "kvm", label: "KVM / Nitro Hypervisor", sublabel: "Hardware VT-x", kind: "server", x: 50, y: 74, status: "success" },
          ],
          edges: [
            { id: "e1", from: "ta", to: "kvm", label: "Virtio", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "tb", to: "kvm", label: "Virtio", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Boot Time", value: "~125 ms", tone: "good" },
            { label: "RAM Overhead", value: "< 5 MiB", tone: "good" },
            { label: "Kernel Boundary", value: "Hardware KVM", tone: "good" },
            { label: "Density", value: "Thousands/Host", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "The `--privileged` & Docker Socket Escape",
          description: "Mounting `/var/run/docker.sock` or running `--privileged` collapses container isolation back to root on the host.",
          compare: {
            leftTitle: "Containers (cgroups + ns)",
            leftItems: ["< 500 ms start, ~1 MiB overhead", "Shared Linux kernel", "Best for trusted internal apps"],
            rightTitle: "Firecracker MicroVM",
            rightItems: ["~125 ms start, < 5 MiB overhead", "Dedicated guest kernel + KVM", "Required for untrusted multi-tenant code"],
          },
          nodes: [
            { id: "c", label: "Privileged Pod", sublabel: "docker.sock mounted", kind: "alert", x: 24, y: 50, status: "error", badge: "Escape!" },
            { id: "h", label: "Host Root", sublabel: "Full Node Compromise", kind: "server", x: 76, y: 50, status: "error" },
          ],
          edges: [{ id: "e1", from: "c", to: "h", label: "Root Escalation", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "docker.sock", value: "Never Mount", tone: "bad" },
            { label: "Untrusted Code", value: "MicroVM Only", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Choosing Your Compute Isolation Tier",
          description: "Use containers for trusted internal apps; use microVMs for untrusted multi-tenant or serverless workloads.",
          takeaways: [
            "Containers isolate processes via namespaces + cgroups on a shared kernel — ideal for trusted microservices.",
            "Traditional VMs isolate hardware completely but boot slowly and carry OS overhead.",
            "MicroVMs (Firecracker) combine KVM hardware isolation with ~125 ms startup for serverless & multi-tenant sandboxes.",
          ],
          nodes: [
            { id: "c", label: "Containers", sublabel: "Trusted Services", kind: "worker", x: 20, y: 50, status: "success" },
            { id: "m", label: "MicroVMs", sublabel: "Serverless / Untrusted", kind: "server", x: 50, y: 50, status: "success" },
            { id: "v", label: "Full VMs", sublabel: "Legacy / Custom OS", kind: "server", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "c", to: "m", active: false },
            { id: "e2", from: "m", to: "v", active: false },
          ],
          metrics: [
            { label: "Container Start", value: "< 0.5 s", tone: "good" },
            { label: "MicroVM Start", value: "~125 ms", tone: "good" },
            { label: "Full VM Start", value: "20–60 s", tone: "warn" },
            { label: "Rule", value: "Trust vs Isolation", tone: "neutral" },
          ],
        },
      ],
    },
    {
      slug: "kubernetes-scheduling-pods",
      moduleId: "compute-containers",
      number: 7,
      title: "Kubernetes Pod Scheduling & Requests/Limits",
      durationMin: 8,
      difficulty: "Intermediate",
      scenario: "Your Kubernetes API pods keep getting OOMKilled or experiencing 400 ms p99 latency spikes even though node CPU is only at 45%. What is happening?",
      youWillLearn: [
        "How kube-scheduler uses `requests` (not `limits` or live usage) to place pods",
        "Why CPU `limits` trigger Linux CFS bandwidth throttling even on idle nodes",
        "Why Memory `limits` trigger immediate OOMKill when exceeded",
      ],
      deepDive: {
        overview:
          "In Kubernetes, `requests` and `limits` behave completely differently for CPU vs. Memory. CPU is compressible: exceeding a CPU limit triggers CFS quota throttling (pausing the container for the rest of the 100ms period). Memory is incompressible: exceeding a memory limit triggers an immediate kernel OOMKill (exit code 137).",
        productionCode: {
          title: "Kubernetes Deployment: Guaranteed Memory, Unthrottled CPU",
          language: "yaml",
          code: `resources:
  requests:
    cpu: "500m"
    memory: "1Gi"
  limits:
    memory: "1Gi"
    # Omit cpu limit to avoid CFS throttling on bursty traffic`,
        },
        tradeoffs: [
          {
            option: "Set CPU Request = Baseline, Omit CPU Limit",
            pros: "Pods get guaranteed CPU share under contention while bursting freely into idle node CPU.",
            cons: "A runaway CPU bug can consume idle cores (though requests still protect other pods).",
          },
          {
            option: "Strict CPU Limit = CPU Request (Guaranteed QoS)",
            pros: "Predictable ceiling for strict multi-tenant billing.",
            cons: "Severe CFS throttling tail-latency spikes during GC or TLS handshakes.",
          },
        ],
        pitfalls: [
          "Setting `limits.memory` > `requests.memory` (Burstable QoS) lets pods overcommit a node and get evicted during memory pressure.",
          "Setting `limits.cpu: 200m` on a multi-threaded Go/JVM app causes 80ms pauses every 100ms CFS period.",
          "Ignoring PodTopologySpreadConstraints — all 3 replicas land on the same AZ or node.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "CFS Throttling",
          title: "400 ms Latency Spikes on an Idle Node",
          description: "A pod has `limits.cpu: 200m`. During a 50ms burst across 4 threads, it burns its 20ms quota in 5ms and is frozen for 95ms.",
          body: [
            "Linux CFS enforces CPU limits in 100ms periods. A `200m` limit gives the container 20ms of CPU time per 100ms window.",
            "If 4 threads run in parallel, they consume 20ms of CPU time in just 5ms of wall-clock time—and the kernel freezes the entire cgroup for the remaining 95ms, even if the node is 55% idle!",
          ],
          callout: {
            kind: "math",
            title: "CFS QUOTA MATH",
            text: "200m CPU = 20ms quota / 100ms period. Across 4 threads: 20ms ÷ 4 = 5ms run time, then 95ms frozen!",
          },
          nodes: [
            { id: "sched", label: "kube-scheduler", sublabel: "Placed via requests", kind: "router", x: 18, y: 50, status: "active" },
            { id: "node", label: "Worker Node", sublabel: "45% CPU Idle", kind: "server", x: 52, y: 50, status: "warning" },
            { id: "pod", label: "API Pod (200m limit)", sublabel: "Frozen 95ms / 100ms", kind: "worker", x: 84, y: 50, status: "error", badge: "CFS Throttled" },
          ],
          edges: [
            { id: "e1", from: "sched", to: "node", label: "Bound", active: true, variant: "normal", packets: 1 },
            { id: "e2", from: "node", to: "pod", label: "Quota hit -> Pause", active: true, variant: "bottleneck", packets: 2 },
          ],
          metrics: [
            { label: "Node CPU", value: "45%", tone: "neutral" },
            { label: "CFS Throttled", value: "68%", tone: "bad" },
            { label: "p99 Latency", value: "410 ms", tone: "bad" },
            { label: "OOMKills", value: "0", tone: "good" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Unthrottled + Guaranteed RAM",
          title: "Remove CPU Limit, Pin Memory Request = Limit",
          changes: ["- Remove limits.cpu", "+ requests.mem == limits.mem", "~ p99 410ms -> 18ms"],
          description: "Removing `limits.cpu` eliminates CFS throttling while `requests.cpu` still guarantees fair share under contention.",
          body: [
            "We remove `limits.cpu` so the pod can burst into idle node CPU during traffic spikes, while `requests.cpu: 500m` still guarantees its proportional CPU weight if the node gets busy.",
            "For memory (which cannot be throttled), we set `requests.memory == limits.memory` so the node never overcommits RAM and OOMKills are avoided.",
          ],
          nodes: [
            { id: "sched", label: "kube-scheduler", sublabel: "500m CPU · 1Gi RAM", kind: "router", x: 18, y: 50, status: "success" },
            { id: "node", label: "Worker Node", sublabel: "Bursting Allowed", kind: "server", x: 52, y: 50, status: "success" },
            { id: "pod", label: "API Pod", sublabel: "0% Throttled", kind: "worker", x: 84, y: 50, status: "success", badge: "p99 18ms" },
          ],
          edges: [
            { id: "e1", from: "sched", to: "node", label: "Guaranteed RAM", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "node", to: "pod", label: "Unthrottled CPU", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "CFS Throttled", value: "0%", tone: "good" },
            { label: "p99 Latency", value: "18 ms", tone: "good" },
            { label: "RAM Overcommit", value: "0%", tone: "good" },
            { label: "QoS", value: "Predictable", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "JVM / Node Reading Host RAM Instead of Cgroup",
          description: "Older runtimes size heaps from host `/proc/meminfo` (64 GiB) instead of cgroup `memory.max` (1 GiB), triggering instant Exit 137 OOMKill.",
          compare: {
            leftTitle: "Guaranteed QoS",
            leftItems: ["requests.mem == limits.mem", "Never evicted for node pressure", "Predictable OOM behavior"],
            rightTitle: "Burstable QoS",
            rightItems: ["requests.mem < limits.mem", "Allows node RAM overcommit", "First killed when node RAM fills"],
          },
          nodes: [
            { id: "jvm", label: "App (No cgroup flag)", sublabel: "Sees 64 GiB Host RAM", kind: "worker", x: 26, y: 50, status: "warning" },
            { id: "cg", label: "Cgroup Limit (1 GiB)", sublabel: "SIGKILL Exit 137!", kind: "alert", x: 74, y: 50, status: "error", badge: "OOMKilled" },
          ],
          edges: [{ id: "e1", from: "jvm", to: "cg", label: "Alloc > 1 GiB", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Fix (JVM)", value: "UseContainerSupport", tone: "good" },
            { label: "Fix (Node)", value: "--max-old-space-size", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "K8s Resource Sizing Rules",
          description: "Treat CPU (compressible) and Memory (incompressible) differently.",
          takeaways: [
            "Scheduler only looks at `requests` when placing pods on nodes — never `limits`.",
            "Set `requests.memory == limits.memory` to prevent node memory overcommit and surprise evictions.",
            "Prefer omitting `limits.cpu` for latency-sensitive services to eliminate CFS bandwidth throttling.",
          ],
          nodes: [
            { id: "cpu", label: "CPU (Compressible)", sublabel: "Request only · No Limit", kind: "worker", x: 30, y: 50, status: "success" },
            { id: "mem", label: "RAM (Incompressible)", sublabel: "Request == Limit", kind: "database", x: 70, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "cpu", to: "mem", active: false },
          ],
          metrics: [
            { label: "CPU Throttling", value: "Eliminated", tone: "good" },
            { label: "OOM Risk", value: "Minimized", tone: "good" },
            { label: "Scheduler", value: "Uses Requests", tone: "neutral" },
            { label: "HA", value: "Spread Across AZs", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "autoscaling-hpa-karpenter",
      moduleId: "compute-containers",
      number: 8,
      title: "Autoscaling: HPA, VPA & Karpenter",
      durationMin: 8,
      difficulty: "Intermediate",
      scenario: "Traffic triples in 60 seconds, but your Cluster Autoscaler takes 6 minutes to add nodes while pods sit in `Pending` state. Why is Karpenter 5x faster?",
      youWillLearn: [
        "How Pod scaling (HPA/KEDA) and Node scaling (Karpenter) work as two separate loops",
        "Why Cluster Autoscaler ASGs are slow and rigid vs. Karpenter's direct Fleet API bin-packing",
        "How Karpenter consolidation shrinks idle nodes automatically",
      ],
      deepDive: {
        overview:
          "Kubernetes autoscaling has two layers: Pod scaling (HPA/KEDA adds replicas) and Node scaling (Cluster Autoscaler or Karpenter adds VMs when pods are `Pending`). Traditional Cluster Autoscaler relies on pre-configured EC2 Auto Scaling Groups (ASGs). Karpenter watches unschedulable pods directly, calculates the exact optimal instance type (e.g., `c6i.2xlarge` or Spot), and launches it via EC2 Fleet API in ~45 seconds.",
        productionCode: {
          title: "Karpenter NodePool with Spot + Consolidation",
          language: "yaml",
          code: `apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: general-purpose
spec:
  template:
    spec:
      requirements:
        - key: karpenter.sh/capacity-type
          operator: In
          values: ["spot", "on-demand"]
        - key: kubernetes.io/arch
          operator: In
          values: ["amd64", "arm64"]
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    consolidateAfter: 30s`,
        },
        tradeoffs: [
          {
            option: "Karpenter (Just-in-Time Provisioning)",
            pros: "~45s node launch, right-sized instance selection, automatic bin-packing & Spot fallback.",
            cons: "Requires AWS/cloud-specific provider; must configure PodDisruptionBudgets (PDBs) for safe consolidation.",
          },
          {
            option: "Cluster Autoscaler (ASG-based)",
            pros: "Cloud-agnostic, simple mental model with fixed node groups.",
            cons: "Slow (3–6 min), rigid instance types, wastes capacity on mismatched pod shapes.",
          },
        ],
        pitfalls: [
          "Scaling HPA on CPU when the app is actually blocked on DB/downstream I/O — scale on RPS or SQS queue depth (KEDA) instead.",
          "Using HPA and VPA together on the same CPU/Memory metric causes them to fight each other in a feedback loop.",
          "Missing PodDisruptionBudgets (PDBs) lets Karpenter consolidate nodes and take down all replicas of a service at once.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Pending Pods",
          title: "HPA Scales Pods, Nodes Lag 5 Minutes Behind",
          description: "HPA adds 40 new pods in 15 seconds, but all 40 sit in `Pending` waiting for ASG node groups.",
          body: [
            "A flash sale hits your checkout API. HPA sees CPU cross 70% and immediately creates 40 new pods.",
            "Existing nodes are full, so the 40 pods enter `Pending`. Traditional Cluster Autoscaler bumps an ASG desired count, waits for ASG -> EC2 -> cloud-init -> kubelet join, taking 4–6 minutes while users see 503s.",
          ],
          nodes: [
            { id: "hpa", label: "HPA Controller", sublabel: "+40 Pods", kind: "router", x: 16, y: 50, status: "active" },
            { id: "pend", label: "40 Pending Pods", sublabel: "Insufficient CPU/RAM", kind: "worker", x: 50, y: 50, status: "error", badge: "Stuck 5m" },
            { id: "asg", label: "Legacy ASG", sublabel: "Slow Warmup", kind: "server", x: 84, y: 50, status: "warning", badge: "4–6 min" },
          ],
          edges: [
            { id: "e1", from: "hpa", to: "pend", label: "40 replicas", active: true, variant: "normal", packets: 3 },
            { id: "e2", from: "pend", to: "asg", label: "Waiting...", active: true, variant: "bottleneck", packets: 1 },
          ],
          metrics: [
            { label: "Pending Pods", value: "40", tone: "bad" },
            { label: "Node Join Time", value: "5m 10s", tone: "bad" },
            { label: "503 Errors", value: "Spiking", tone: "bad" },
            { label: "Bin-Packing", value: "Rigid", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Karpenter Fleet API",
          title: "Karpenter Bin-Packs & Launches Nodes in ~45s",
          changes: ["+ Direct EC2 Fleet API", "+ Optimal c6i.4xlarge Spot", "~ 45s ready time"],
          description: "Karpenter aggregates all 40 pending pods, picks the exact right-sized Spot/On-Demand instances, and binds them directly.",
          body: [
            "Karpenter watches the `Pending` pod queue directly—no ASGs in the middle. It sums the 40 pods' CPU/RAM requests and picks two `c6i.4xlarge` Spot instances.",
            "It calls EC2 `CreateFleet` directly, and the nodes join ready in ~45 seconds. After the spike ends, Karpenter's consolidation loop drains and terminates underutilized nodes.",
          ],
          nodes: [
            { id: "pend", label: "40 Pending Pods", sublabel: "Aggregated Shape", kind: "worker", x: 18, y: 50, status: "active" },
            { id: "karp", label: "Karpenter", sublabel: "Bin-Packer + Fleet API", kind: "router", x: 52, y: 50, status: "success", badge: "45s Launch" },
            { id: "nodes", label: "2× c6i.4xlarge", sublabel: "Spot · 94% Packed", kind: "server", x: 84, y: 50, status: "success", badge: "Ready" },
          ],
          edges: [
            { id: "e1", from: "pend", to: "karp", label: "Pod specs", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "karp", to: "nodes", label: "CreateFleet", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "Node Ready", value: "~45 s", tone: "good" },
            { label: "Utilization", value: "94%", tone: "good" },
            { label: "Spot Savings", value: "65%", tone: "good" },
            { label: "Consolidation", value: "Auto", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Consolidation Without PDBs Drops Live Traffic",
          description: "Karpenter consolidation terminates underutilized nodes aggressively—without PodDisruptionBudgets, it can evict all replicas of a service simultaneously.",
          compare: {
            leftTitle: "HPA + VPA on Same Metric",
            leftItems: ["HPA scales pods out on CPU", "VPA resizes pod CPU up/down", "They fight in an oscillation loop"],
            rightTitle: "HPA (RPS/SQS) + Karpenter + PDB",
            rightItems: ["KEDA/HPA scales on queue/RPS", "Karpenter packs nodes in 45s", "PDB guarantees minAvailable"],
          },
          nodes: [
            { id: "karp", label: "Karpenter Consolidate", sublabel: "No PDB Set!", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "pods", label: "All 3 Replicas", sublabel: "Evicted Together", kind: "alert", x: 76, y: 50, status: "error", badge: "Outage" },
          ],
          edges: [{ id: "e1", from: "karp", to: "pods", label: "Drain", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "PDB Rule", value: "minAvailable: 80%", tone: "good" },
            { label: "HPA + VPA", value: "Never Same Metric", tone: "warn" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Two-Loop Kubernetes Autoscaling",
          description: "Pair event-driven pod scaling (HPA/KEDA) with fast node provisioning (Karpenter) and PDBs.",
          takeaways: [
            "Pod loop (HPA/KEDA) scales replicas; Node loop (Karpenter) provisions VMs for unschedulable pods.",
            "Scale on RPS, latency, or queue depth (KEDA) for I/O-bound services rather than CPU alone.",
            "Always define PodDisruptionBudgets (`minAvailable`) before enabling Karpenter consolidation.",
          ],
          nodes: [
            { id: "hpa", label: "HPA / KEDA", sublabel: "Pod Loop (RPS/SQS)", kind: "router", x: 28, y: 50, status: "success" },
            { id: "karp", label: "Karpenter", sublabel: "Node Loop (45s)", kind: "server", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "hpa", to: "karp", label: "Pending -> Provision", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Scale-Out", value: "< 60 s", tone: "good" },
            { label: "Scale-In", value: "Auto Drain", tone: "good" },
            { label: "Safety", value: "PDB Guarded", tone: "good" },
            { label: "Cost", value: "Right-Sized", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "serverless-cold-starts",
      moduleId: "compute-containers",
      number: 9,
      title: "Serverless Cold Starts & Concurrency",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "Your Lambda API normally responds in 25 ms, but every morning at 9 AM users hit 2.4-second timeouts—and Postgres throws `too many clients`.",
      youWillLearn: [
        "What happens during a cold start (download -> microVM -> runtime init -> handler)",
        "Why VPC-attached Lambdas used to be slow (Hyperplane ENIs fixed it)",
        "How Provisioned Concurrency and RDS Proxy solve cold starts & DB connection storms",
      ],
      deepDive: {
        overview:
          "Serverless functions scale per-request: 1 concurrent request = 1 isolated microVM sandbox. When traffic jumps from 0 to 100 concurrent requests, the platform must cold-start 100 sandboxes (downloading the artifact, booting the runtime, running global init code). Worse, 100 new sandboxes each opening a Postgres connection can exhaust `max_connections`.",
        productionCode: {
          title: "Terraform: Lambda Provisioned Concurrency + RDS Proxy",
          language: "hcl",
          code: `resource "aws_lambda_provisioned_concurrency_config" "api_warm" {
  function_name                     = aws_lambda_function.api.function_name
  qualifier                         = aws_lambda_alias.live.name
  provisioned_concurrent_executions = 20
}`,
        },
        tradeoffs: [
          {
            option: "Provisioned Concurrency + SnapStart",
            pros: "Eliminates cold starts completely (< 20 ms p99) for latency-critical user APIs.",
            cons: "You pay for warm idle concurrency 24/7 (less 'pure' scale-to-zero).",
          },
          {
            option: "On-Demand + Lightweight Runtime (Go/Rust/Node)",
            pros: "True $0 idle cost; Go/Node cold starts are ~150–300 ms without heavy frameworks.",
            cons: "Heavy JVM/Python ML packages can still take 1.5–4s on cold start.",
          },
        ],
        pitfalls: [
          "Opening a fresh DB connection inside the handler function instead of reusing it across warm invocations.",
          "Connecting 500 concurrent Lambdas directly to RDS Postgres without RDS Proxy / PgBouncer.",
          "Bundling 150 MB of unused `node_modules` or SDKs, bloating cold-start download & init time.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Cold Start Storm",
          title: "100 Concurrent Requests Trigger 100 Cold Starts",
          description: "At 9:00 AM, 100 users hit the API simultaneously. Each new sandbox runs a 2.1s init and opens a new DB connection.",
          body: [
            "Serverless platforms never share a single sandbox across concurrent in-flight requests. 100 concurrent requests = 100 separate microVMs.",
            "Each microVM downloads the 80 MB bundle, boots the runtime, imports libraries (2.1s), and opens a brand-new TLS connection to Postgres—exhausting `max_connections=100`.",
          ],
          nodes: [
            { id: "users", label: "100 Concurrent Users", sublabel: "9:00 AM Spike", kind: "client", x: 14, y: 50, status: "active" },
            { id: "lambda", label: "100 Cold Lambdas", sublabel: "2.1s Init Each", kind: "worker", x: 50, y: 50, status: "warning", badge: "Cold Start" },
            { id: "rds", label: "RDS Postgres", sublabel: "max_connections=100", kind: "database", x: 84, y: 50, status: "error", badge: "Too Many Clients" },
          ],
          edges: [
            { id: "e1", from: "users", to: "lambda", label: "100 reqs", active: true, variant: "bottleneck", packets: 4 },
            { id: "e2", from: "lambda", to: "rds", label: "100 new conns", active: true, variant: "error", packets: 4 },
          ],
          metrics: [
            { label: "p99 Latency", value: "2,400 ms", tone: "bad" },
            { label: "Init Time", value: "2.1 s", tone: "bad" },
            { label: "DB Connections", value: "100 / 100", tone: "bad" },
            { label: "500 Errors", value: "38%", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Warm + RDS Proxy",
          title: "Provisioned Concurrency + Connection Multiplexing",
          changes: ["+ 20 Warm Sandboxes", "+ Trim bundle to 8 MB", "+ RDS Proxy Pool"],
          description: "20 sandboxes stay pre-initialized, and RDS Proxy multiplexes 500 Lambda connections onto 15 pooled Postgres connections.",
          body: [
            "Enabling Provisioned Concurrency (20) keeps 20 sandboxes pre-booted and ready to serve in 15 ms.",
            "Inserting RDS Proxy between Lambda and Postgres absorbs hundreds of short-lived Lambda connections and multiplexes them over a steady pool of 15 persistent DB connections.",
          ],
          nodes: [
            { id: "users", label: "100 Concurrent Users", sublabel: "Morning Spike", kind: "client", x: 14, y: 50, status: "active" },
            { id: "lambda", label: "Warm Lambdas", sublabel: "8 MB · Pre-init", kind: "worker", x: 42, y: 50, status: "success", badge: "15 ms" },
            { id: "proxy", label: "RDS Proxy", sublabel: "Connection Pool", kind: "router", x: 66, y: 50, status: "active", badge: "Multiplex" },
            { id: "rds", label: "RDS Postgres", sublabel: "15 Active Conns", kind: "database", x: 88, y: 50, status: "success", badge: "Healthy" },
          ],
          edges: [
            { id: "e1", from: "users", to: "lambda", label: "100 reqs", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "lambda", to: "proxy", label: "100 short conns", active: true, variant: "normal", packets: 3 },
            { id: "e3", from: "proxy", to: "rds", label: "15 pooled conns", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "p99 Latency", value: "28 ms", tone: "good" },
            { label: "Cold Starts", value: "0", tone: "good" },
            { label: "DB Connections", value: "15 / 100", tone: "good" },
            { label: "500 Errors", value: "0%", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Timeout Cascade & Provisioned Concurrency Cost",
          description: "If API Gateway times out at 29s while Lambda runs 60s, clients retry and double your RDS Proxy + downstream load.",
          compare: {
            leftTitle: "Provisioned Concurrency",
            leftItems: ["0ms cold start (< 20ms p99)", "Billed 24/7 per warm sandbox", "Use only on user-facing paths"],
            rightTitle: "On-Demand + Slim Go/Node",
            rightItems: ["$0 idle cost", "~150–300ms cold start", "Best for async/event workers"],
          },
          nodes: [
            { id: "apigw", label: "API Gateway", sublabel: "29s Hard Timeout", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "lam", label: "Lambda (60s)", sublabel: "Still Running + Retried!", kind: "worker", x: 76, y: 50, status: "error", badge: "2x Work" },
          ],
          edges: [{ id: "e1", from: "apigw", to: "lam", label: "Client Retry", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Timeout Rule", value: "Lambda < APIGW", tone: "good" },
            { label: "Idempotency", value: "Required", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Serverless Performance Playbook",
          description: "Keep bundles tiny, reuse clients outside the handler, and pool DB connections.",
          takeaways: [
            "Initialize SDK clients and DB pools outside the handler so warm invocations reuse them.",
            "Always put RDS Proxy or PgBouncer (or HTTP-based DynamoDB) in front of relational DBs.",
            "Use Provisioned Concurrency or SnapStart only on latency-sensitive user-facing paths.",
          ],
          nodes: [
            { id: "l", label: "Slim Bundle", sublabel: "Init outside handler", kind: "worker", x: 24, y: 50, status: "success" },
            { id: "p", label: "RDS Proxy", sublabel: "Connection Pool", kind: "router", x: 54, y: 50, status: "success" },
            { id: "d", label: "Database", sublabel: "Protected", kind: "database", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "l", to: "p", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "p", to: "d", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "Bundle Size", value: "< 10 MB", tone: "good" },
            { label: "DB Pool", value: "Multiplexed", tone: "good" },
            { label: "p99 Latency", value: "< 35 ms", tone: "good" },
            { label: "Scale", value: "Auto", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "spot-instances-preemption",
      moduleId: "compute-containers",
      number: 10,
      title: "Spot Instances & Graceful Preemption",
      durationMin: 6,
      difficulty: "Intermediate",
      scenario: "Spot instances save 65–75% on compute, but AWS can reclaim them with a 2-minute warning. How do you run production workloads on Spot with zero dropped requests?",
      youWillLearn: [
        "How the 2-minute Spot Interruption Notice works",
        "How Node Termination Handler cordons & drains pods before reclamation",
        "Why diversifying across instance families (m6i, m6a, m5) prevents capacity dry-outs",
      ],
      deepDive: {
        overview:
          "Spot (AWS) / Preemptible (GCP) VMs use spare cloud capacity at 60–80% discounts. When On-Demand demand rises, the cloud provider emits a 2-minute warning via instance metadata (`169.254.169.254`) and EventBridge. A daemon (AWS Node Termination Handler or Karpenter) catches that event, cordons the node, drains pods onto healthy nodes, and shifts traffic before the VM is killed.",
        productionCode: {
          title: "PodDisruptionBudget (PDB) to Guarantee Minimum Replicas During Drain",
          language: "yaml",
          code: `apiVersion: policy/v1
kind: PodDisruptionBudget
metadata:
  name: checkout-pdb
spec:
  minAvailable: "80%"
  selector:
    matchLabels:
      app: checkout-api`,
        },
        tradeoffs: [
          {
            option: "Mixed Spot + On-Demand Baseline",
            pros: "On-Demand holds critical baseline replicas; Spot absorbs 70% of scale-out at ~70% discount.",
            cons: "Slightly more complex node-pool scheduling rules.",
          },
          {
            option: "100% Spot on Single Instance Type",
            pros: "Maximum theoretical discount.",
            cons: "If that one pool (e.g., `c5.2xlarge` in `us-east-1a`) runs out of spare capacity, the whole cluster stalls.",
          },
        ],
        pitfalls: [
          "Running stateful single-instance databases or long uncheckpointed batch jobs on Spot.",
          "Restricting Spot to 1–2 instance types instead of 6+ equivalent families (`m6i`, `m6a`, `m5`, `m5a`, `m5n`).",
          "Forgetting `preStop` sleep (5s) + SIGTERM handling so the ALB finishes deregistering before the pod exits.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Spot Reclaim",
          title: "2-Minute Interruption Notice Arrives",
          description: "AWS needs On-Demand capacity back and sends a 2-minute Spot interruption notice to Node-3.",
          body: [
            "You're running 60% of your stateless API pods on `m6i.2xlarge` Spot nodes at a 70% discount.",
            "Suddenly, AWS sends a 2-minute termination notice via EC2 metadata and EventBridge. Without automation, Node-3 vanishes in 120 seconds—killing active requests mid-flight.",
          ],
          nodes: [
            { id: "alb", label: "ALB", sublabel: "Routing Traffic", kind: "router", x: 16, y: 50, status: "active" },
            { id: "n3", label: "Spot Node-3", sublabel: "120s Termination Notice", kind: "server", x: 52, y: 26, status: "warning", badge: "Reclaiming!" },
            { id: "n1", label: "On-Demand Node-1", sublabel: "Healthy Baseline", kind: "server", x: 52, y: 74, status: "success" },
          ],
          edges: [
            { id: "e1", from: "alb", to: "n3", label: "Active reqs", active: true, variant: "bottleneck", packets: 2 },
            { id: "e2", from: "alb", to: "n1", label: "Active reqs", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Time Left", value: "120 s", tone: "warn" },
            { label: "Node Status", value: "Reclaiming", tone: "warn" },
            { label: "Cost Savings", value: "70%", tone: "good" },
            { label: "Risk", value: "Dropped Reqs", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Cordon & Drain",
          title: "Cordon, Drain & Shift to Diverse Spot Pool",
          changes: ["+ Node cordoned in 2s", "+ Replacement m6a.2xlarge", "~ 0 dropped requests"],
          description: "Karpenter cordons Node-3, launches an `m6a.2xlarge` replacement, and drains pods gracefully within 45 seconds.",
          body: [
            "Within 2 seconds of the interruption notice, Karpenter marks Node-3 `SchedulingDisabled` and launches a replacement from a diversified pool (`m6a.2xlarge` has deep capacity).",
            "Pods on Node-3 receive SIGTERM, deregister from the ALB, finish in-flight requests, and reschedule onto the new node—all well before the 120s deadline.",
          ],
          nodes: [
            { id: "alb", label: "ALB", sublabel: "Drained Node-3", kind: "router", x: 16, y: 50, status: "success" },
            { id: "n3", label: "Spot Node-3", sublabel: "Cordoned & Drained", kind: "server", x: 50, y: 24, status: "idle", badge: "0 Pods" },
            { id: "n4", label: "Spot m6a.2xlarge", sublabel: "Replacement Ready", kind: "server", x: 50, y: 74, status: "success", badge: "45s Boot" },
          ],
          edges: [
            { id: "e1", from: "alb", to: "n3", active: false },
            { id: "e2", from: "alb", to: "n4", label: "100% Shifted", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "Dropped Reqs", value: "0", tone: "good" },
            { label: "Drain Time", value: "38 s", tone: "good" },
            { label: "Pool Diversity", value: "8 Families", tone: "good" },
            { label: "Net Savings", value: "68%", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Single-Instance Spot Dry-Out",
          description: "Pinning Spot to just `c5.2xlarge` fails when AWS runs out of spare capacity in that one pool—always allow 6+ families with `price-capacity-optimized`.",
          compare: {
            leftTitle: "Lowest-Price Strategy",
            leftItems: ["Picks cheapest pool right now", "Highest interruption rate", "Frequent 2-min reclaims"],
            rightTitle: "Price-Capacity-Optimized",
            rightItems: ["Picks deepest spare capacity", "Still ~65% cheaper than OD", "Rare interruptions in prod"],
          },
          nodes: [
            { id: "req", label: "Scale-Out Request", sublabel: "c5.2xlarge only", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "pool", label: "Empty Spot Pool", sublabel: "InsufficientInstanceCapacity", kind: "alert", x: 76, y: 50, status: "error", badge: "Stalled" },
          ],
          edges: [{ id: "e1", from: "req", to: "pool", label: "Failed", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Min Families", value: "6+ Equivalent", tone: "good" },
            { label: "OD Fallback", value: "Enabled", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Production Spot Checklist",
          description: "Run stateless workloads on diversified Spot pools backed by automated draining and On-Demand baselines.",
          takeaways: [
            "Always keep a small On-Demand baseline for critical system pods and minimum SLO capacity.",
            "Allow 6+ equivalent instance types (`m6i`, `m6a`, `m5`, `m5a`) using `price-capacity-optimized` allocation.",
            "Wire up interruption handling (Karpenter / NTH) + PDBs + graceful SIGTERM draining.",
          ],
          nodes: [
            { id: "od", label: "On-Demand (30%)", sublabel: "Critical Baseline", kind: "server", x: 28, y: 50, status: "success" },
            { id: "sp", label: "Spot Fleet (70%)", sublabel: "8+ Instance Families", kind: "worker", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "od", to: "sp", active: false },
          ],
          metrics: [
            { label: "Compute Savings", value: "50–70%", tone: "good" },
            { label: "Availability", value: "99.99%", tone: "good" },
            { label: "Drain Window", value: "< 120 s", tone: "good" },
            { label: "Stateful on Spot", value: "Never", tone: "warn" },
          ],
        },
      ],
    },
  ],
};
