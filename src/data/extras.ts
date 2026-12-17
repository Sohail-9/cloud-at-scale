import type {
  Blueprint,
  Cheatsheet,
  MathExercise,
  PracticeQuestion,
  QuickCheckExercise,
  SpotWeakPointExercise,
} from "@/types/curriculum";

export const PRACTICE_QUESTIONS: PracticeQuestion[] = [
  {
    id: "q-nat-egress",
    title: "The $14,000 NAT Gateway S3 Bill",
    moduleTitle: "01 · Cloud Networking & Edge",
    difficulty: "Beginner",
    durationMin: 4,
    scenario:
      "Your EKS analytics pods run in private subnets and read 300 TB/month from S3 in the same region. Your AWS bill suddenly shows $13,500 in NAT Gateway Data Processing charges.",
    question: "What is the fastest, zero-downtime fix that drops this S3 egress charge to $0?",
    hint: "NAT Gateways charge $0.045/GB even for same-region AWS services unless the route table bypasses the NAT.",
    relatedLessonSlug: "vpc-subnets-routing",
    options: [
      {
        id: "a",
        label: "Attach a free S3 Gateway VPC Endpoint to the private route tables",
        detail: "Routes S3 prefix-list traffic directly over the AWS backbone, bypassing the NAT Gateway.",
        outcome: {
          badge: "$13,500 -> $0/mo",
          nodes: [
            { id: "eks", label: "EKS Pods", sublabel: "Private Subnet", kind: "worker", x: 18, y: 50, status: "success" },
            { id: "gw", label: "S3 Gateway EP", sublabel: "$0.00/GB Route", kind: "router", x: 52, y: 50, status: "success", badge: "Free" },
            { id: "s3", label: "S3 Bucket", sublabel: "Same Region", kind: "storage", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "eks", to: "gw", label: "300 TB", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "gw", to: "s3", label: "$0/GB", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "NAT Processing", value: "$0 / mo", tone: "good" },
            { label: "Latency", value: "Lower", tone: "good" },
          ],
        },
      },
      {
        id: "b",
        label: "Move all EKS worker nodes into public subnets with public IPs",
        detail: "Uses the Internet Gateway directly instead of NAT.",
        outcome: {
          badge: "Security Regression",
          nodes: [
            { id: "eks", label: "EKS Pods", sublabel: "Public IPs Exposed!", kind: "worker", x: 25, y: 50, status: "error", badge: "Exposed" },
            { id: "s3", label: "S3 Bucket", sublabel: "Via IGW", kind: "storage", x: 75, y: 50, status: "warning" },
          ],
          edges: [
            { id: "e1", from: "eks", to: "s3", active: true, variant: "bottleneck", packets: 2 },
          ],
          metrics: [
            { label: "Attack Surface", value: "Public IPs!", tone: "bad" },
            { label: "Best Practice", value: "Violated", tone: "bad" },
          ],
        },
      },
      {
        id: "c",
        label: "Deploy 3 more NAT Gateways in the same AZ",
        detail: "Spreads the traffic across more NAT instances.",
        outcome: {
          badge: "Still $13,500+",
          nodes: [
            { id: "eks", label: "EKS Pods", sublabel: "Private Subnet", kind: "worker", x: 20, y: 50, status: "warning" },
            { id: "nat", label: "4× NAT GWs", sublabel: "Still $0.045/GB!", kind: "router", x: 54, y: 50, status: "error", badge: "Same Fee" },
            { id: "s3", label: "S3 Bucket", sublabel: "300 TB", kind: "storage", x: 84, y: 50, status: "warning" },
          ],
          edges: [
            { id: "e1", from: "eks", to: "nat", active: true, variant: "error", packets: 3 },
            { id: "e2", from: "nat", to: "s3", active: true, variant: "error", packets: 3 },
          ],
          metrics: [
            { label: "NAT Processing", value: "$13,500+", tone: "bad" },
            { label: "Hourly Cost", value: "4x Higher", tone: "bad" },
          ],
        },
      },
    ],
    correctOptionId: "a",
    explanation:
      "S3 and DynamoDB Gateway VPC Endpoints are completely free (no hourly or per-GB charge) and inject a prefix-list route directly into your private route tables, keeping traffic on the AWS internal backbone.",
    beforeNodes: [
      { id: "eks", label: "EKS Pods", sublabel: "300 TB/mo S3", kind: "worker", x: 18, y: 50, status: "active" },
      { id: "nat", label: "NAT Gateway", sublabel: "$0.045/GB", kind: "router", x: 52, y: 50, status: "error", badge: "$13.5k/mo" },
      { id: "s3", label: "S3 Bucket", sublabel: "Same Region", kind: "storage", x: 84, y: 50, status: "warning" },
    ],
    beforeEdges: [
      { id: "e1", from: "eks", to: "nat", label: "300 TB", active: true, variant: "bottleneck", packets: 3 },
      { id: "e2", from: "nat", to: "s3", label: "$0.045/GB", active: true, variant: "error", packets: 3 },
    ],
    beforeMetrics: [
      { label: "NAT Charge", value: "$13,500/mo", tone: "bad" },
      { label: "Route", value: "0.0.0.0/0 -> NAT", tone: "warn" },
    ],
    afterNodes: [
      { id: "eks", label: "EKS Pods", sublabel: "Private Subnet", kind: "worker", x: 18, y: 50, status: "success" },
      { id: "gw", label: "S3 Gateway EP", sublabel: "Prefix Route", kind: "router", x: 52, y: 50, status: "success", badge: "$0/GB" },
      { id: "s3", label: "S3 Bucket", sublabel: "Backbone", kind: "storage", x: 84, y: 50, status: "success" },
    ],
    afterEdges: [
      { id: "e1", from: "eks", to: "gw", active: true, variant: "fast", packets: 3 },
      { id: "e2", from: "gw", to: "s3", active: true, variant: "fast", packets: 3 },
    ],
    afterMetrics: [
      { label: "NAT Charge", value: "$0/mo", tone: "good" },
      { label: "Route", value: "pl-s3 -> vpce", tone: "good" },
    ],
  },
  {
    id: "q-k8s-throttling",
    title: "Idle Node, 400ms Pod Tail Latency",
    moduleTitle: "02 · Compute & Containers",
    difficulty: "Intermediate",
    durationMin: 4,
    scenario:
      "A Go microservice on EKS has `requests.cpu: 200m` and `limits.cpu: 200m`. Even though its host node is at 35% CPU, p99 latency spikes to 420 ms during traffic bursts.",
    question: "Why is it spiking, and what change fixes the tail latency?",
    hint: "Linux CFS enforces CPU limits in 100ms quota windows across all threads of the container.",
    relatedLessonSlug: "kubernetes-scheduling-pods",
    options: [
      {
        id: "a",
        label: "Remove `limits.cpu` while keeping `requests.cpu: 200m` (or bump request to 500m)",
        detail: "Eliminates CFS bandwidth throttling so burst threads can use idle node CPU.",
        outcome: {
          badge: "p99 420ms -> 16ms",
          nodes: [
            { id: "node", label: "EKS Node", sublabel: "Bursting Allowed", kind: "server", x: 24, y: 50, status: "success" },
            { id: "pod", label: "Go Pod", sublabel: "0% Throttled", kind: "worker", x: 76, y: 50, status: "success", badge: "16ms p99" },
          ],
          edges: [{ id: "e1", from: "node", to: "pod", label: "Unthrottled", active: true, variant: "fast", packets: 3 }],
          metrics: [
            { label: "CFS Throttled", value: "0%", tone: "good" },
            { label: "p99 Latency", value: "16 ms", tone: "good" },
          ],
        },
      },
      {
        id: "b",
        label: "Lower `limits.memory` to 256Mi",
        detail: "Tightens memory limits to force faster GC.",
        outcome: {
          badge: "OOMKill Risk!",
          nodes: [
            { id: "node", label: "EKS Node", sublabel: "35% CPU", kind: "server", x: 24, y: 50, status: "warning" },
            { id: "pod", label: "Go Pod", sublabel: "Exit 137 OOMKill", kind: "worker", x: 76, y: 50, status: "error", badge: "OOMKilled" },
          ],
          edges: [{ id: "e1", from: "node", to: "pod", label: "Still Throttled", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "OOMKills", value: "Spiking", tone: "bad" },
            { label: "CFS Throttled", value: "Still 68%", tone: "bad" },
          ],
        },
      },
      {
        id: "c",
        label: "Switch the container base image from Alpine to Ubuntu",
        detail: "Changes userspace libraries without touching cgroups.",
        outcome: {
          badge: "No Effect",
          nodes: [
            { id: "node", label: "EKS Node", sublabel: "Same 200m Limit", kind: "server", x: 24, y: 50, status: "warning" },
            { id: "pod", label: "Go Pod (Ubuntu)", sublabel: "Still Frozen 80ms", kind: "worker", x: 76, y: 50, status: "error", badge: "420ms p99" },
          ],
          edges: [{ id: "e1", from: "node", to: "pod", label: "CFS Quota Hit", active: true, variant: "bottleneck", packets: 2 }],
          metrics: [
            { label: "CFS Throttled", value: "68%", tone: "bad" },
            { label: "p99 Latency", value: "420 ms", tone: "bad" },
          ],
        },
      },
    ],
    correctOptionId: "a",
    explanation:
      "A `200m` CPU limit grants 20ms of CPU time per 100ms CFS period. A 4-thread Go runtime burns that 20ms in 5ms of wall time and is frozen by the kernel for the remaining 95ms. Removing `limits.cpu` lets the pod burst into idle node CPU while `requests.cpu` protects fair scheduling.",
    beforeNodes: [
      { id: "node", label: "EKS Node (35% CPU)", sublabel: "65% Idle", kind: "server", x: 24, y: 50, status: "warning" },
      { id: "pod", label: "Go Pod (200m Limit)", sublabel: "CFS Frozen 80ms/100ms", kind: "worker", x: 76, y: 50, status: "error", badge: "p99 420ms" },
    ],
    beforeEdges: [
      { id: "e1", from: "node", to: "pod", label: "CFS Quota Hit", active: true, variant: "bottleneck", packets: 2 },
    ],
    beforeMetrics: [
      { label: "CFS Throttled", value: "68%", tone: "bad" },
      { label: "p99 Latency", value: "420 ms", tone: "bad" },
    ],
    afterNodes: [
      { id: "node", label: "EKS Node", sublabel: "Bursting Allowed", kind: "server", x: 24, y: 50, status: "success" },
      { id: "pod", label: "Go Pod (No CPU Limit)", sublabel: "0% Throttled", kind: "worker", x: 76, y: 50, status: "success", badge: "p99 16ms" },
    ],
    afterEdges: [
      { id: "e1", from: "node", to: "pod", label: "Unthrottled", active: true, variant: "fast", packets: 3 },
    ],
    afterMetrics: [
      { label: "CFS Throttled", value: "0%", tone: "good" },
      { label: "p99 Latency", value: "16 ms", tone: "good" },
    ],
  },
  {
    id: "q-lambda-rds",
    title: "9 AM Lambda Spike Crashes Postgres",
    moduleTitle: "02 · Compute & Containers",
    difficulty: "Intermediate",
    durationMin: 4,
    scenario:
      "Every morning at 9 AM, traffic jumps to 300 concurrent AWS Lambda invocations. Each Lambda opens a Postgres connection, and RDS immediately throws `FATAL: remaining connection slots are reserved`.",
    question: "What architectural component cleanly absorbs 300+ Lambda connections in front of RDS?",
    hint: "Each Lambda microVM cannot share an in-memory connection pool with other concurrent sandboxes.",
    relatedLessonSlug: "serverless-cold-starts",
    options: [
      {
        id: "a",
        label: "Insert RDS Proxy (or PgBouncer) between Lambda and RDS Postgres",
        detail: "Multiplexes hundreds of short-lived Lambda connections onto a small pool of persistent DB connections.",
        outcome: {
          badge: "18 Pooled Conns",
          nodes: [
            { id: "l", label: "300 Lambdas", sublabel: "Short Conns", kind: "worker", x: 18, y: 50, status: "success" },
            { id: "p", label: "RDS Proxy", sublabel: "Multiplexer", kind: "router", x: 52, y: 50, status: "active" },
            { id: "db", label: "RDS Postgres", sublabel: "18 Active Conns", kind: "database", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "l", to: "p", active: true, variant: "normal", packets: 3 },
            { id: "e2", from: "p", to: "db", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "DB Conns", value: "18 / 100", tone: "good" },
            { label: "500 Errors", value: "0%", tone: "good" },
          ],
        },
      },
      {
        id: "b",
        label: "Set Lambda Reserved Concurrency to 5",
        detail: "Caps Lambda concurrency so only 5 users can hit the API at once.",
        outcome: {
          badge: "429 Throttling!",
          nodes: [
            { id: "l", label: "5 Lambdas Max", sublabel: "295 Users Dropped", kind: "worker", x: 24, y: 50, status: "error", badge: "429 Errors" },
            { id: "db", label: "RDS Postgres", sublabel: "Idle", kind: "database", x: 76, y: 50, status: "idle" },
          ],
          edges: [{ id: "e1", from: "l", to: "db", active: true, variant: "normal", packets: 1 }],
          metrics: [
            { label: "User 429s", value: "98% Dropped", tone: "bad" },
            { label: "Availability", value: "Broken", tone: "bad" },
          ],
        },
      },
      {
        id: "c",
        label: "Enable S3 Transfer Acceleration",
        detail: "Speeds up S3 uploads over CloudFront edge.",
        outcome: {
          badge: "Unrelated to RDS",
          nodes: [
            { id: "l", label: "300 Lambdas", sublabel: "300 New Conns", kind: "worker", x: 24, y: 50, status: "warning" },
            { id: "db", label: "RDS Postgres", sublabel: "Still Exhausted", kind: "database", x: 76, y: 50, status: "error", badge: "100/100" },
          ],
          edges: [{ id: "e1", from: "l", to: "db", active: true, variant: "error", packets: 4 }],
          metrics: [
            { label: "DB Conns", value: "100 / 100", tone: "bad" },
            { label: "500 Errors", value: "66%", tone: "bad" },
          ],
        },
      },
    ],
    correctOptionId: "a",
    explanation:
      "RDS Proxy pools and multiplexes thousands of ephemeral serverless connections onto a small, steady pool of actual Postgres backend connections, preventing `max_connections` exhaustion.",
    beforeNodes: [
      { id: "l", label: "300 Lambdas", sublabel: "300 New Conns", kind: "worker", x: 22, y: 50, status: "warning" },
      { id: "db", label: "RDS Postgres", sublabel: "max_connections=100", kind: "database", x: 78, y: 50, status: "error", badge: "Exhausted" },
    ],
    beforeEdges: [
      { id: "e1", from: "l", to: "db", label: "300 Conns!", active: true, variant: "error", packets: 4 },
    ],
    beforeMetrics: [
      { label: "Active Conns", value: "100 / 100", tone: "bad" },
      { label: "500 Errors", value: "66%", tone: "bad" },
    ],
    afterNodes: [
      { id: "l", label: "300 Lambdas", sublabel: "Short Conns", kind: "worker", x: 18, y: 50, status: "success" },
      { id: "p", label: "RDS Proxy", sublabel: "Multiplexer", kind: "router", x: 52, y: 50, status: "active" },
      { id: "db", label: "RDS Postgres", sublabel: "18 Pooled Conns", kind: "database", x: 84, y: 50, status: "success" },
    ],
    afterEdges: [
      { id: "e1", from: "l", to: "p", active: true, variant: "normal", packets: 3 },
      { id: "e2", from: "p", to: "db", label: "18 Conns", active: true, variant: "fast", packets: 1 },
    ],
    afterMetrics: [
      { label: "DB Conns", value: "18 / 100", tone: "good" },
      { label: "500 Errors", value: "0%", tone: "good" },
    ],
  },
  {
    id: "q-ddb-hot-key",
    title: "DynamoDB Throttling at 15% Capacity",
    moduleTitle: "03 · Cloud Storage & Databases",
    difficulty: "Intermediate",
    durationMin: 4,
    scenario:
      "Your DynamoDB table is provisioned for 10,000 WCU across 10 physical partitions, but writes fail with `ProvisionedThroughputExceededException` at just 1,400 WCU when using `PK = '2026-12-17'`.",
    question: "How do you eliminate the hot-partition bottleneck?",
    hint: "Each physical DynamoDB partition has a hard ceiling of 1,000 WCU.",
    relatedLessonSlug: "distributed-nosql-partitioning",
    options: [
      {
        id: "a",
        label: "Use a high-cardinality PK (`user_id` / `order_id`) or write-shard (`date#<0..9>`)",
        detail: "Distributes writes evenly across all 10 physical partitions instead of hitting 1 partition.",
      },
      {
        id: "b",
        label: "Add a Global Secondary Index (GSI) with the exact same `date` PK",
        detail: "Duplicates the hot partition onto the GSI as well.",
      },
      {
        id: "c",
        label: "Switch from `Query` to `Scan`",
        detail: "Reads the entire table on every lookup.",
      },
    ],
    correctOptionId: "a",
    explanation:
      "DynamoDB hashes the Partition Key to route items to physical partitions (max 1,000 WCU each). Using a high-cardinality PK or appending a random `#0..9` shard spreads 1,400 WCU to 140 WCU per partition.",
    beforeNodes: [
      { id: "app", label: "1,400 WCU", sublabel: "PK=2026-12-17", kind: "server", x: 20, y: 50, status: "active" },
      { id: "p1", label: "Partition 1", sublabel: "1,000 WCU Cap", kind: "database", x: 76, y: 50, status: "error", badge: "Throttled!" },
    ],
    beforeEdges: [
      { id: "e1", from: "app", to: "p1", label: "1,400 WCU", active: true, variant: "error", packets: 4 },
    ],
    beforeMetrics: [
      { label: "Partition 1", value: "1,400 / 1,000", tone: "bad" },
      { label: "Drops", value: "400 WCU", tone: "bad" },
    ],
    afterNodes: [
      { id: "app", label: "1,400 WCU", sublabel: "PK=date#<0..9>", kind: "server", x: 20, y: 50, status: "success" },
      { id: "p", label: "10 Partitions", sublabel: "140 WCU Each", kind: "database", x: 76, y: 50, status: "success", badge: "Balanced" },
    ],
    afterEdges: [
      { id: "e1", from: "app", to: "p", label: "140 WCU/part", active: true, variant: "fast", packets: 3 },
    ],
    afterMetrics: [
      { label: "Per Partition", value: "140 / 1,000", tone: "good" },
      { label: "Drops", value: "0", tone: "good" },
    ],
  },
  {
    id: "q-iam-explicit-deny",
    title: "Admin Role Still Gets AccessDenied",
    moduleTitle: "04 · Identity & Security",
    difficulty: "Beginner",
    durationMin: 3,
    scenario:
      "A developer attaches `AdministratorAccess` to an IAM Role, yet calling `ec2:RunInstances` in `eu-central-1` returns `AccessDenied`.",
    question: "What is the most likely cause in an AWS Organizations setup?",
    hint: "In IAM policy evaluation, one specific statement type overrides even `AdministratorAccess`.",
    relatedLessonSlug: "iam-policy-evaluation",
    options: [
      {
        id: "a",
        label: "An Organization SCP or Permission Boundary has an Explicit Deny on non-approved regions",
        detail: "Explicit Deny at any policy layer overrides every Allow, including AdministratorAccess.",
      },
      {
        id: "b",
        label: "IAM policies take 24 hours to propagate to Europe",
        detail: "IAM updates propagate globally in seconds.",
      },
      {
        id: "c",
        label: "The role needs a second copy of AdministratorAccess attached",
        detail: "Duplicate Allow policies have no effect against a Deny.",
      },
    ],
    correctOptionId: "a",
    explanation:
      "IAM evaluation starts with Implicit Deny, then checks Explicit Deny across SCPs, Resource Policies, Permission Boundaries, and Identity Policies. Any Explicit `Deny` immediately wins.",
    beforeNodes: [
      { id: "role", label: "Admin Role", sublabel: "Allow *", kind: "server", x: 22, y: 50, status: "active" },
      { id: "scp", label: "Org SCP", sublabel: "Deny !us-east-1", kind: "router", x: 76, y: 50, status: "error", badge: "Explicit Deny" },
    ],
    beforeEdges: [
      { id: "e1", from: "role", to: "scp", label: "eu-central-1", active: true, variant: "error", packets: 2 },
    ],
    beforeMetrics: [
      { label: "Result", value: "AccessDenied", tone: "bad" },
      { label: "Reason", value: "Explicit Deny", tone: "bad" },
    ],
    afterNodes: [
      { id: "role", label: "Admin Role", sublabel: "Approved Region", kind: "server", x: 22, y: 50, status: "success" },
      { id: "scp", label: "Org SCP", sublabel: "us-east-1 Allowed", kind: "router", x: 76, y: 50, status: "success", badge: "200 OK" },
    ],
    afterEdges: [
      { id: "e1", from: "role", to: "scp", label: "us-east-1", active: true, variant: "fast", packets: 2 },
    ],
    afterMetrics: [
      { label: "Result", value: "200 OK", tone: "good" },
      { label: "Guardrail", value: "Intact", tone: "good" },
    ],
  },
  {
    id: "q-github-oidc",
    title: "Eliminating Static Keys in GitHub Actions",
    moduleTitle: "04 · Identity & Security",
    difficulty: "Beginner",
    durationMin: 3,
    scenario:
      "Security audit flags your GitHub Actions workflows because they store long-lived `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` secrets.",
    question: "What is the modern cloud-native replacement?",
    hint: "Use cryptographic JWT exchange tied to the repo and branch.",
    relatedLessonSlug: "oidc-workload-identity",
    options: [
      {
        id: "a",
        label: "Configure an AWS IAM OIDC Identity Provider scoped to `repo:org/app:ref:refs/heads/main`",
        detail: "Issues temporary 15–60 minute STS credentials with zero static secrets.",
      },
      {
        id: "b",
        label: "Commit the IAM keys in an encrypted `.env` file",
        detail: "Still relies on static non-expiring IAM user keys.",
      },
      {
        id: "c",
        label: "Run `aws configure` inside the Dockerfile",
        detail: "Bakes permanent credentials into container image layers.",
      },
    ],
    correctOptionId: "a",
    explanation:
      "GitHub Actions OIDC exchanges a short-lived signed JWT for temporary STS credentials, and locking the `sub` condition to `refs/heads/main` prevents forks or feature branches from assuming prod roles.",
    beforeNodes: [
      { id: "gh", label: "GitHub Actions", sublabel: "Static IAM Keys", kind: "worker", x: 22, y: 50, status: "warning" },
      { id: "aws", label: "AWS Prod", sublabel: "Permanent Risk", kind: "server", x: 76, y: 50, status: "error" },
    ],
    beforeEdges: [
      { id: "e1", from: "gh", to: "aws", label: "Never Expires", active: true, variant: "error", packets: 2 },
    ],
    beforeMetrics: [
      { label: "Static Keys", value: "Yes", tone: "bad" },
      { label: "TTL", value: "Infinite", tone: "bad" },
    ],
    afterNodes: [
      { id: "gh", label: "GitHub OIDC", sublabel: "Signed JWT (main)", kind: "worker", x: 20, y: 50, status: "success" },
      { id: "sts", label: "AWS STS", sublabel: "15m Token", kind: "router", x: 52, y: 50, status: "active" },
      { id: "aws", label: "AWS Prod", sublabel: "Scoped Role", kind: "server", x: 84, y: 50, status: "success" },
    ],
    afterEdges: [
      { id: "e1", from: "gh", to: "sts", active: true, variant: "fast", packets: 2 },
      { id: "e2", from: "sts", to: "aws", active: true, variant: "fast", packets: 2 },
    ],
    afterMetrics: [
      { label: "Static Keys", value: "0", tone: "good" },
      { label: "TTL", value: "15 min", tone: "good" },
    ],
  },
  {
    id: "q-spot-preemption",
    title: "Spot Instance Reclaim Drops 5xx Spike",
    moduleTitle: "02 · Compute & Containers",
    difficulty: "Intermediate",
    durationMin: 4,
    scenario:
      "You moved 70% of your EKS API pods to Spot instances. Whenever AWS reclaims a Spot node, users see a 30-second burst of 502 Bad Gateway errors.",
    question: "What combination prevents dropped requests during the 2-minute Spot interruption window?",
    hint: "Pods need to stop receiving new ALB traffic and finish in-flight requests before the node shuts down.",
    relatedLessonSlug: "spot-instances-preemption",
    options: [
      {
        id: "a",
        label: "Run Node Termination Handler/Karpenter interruption drain + PDBs + diversified Spot families",
        detail: "Cordons the node on the 2-min notice, drains pods cleanly, and launches replacements from 6+ instance types.",
        outcome: {
          badge: "0 Dropped Reqs",
          nodes: [
            { id: "alb", label: "ALB", sublabel: "Drained in 30s", kind: "router", x: 18, y: 50, status: "success" },
            { id: "old", label: "Spot Reclaiming", sublabel: "Cordoned · 0 Pods", kind: "server", x: 54, y: 26, status: "idle" },
            { id: "new", label: "m6a Spot Ready", sublabel: "45s Boot", kind: "server", x: 54, y: 74, status: "success", badge: "Healthy" },
          ],
          edges: [{ id: "e1", from: "alb", to: "new", label: "100% Shifted", active: true, variant: "fast", packets: 3 }],
          metrics: [
            { label: "502 Errors", value: "0", tone: "good" },
            { label: "Savings", value: "~68%", tone: "good" },
          ],
        },
      },
      {
        id: "b",
        label: "Set ALB `deregistration_delay` to 0 seconds",
        detail: "Removes targets immediately without waiting for in-flight requests.",
        outcome: {
          badge: "More 502s!",
          nodes: [
            { id: "alb", label: "ALB", sublabel: "0s Drain", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "pod", label: "Terminating Pod", sublabel: "Killed Mid-Request", kind: "worker", x: 76, y: 50, status: "error", badge: "502 Spike" },
          ],
          edges: [{ id: "e1", from: "alb", to: "pod", active: true, variant: "error", packets: 3 }],
          metrics: [
            { label: "502 Errors", value: "Spiking", tone: "bad" },
            { label: "In-Flight Reqs", value: "Dropped", tone: "bad" },
          ],
        },
      },
    ],
    correctOptionId: "a",
    explanation:
      "Karpenter / AWS Node Termination Handler listens for the 2-minute Spot interruption notice, cordons the node, triggers graceful pod draining (with ALB deregistration), and provisions capacity from a diversified pool.",
    beforeNodes: [
      { id: "alb", label: "ALB", sublabel: "Sending Traffic", kind: "router", x: 22, y: 50, status: "active" },
      { id: "sp", label: "Spot Node", sublabel: "Killed at 120s!", kind: "server", x: 76, y: 50, status: "error", badge: "502 Burst" },
    ],
    beforeEdges: [{ id: "e1", from: "alb", to: "sp", label: "Dropped Reqs", active: true, variant: "error", packets: 3 }],
    beforeMetrics: [
      { label: "502 Errors", value: "30s Burst", tone: "bad" },
      { label: "Drain", value: "None", tone: "bad" },
    ],
    afterNodes: [
      { id: "alb", label: "ALB", sublabel: "Graceful Drain", kind: "router", x: 22, y: 50, status: "success" },
      { id: "sp", label: "Diversified Spot", sublabel: "Karpenter + PDB", kind: "server", x: 76, y: 50, status: "success", badge: "0 Drops" },
    ],
    afterEdges: [{ id: "e1", from: "alb", to: "sp", active: true, variant: "fast", packets: 3 }],
    afterMetrics: [
      { label: "502 Errors", value: "0", tone: "good" },
      { label: "Savings", value: "68%", tone: "good" },
    ],
  },
  {
    id: "q-canary-rollback",
    title: "Canary Rollout Catches Bad Release",
    moduleTitle: "05 · IaC & Reliability",
    difficulty: "Intermediate",
    durationMin: 4,
    scenario:
      "You deploy v2.4 to 20 pods, and 500 errors jump to 40% because of an edge-case nil pointer. How do you limit the blast radius of future releases to <= 5% of users with < 1 min recovery?",
    question: "Which deployment strategy gives automatic sub-minute protection?",
    hint: "Shift a tiny percentage of traffic first and gate promotion on 5xx / p99 metrics.",
    relatedLessonSlug: "blue-green-canary-rollouts",
    options: [
      {
        id: "a",
        label: "Argo Rollouts Canary (5% -> 25% -> 100%) with automated Prometheus 5xx rollback",
        detail: "Exposes only 5% of traffic to v2.4 and automatically reverts to 0% if 5xx > 1%.",
        outcome: {
          badge: "95% Untouched",
          nodes: [
            { id: "alb", label: "Ingress / ALB", sublabel: "Auto-Abort 5%->0%", kind: "router", x: 20, y: 50, status: "success" },
            { id: "v23", label: "v2.3 Stable", sublabel: "100% Restored", kind: "server", x: 76, y: 26, status: "success" },
            { id: "v24", label: "v2.4 Canary", sublabel: "Rolled Back (30s)", kind: "alert", x: 76, y: 74, status: "error" },
          ],
          edges: [{ id: "e1", from: "alb", to: "v23", active: true, variant: "fast", packets: 3 }],
          metrics: [
            { label: "Blast Radius", value: "5% Max", tone: "good" },
            { label: "Rollback", value: "30 sec", tone: "good" },
          ],
        },
      },
      {
        id: "b",
        label: "Increase Kubernetes `maxSurge` to 100%",
        detail: "Replaces all pods twice as fast without checking error rates.",
        outcome: {
          badge: "100% Down Faster",
          nodes: [
            { id: "alb", label: "Ingress / ALB", sublabel: "100% -> v2.4", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "v24", label: "All 20 Pods v2.4", sublabel: "40% 500s", kind: "worker", x: 76, y: 50, status: "error", badge: "100% Impact" },
          ],
          edges: [{ id: "e1", from: "alb", to: "v24", active: true, variant: "error", packets: 4 }],
          metrics: [
            { label: "Blast Radius", value: "100%", tone: "bad" },
            { label: "Rollback", value: "Manual 12m", tone: "bad" },
          ],
        },
      },
    ],
    correctOptionId: "a",
    explanation:
      "Canary deployments shift 5% of traffic first and monitor live 5xx and p99 metrics. When v2.4 crosses the 1% error gate, Argo Rollouts shifts weight back to 0% in seconds.",
    beforeNodes: [
      { id: "alb", label: "ALB", sublabel: "All-at-Once", kind: "router", x: 22, y: 50, status: "active" },
      { id: "v24", label: "20 Pods v2.4", sublabel: "40% 500 Errors", kind: "worker", x: 76, y: 50, status: "error" },
    ],
    beforeEdges: [{ id: "e1", from: "alb", to: "v24", active: true, variant: "error", packets: 4 }],
    beforeMetrics: [
      { label: "Blast Radius", value: "100%", tone: "bad" },
      { label: "Recovery", value: "12 min", tone: "bad" },
    ],
    afterNodes: [
      { id: "alb", label: "ALB Canary", sublabel: "5% Gate", kind: "router", x: 22, y: 50, status: "success" },
      { id: "v23", label: "v2.3 Stable", sublabel: "Auto-Restored", kind: "server", x: 76, y: 50, status: "success" },
    ],
    afterEdges: [{ id: "e1", from: "alb", to: "v23", active: true, variant: "fast", packets: 3 }],
    afterMetrics: [
      { label: "Blast Radius", value: "5%", tone: "good" },
      { label: "Recovery", value: "30 sec", tone: "good" },
    ],
  },
];

export const SPOT_EXERCISES: SpotWeakPointExercise[] = [
  {
    id: "spot-nat-spof",
    title: "Spot the Single Point of Failure & Egress Trap",
    moduleTitle: "01 · Cloud Networking",
    difficulty: "Beginner",
    durationMin: 3,
    scenario:
      "Three AZs of EKS pods route both internet calls and 200 TB/mo of S3 traffic through one NAT Gateway in AZ-a.",
    prompt: "Click the node in the diagram that is both a single point of failure and a $9,000/mo cost trap.",
    weakNodeIds: ["nat"],
    explanation:
      "That single NAT Gateway in AZ-a is a single point of failure for all 3 AZs, charges cross-AZ transfer fees for AZ-b/c, and charges $0.045/GB on 200 TB of S3 traffic that should use a free S3 Gateway Endpoint.",
    nodes: [
      { id: "az1", label: "EKS Pods (AZ-a)", sublabel: "Private", kind: "worker", x: 18, y: 22, status: "active" },
      { id: "az2", label: "EKS Pods (AZ-b/c)", sublabel: "Private", kind: "worker", x: 18, y: 78, status: "active" },
      { id: "nat", label: "Single NAT GW (AZ-a)", sublabel: "All S3 + Internet", kind: "router", x: 54, y: 50, status: "warning" },
      { id: "s3", label: "S3 Bucket", sublabel: "200 TB/mo", kind: "storage", x: 86, y: 50, status: "active" },
    ],
    edges: [
      { id: "e1", from: "az1", to: "nat", active: true, variant: "normal", packets: 2 },
      { id: "e2", from: "az2", to: "nat", label: "Cross-AZ $", active: true, variant: "bottleneck", packets: 2 },
      { id: "e3", from: "nat", to: "s3", label: "$0.045/GB", active: true, variant: "error", packets: 3 },
    ],
    metrics: [
      { label: "AZ Resilience", value: "1 AZ Only", tone: "bad" },
      { label: "S3 Egress", value: "$9,000/mo", tone: "bad" },
    ],
  },
  {
    id: "spot-cdn-stampede",
    title: "Spot the Cache Key & Origin Bottleneck",
    moduleTitle: "01 · Cloud Networking",
    difficulty: "Intermediate",
    durationMin: 3,
    scenario:
      "200 CDN Edge PoPs forward `?utm_source=*` and cookies in the cache key, causing 40% cache misses to slam the origin database.",
    prompt: "Click the tier where request coalescing (Origin Shield) and cache-key normalization are missing.",
    weakNodeIds: ["edge"],
    explanation:
      "Because the Edge PoPs include tracking query params and cookies in the cache key, Cache Hit Ratio drops to 60%, and 200 PoPs independently miss straight to the origin.",
    nodes: [
      { id: "u", label: "80k RPS Users", sublabel: "?utm_source=x", kind: "client", x: 16, y: 50, status: "active" },
      { id: "edge", label: "200 Edge PoPs", sublabel: "60% CHR · No Shield", kind: "cache", x: 52, y: 50, status: "warning" },
      { id: "db", label: "Origin + RDS", sublabel: "32k RPS Hit", kind: "database", x: 86, y: 50, status: "error" },
    ],
    edges: [
      { id: "e1", from: "u", to: "edge", active: true, variant: "normal", packets: 3 },
      { id: "e2", from: "edge", to: "db", label: "32k RPS Miss", active: true, variant: "error", packets: 4 },
    ],
    metrics: [
      { label: "Cache Hit", value: "60%", tone: "bad" },
      { label: "Origin CPU", value: "99%", tone: "bad" },
    ],
  },
  {
    id: "spot-tf-state",
    title: "Spot the Terraform Concurrency Hazard",
    moduleTitle: "05 · IaC & Reliability",
    difficulty: "Beginner",
    durationMin: 3,
    scenario:
      "Multiple engineers run `terraform apply` from laptops against an unlocked monolithic state file.",
    prompt: "Click the component that allows two concurrent applies to overwrite and corrupt infrastructure state.",
    weakNodeIds: ["state"],
    explanation:
      "Without remote state locking (S3 `use_lockfile = true` or DynamoDB lock) and CI-only applies, concurrent `terraform apply` runs race and corrupt `terraform.tfstate`.",
    nodes: [
      { id: "a", label: "Engineer A", sublabel: "Laptop apply", kind: "client", x: 18, y: 26, status: "active" },
      { id: "b", label: "Engineer B", sublabel: "Laptop apply", kind: "client", x: 18, y: 74, status: "active" },
      { id: "state", label: "Unlocked State", sublabel: "No Lock · Monolith", kind: "storage", x: 54, y: 50, status: "error" },
      { id: "aws", label: "Prod AWS", sublabel: "At Risk", kind: "server", x: 86, y: 50, status: "warning" },
    ],
    edges: [
      { id: "e1", from: "a", to: "state", active: true, variant: "error", packets: 2 },
      { id: "e2", from: "b", to: "state", active: true, variant: "error", packets: 2 },
      { id: "e3", from: "state", to: "aws", active: true, variant: "bottleneck", packets: 2 },
    ],
    metrics: [
      { label: "Locking", value: "Disabled", tone: "bad" },
      { label: "Blast Radius", value: "100%", tone: "bad" },
    ],
  },
];

export const MATH_EXERCISES: MathExercise[] = [
  {
    id: "math-nat-egress",
    title: "NAT Gateway S3 Egress Waste",
    moduleTitle: "01 · Cloud Networking",
    difficulty: "Beginner",
    durationMin: 2,
    summary: "Calculate monthly NAT Gateway data processing waste when S3 lacks a Gateway Endpoint.",
    kind: "nat-egress-cost",
  },
  {
    id: "math-eks-nodes",
    title: "EKS Worker Node Bin-Packing",
    moduleTitle: "02 · Compute & Containers",
    difficulty: "Intermediate",
    durationMin: 2,
    summary: "Size the minimum number of EC2 nodes needed to schedule pod memory requests after kubelet reserves.",
    kind: "eks-node-sizing",
  },
  {
    id: "math-s3-tiering",
    title: "S3 Lifecycle Storage Savings",
    moduleTitle: "06 · Production Architectures",
    difficulty: "Beginner",
    durationMin: 2,
    summary: "Estimate monthly savings from transitioning cold S3 logs from Standard to Glacier Instant Retrieval.",
    kind: "s3-storage-tiering",
  },
];

export const QUICK_CHECK_EXERCISES: QuickCheckExercise[] = [
  {
    id: "qc-networking",
    title: "Cloud Networking Rapid Check",
    moduleTitle: "01 · Cloud Networking",
    difficulty: "Beginner",
    durationMin: 3,
    summary: "3 fast questions on subnets, L4 vs L7 load balancers, and PrivateLink.",
    questions: [
      {
        id: "qc-n-1",
        prompt: "What strictly determines whether a VPC subnet is 'public'?",
        options: [
          "Its route table has a 0.0.0.0/0 route pointing to an Internet Gateway (IGW)",
          "Its CIDR block starts with 172.16.x.x",
          "It has a Security Group allowing port 80",
        ],
        correctIndex: 0,
        reason: "A subnet is public only when its associated route table routes 0.0.0.0/0 to an IGW.",
      },
      {
        id: "qc-n-2",
        prompt: "Which AWS load balancer preserves client source IP at L4 with < 0.2ms latency and static IPs?",
        options: ["Application Load Balancer (ALB)", "Network Load Balancer (NLB)", "Classic Load Balancer"],
        correctIndex: 1,
        reason: "NLB operates at Layer 4 (TCP/UDP) with static Elastic IPs and sub-millisecond forwarding.",
      },
      {
        id: "qc-n-3",
        prompt: "Which option lets two VPCs with overlapping 10.0.0.0/16 CIDRs consume a service privately?",
        options: ["VPC Peering", "Transit Gateway", "AWS PrivateLink (Interface Endpoint)"],
        correctIndex: 2,
        reason: "PrivateLink projects a local ENI into the consumer VPC, completely avoiding CIDR overlap.",
      },
    ],
  },
  {
    id: "qc-compute",
    title: "Kubernetes & Serverless Rapid Check",
    moduleTitle: "02 · Compute & Containers",
    difficulty: "Intermediate",
    durationMin: 3,
    summary: "3 fast questions on K8s scheduling, Karpenter, and Lambda concurrency.",
    questions: [
      {
        id: "qc-c-1",
        prompt: "Which field does `kube-scheduler` read when deciding if a pod fits on a node?",
        options: ["resources.requests", "resources.limits", "Live Prometheus CPU usage"],
        correctIndex: 0,
        reason: "kube-scheduler places pods strictly based on `resources.requests`, never `limits`.",
      },
      {
        id: "qc-c-2",
        prompt: "What happens when a container exceeds `limits.memory`?",
        options: ["It is CFS-throttled for 100ms", "It is immediately OOMKilled (Exit 137)", "It swaps to S3"],
        correctIndex: 1,
        reason: "Memory is incompressible; exceeding `limits.memory` triggers an immediate kernel OOMKill.",
      },
      {
        id: "qc-c-3",
        prompt: "Why does Karpenter provision nodes in ~45s vs 4–6 minutes for Cluster Autoscaler?",
        options: [
          "It bypasses ASGs and calls EC2 CreateFleet directly for pending pod shapes",
          "It keeps 50 idle nodes warm 24/7",
          "It runs pods without Linux namespaces",
        ],
        correctIndex: 0,
        reason: "Karpenter watches unschedulable pods and provisions right-sized nodes directly via EC2 Fleet API.",
      },
    ],
  },
  {
    id: "qc-security",
    title: "IAM, KMS & Terraform Rapid Check",
    moduleTitle: "04 · Security & 05 · IaC",
    difficulty: "Intermediate",
    durationMin: 3,
    summary: "3 fast questions on IAM evaluation, KMS envelope encryption, and Terraform state.",
    questions: [
      {
        id: "qc-s-1",
        prompt: "An IAM Role has `AdministratorAccess`, but an Org SCP has an Explicit `Deny` on `eu-west-1`. What happens?",
        options: ["AdministratorAccess wins", "The Explicit Deny wins (AccessDenied)", "It prompts MFA"],
        correctIndex: 1,
        reason: "An Explicit Deny at any policy layer always overrides every Allow.",
      },
      {
        id: "qc-s-2",
        prompt: "In Envelope Encryption, what does KMS actually encrypt?",
        options: ["The 10 GB S3 file directly", "The 32-byte Data Encryption Key (DEK)", "Only the filename"],
        correctIndex: 1,
        reason: "KMS wraps/unwraps the 32-byte DEK; the app encrypts the multi-GB payload locally with AES-GCM.",
      },
      {
        id: "qc-s-3",
        prompt: "How do you prevent two engineers from corrupting `terraform.tfstate` simultaneously?",
        options: [
          "Remote S3 backend with state locking + CI-only applies",
          "Emailing the team before running apply",
          "Committing `terraform.tfstate` to Git",
        ],
        correctIndex: 0,
        reason: "Remote S3 state locking blocks concurrent applies and CI/CD serializes plan/apply.",
      },
    ],
  },
];

export const BLUEPRINTS: Blueprint[] = [
  {
    id: "bp-saas-eks",
    title: "Multi-Tenant SaaS Platform on EKS",
    subtitle: "CloudFront + WAF -> Multi-AZ ALB -> EKS + Karpenter -> Redis + Aurora Multi-AZ",
    scale: "50,000 RPS",
    latencyTarget: "p99 < 30 ms",
    stack: ["Route 53", "CloudFront + WAF", "ALB", "EKS + Karpenter", "ElastiCache Redis", "Aurora Multi-AZ", "S3 Gateway EP"],
    flow: [
      "Route 53 Anycast/Latency DNS routes users to CloudFront + WAF edge.",
      "70% of static and cacheable reads terminate at CloudFront; dynamic requests hit Multi-AZ ALB.",
      "EKS pods in private subnets run on Karpenter Spot/On-Demand nodes with IRSA (zero static keys).",
      "Pods read from ElastiCache Redis (< 1ms) first, write to Aurora Multi-AZ, and reach S3 via free Gateway Endpoint.",
    ],
    tradeoffs: [
      { decision: "Karpenter Spot (70%) + On-Demand (30%)", why: "Cuts compute bill ~55% while preserving baseline SLO capacity during Spot reclaims." },
      { decision: "S3 Gateway Endpoint instead of NAT", why: "Eliminates $0.045/GB NAT processing fees on internal S3 reads/writes." },
    ],
    costEstimate: "~$3,800/mo at 50k RPS (with Spot + 1yr Savings Plan)",
    failureMode: "If Redis fails over, singleflight + TTL jitter prevents Postgres stampede; if an AZ drops, ALB + Aurora Multi-AZ fail over in < 60s.",
    relatedLessonSlug: "high-throughput-saas-platform",
    stages: [
      {
        label: "1k RPS",
        scale: "Startup",
        summary: "Single-region Multi-AZ baseline with minimal nodes.",
        metrics: [
          { label: "Throughput", value: "1,000 RPS", tone: "good" },
          { label: "EKS Nodes", value: "3× m6i.large", tone: "good" },
          { label: "p99", value: "22 ms", tone: "good" },
          { label: "Est. Cost", value: "$620/mo", tone: "good" },
        ],
        nodes: [
          { id: "cf", label: "CloudFront", sublabel: "Edge Cache", kind: "cache", x: 18, y: 50, status: "success" },
          { id: "eks", label: "EKS (3 Nodes)", sublabel: "Private Subnets", kind: "worker", x: 52, y: 50, status: "success" },
          { id: "db", label: "Aurora Multi-AZ", sublabel: "db.r6g.large", kind: "database", x: 84, y: 50, status: "success" },
        ],
        edges: [
          { id: "e1", from: "cf", to: "eks", active: true, variant: "fast", packets: 2 },
          { id: "e2", from: "eks", to: "db", active: true, variant: "fast", packets: 1 },
        ],
      },
      {
        label: "50k RPS",
        scale: "Growth",
        summary: "Adds ElastiCache Redis, Karpenter Spot fleet, and Aurora Read Replicas.",
        metrics: [
          { label: "Throughput", value: "50,000 RPS", tone: "good" },
          { label: "Karpenter", value: "18 Spot Nodes", tone: "good" },
          { label: "Redis Hit", value: "95%", tone: "good" },
          { label: "Est. Cost", value: "$3,800/mo", tone: "good" },
        ],
        nodes: [
          { id: "cf", label: "CloudFront + WAF", sublabel: "70% Edge Hit", kind: "cache", x: 16, y: 50, status: "success" },
          { id: "eks", label: "EKS + Karpenter", sublabel: "18 Spot Nodes", kind: "worker", x: 48, y: 50, status: "success" },
          { id: "red", label: "Redis Cluster", sublabel: "95% Hit", kind: "cache", x: 82, y: 26, status: "success" },
          { id: "db", label: "Aurora + Replicas", sublabel: "RW/RO Split", kind: "database", x: 82, y: 74, status: "success" },
        ],
        edges: [
          { id: "e1", from: "cf", to: "eks", active: true, variant: "fast", packets: 3 },
          { id: "e2", from: "eks", to: "red", active: true, variant: "fast", packets: 3 },
          { id: "e3", from: "eks", to: "db", active: true, variant: "normal", packets: 1 },
        ],
      },
    ],
  },
  {
    id: "bp-multi-region",
    title: "Global Multi-Region Active-Active",
    subtitle: "Route 53 Latency Routing + Dual Regional Stacks + DynamoDB Global Tables",
    scale: "200,000 RPS Global",
    latencyTarget: "p99 < 40 ms Worldwide",
    stack: ["Route 53", "CloudFront", "ALB", "EKS / Lambda", "DynamoDB Global Tables"],
    flow: [
      "Route 53 Latency Routing + Health Checks send US users to us-east-1 and EU users to eu-west-1.",
      "Each region is 100% self-contained with zero cross-region synchronous calls.",
      "DynamoDB Global Tables replicate writes asynchronously across regions in ~1 second.",
    ],
    tradeoffs: [
      { decision: "Active-Active vs Warm Standby", why: "Achieves ~45s DNS failover RTO and local <30ms latency in both continents." },
      { decision: "No cross-region control-plane dependencies", why: "Prevents a us-east-1 outage from breaking eu-west-1." },
    ],
    costEstimate: "~$9,500/mo across 2 regions",
    failureMode: "If us-east-1 fails health checks, Route 53 drains 100% of traffic to eu-west-1 within 45–60 seconds.",
    relatedLessonSlug: "multi-region-active-active",
    stages: [
      {
        label: "Warm Standby",
        scale: "Single Active",
        summary: "100% traffic in us-east-1; eu-west-1 runs minimal pilot-light pods.",
        metrics: [
          { label: "Active Region", value: "us-east-1", tone: "neutral" },
          { label: "EU RTT", value: "135 ms", tone: "warn" },
          { label: "Failover RTO", value: "5–10 min", tone: "warn" },
          { label: "Cost", value: "$5,400/mo", tone: "good" },
        ],
        nodes: [
          { id: "r53", label: "Route 53", sublabel: "Failover Policy", kind: "router", x: 18, y: 50, status: "active" },
          { id: "us", label: "us-east-1", sublabel: "100% Active", kind: "server", x: 56, y: 26, status: "success" },
          { id: "eu", label: "eu-west-1", sublabel: "Pilot Light (10%)", kind: "server", x: 56, y: 74, status: "idle" },
        ],
        edges: [
          { id: "e1", from: "r53", to: "us", active: true, variant: "fast", packets: 3 },
          { id: "e2", from: "us", to: "eu", label: "Async Sync", active: true, variant: "dashed", packets: 1 },
        ],
      },
      {
        label: "Active-Active",
        scale: "200k RPS Global",
        summary: "Both regions serve local users at < 25ms with DynamoDB Global Tables.",
        metrics: [
          { label: "Active Regions", value: "US + EU", tone: "good" },
          { label: "Local RTT", value: "< 25 ms", tone: "good" },
          { label: "Failover RTO", value: "~45 s", tone: "good" },
          { label: "Cost", value: "$9,500/mo", tone: "neutral" },
        ],
        nodes: [
          { id: "r53", label: "Route 53", sublabel: "Latency Routing", kind: "router", x: 18, y: 50, status: "success" },
          { id: "us", label: "us-east-1", sublabel: "50% Traffic", kind: "server", x: 56, y: 26, status: "success" },
          { id: "eu", label: "eu-west-1", sublabel: "50% Traffic", kind: "server", x: 56, y: 74, status: "success" },
        ],
        edges: [
          { id: "e1", from: "r53", to: "us", active: true, variant: "fast", packets: 2 },
          { id: "e2", from: "r53", to: "eu", active: true, variant: "fast", packets: 2 },
          { id: "e3", from: "us", to: "eu", label: "Global Table ~1s", active: true, variant: "dashed", packets: 2 },
        ],
      },
    ],
  },
  {
    id: "bp-serverless-media",
    title: "Event-Driven Serverless Media Pipeline",
    subtitle: "Presigned S3 Upload -> SQS Buffer -> Step Functions + Lambda/Fargate -> DynamoDB",
    scale: "100,000 Jobs / Day",
    latencyTarget: "Async < 30 s",
    stack: ["S3 Presigned", "SQS + DLQ", "Step Functions", "Lambda", "DynamoDB"],
    flow: [
      "Clients upload multi-GB videos directly to S3 via short-lived Presigned Multipart URLs.",
      "S3 ObjectCreated events push jobs into SQS to buffer traffic spikes.",
      "Step Functions orchestrates transcode + moderation workers and updates DynamoDB idempotently.",
    ],
    tradeoffs: [
      { decision: "Direct S3 Multipart vs API Proxy", why: "Removes 100% of upload bandwidth from backend API pods." },
      { decision: "SQS + DLQ (maxReceiveCount=3)", why: "Prevents poison-pill media files from looping infinitely." },
    ],
    costEstimate: "~$420/mo ($0 idle)",
    failureMode: "Corrupted files fail 3 times and move to SQS DLQ, triggering a CloudWatch alarm without blocking healthy jobs.",
    relatedLessonSlug: "event-driven-serverless-arch",
    stages: [
      {
        label: "Steady 1k/d",
        scale: "Baseline",
        summary: "Low-volume Lambda processing with near-zero idle spend.",
        metrics: [
          { label: "Jobs/Day", value: "1,000", tone: "good" },
          { label: "SQS Lag", value: "0", tone: "good" },
          { label: "Idle Cost", value: "$0", tone: "good" },
          { label: "Est. Cost", value: "$18/mo", tone: "good" },
        ],
        nodes: [
          { id: "s3", label: "S3 Presigned", sublabel: "Direct PUT", kind: "storage", x: 18, y: 50, status: "success" },
          { id: "sqs", label: "SQS", sublabel: "Queue", kind: "queue", x: 50, y: 50, status: "success" },
          { id: "sf", label: "Lambda + DDB", sublabel: "Idempotent", kind: "worker", x: 82, y: 50, status: "success" },
        ],
        edges: [
          { id: "e1", from: "s3", to: "sqs", active: true, variant: "fast", packets: 1 },
          { id: "e2", from: "sqs", to: "sf", active: true, variant: "fast", packets: 1 },
        ],
      },
      {
        label: "100k/d Spike",
        scale: "Burst",
        summary: "SQS absorbs burst; Step Functions + Fargate Spot transcodes in parallel.",
        metrics: [
          { label: "Jobs/Day", value: "100,000", tone: "good" },
          { label: "Workers", value: "Auto-Scaled", tone: "good" },
          { label: "DLQ", value: "Poison Isolated", tone: "good" },
          { label: "Est. Cost", value: "$420/mo", tone: "good" },
        ],
        nodes: [
          { id: "s3", label: "S3 Multipart", sublabel: "100k Videos", kind: "storage", x: 16, y: 50, status: "success" },
          { id: "sqs", label: "SQS Buffer", sublabel: "Absorbs Spike", kind: "queue", x: 46, y: 50, status: "active" },
          { id: "sf", label: "Step Functions", sublabel: "Parallel Fargate", kind: "worker", x: 80, y: 26, status: "success" },
          { id: "dlq", label: "SQS DLQ", sublabel: "3x Fail Guard", kind: "alert", x: 80, y: 74, status: "warning" },
        ],
        edges: [
          { id: "e1", from: "s3", to: "sqs", active: true, variant: "fast", packets: 3 },
          { id: "e2", from: "sqs", to: "sf", active: true, variant: "fast", packets: 3 },
          { id: "e3", from: "sqs", to: "dlq", active: true, variant: "dashed", packets: 1 },
        ],
      },
    ],
  },
  {
    id: "bp-zero-trust-vpc",
    title: "Zero-Trust Enterprise VPC & CI/CD",
    subtitle: "GitHub OIDC -> Locked S3 Terraform State -> Private Subnets + Strict mTLS",
    scale: "Multi-Account Org",
    latencyTarget: "Zero Static Keys",
    stack: ["AWS Organizations SCPs", "GitHub OIDC", "Terraform S3 Lock", "PrivateLink", "Istio mTLS"],
    flow: [
      "GitHub Actions exchanges a branch-locked OIDC JWT for 15-minute STS deploy credentials.",
      "CI applies layered Terraform states (network, data, app) with S3 state locking.",
      "Inside EKS, Istio Strict mTLS verifies SPIFFE pod identities on every east-west call.",
    ],
    tradeoffs: [
      { decision: "Layered Terraform State vs Monolith", why: "Prevents an app deploy from ever touching VPC or RDS state." },
      { decision: "OIDC vs IAM User Keys", why: "Eliminates credential rotation and permanent leak risk." },
    ],
    costEstimate: "~$180/mo control-plane overhead",
    failureMode: "Compromised frontend pod is blocked by Strict mTLS + AuthorizationPolicy from reaching internal payment services.",
    relatedLessonSlug: "zero-trust-mtls-waf",
  },
  {
    id: "bp-finops",
    title: "FinOps Cost-Optimized Cloud Platform",
    subtitle: "S3 Gateway EP ($0) + Graviton Spot/Savings Plans + S3 Lifecycle Tiering",
    scale: "55% Spend Reduction",
    latencyTarget: "Zero Perf Loss",
    stack: ["S3 Gateway EP", "Graviton ARM64", "Karpenter Spot", "1-Yr Savings Plan", "S3 Lifecycle"],
    flow: [
      "Gateway VPC Endpoints route S3 & DynamoDB traffic off NAT Gateways ($0.045/GB -> $0).",
      "Compute mixes 30% 1-year Compute Savings Plan baseline with 70% Karpenter Graviton Spot.",
      "S3 Lifecycle transitions cold logs to Glacier Instant Retrieval at 90d and expires at 365d.",
    ],
    tradeoffs: [
      { decision: "1-Yr Compute Savings Plan vs 3-Yr RI", why: "Preserves region/family flexibility while still saving ~35–40% on baseline." },
      { decision: "Graviton ARM64 vs x86", why: "Delivers ~20% better price-performance for Go, Node, Python, and Java containers." },
    ],
    costEstimate: "$33k/mo (down from $74k/mo)",
    failureMode: "Spot capacity dry-out automatically falls back to On-Demand via Karpenter NodePool priority.",
    relatedLessonSlug: "cloud-finops-cost-optimization",
  },
  {
    id: "bp-edge-shield",
    title: "High-CHR Global CDN & Origin Shield",
    subtitle: "Anycast Edge PoPs -> Normalized Cache Key -> Origin Shield -> Origin ALB",
    scale: "100,000+ RPS Edge",
    latencyTarget: "Edge < 20 ms",
    stack: ["Anycast BGP", "CloudFront / Cloudflare", "Origin Shield", "Stale-While-Revalidate", "WAF"],
    flow: [
      "Users terminate TLS 1.3 at the nearest Anycast Edge PoP in < 20 ms.",
      "Cache Policy strips `utm_*` query params and unnecessary cookies to hit 98%+ Cache Hit Ratio.",
      "Origin Shield collapses concurrent PoP misses into a single origin fetch.",
    ],
    tradeoffs: [
      { decision: "Origin Shield vs Direct Edge->Origin", why: "Prevents 200 PoPs from independently stampeding the origin on cold keys." },
      { decision: "stale-while-revalidate=60", why: "Serves instant cached responses while refreshing expired keys asynchronously." },
    ],
    costEstimate: "~$650/mo (saves $4k+/mo in origin compute)",
    failureMode: "If a PoP fails, BGP withdraws its route in < 10s; if origin blips, `stale-if-error` keeps serving cached catalog pages.",
    relatedLessonSlug: "cdn-caching-origin-shield",
  },
  {
    id: "bp-canary-gitops",
    title: "GitOps Progressive Canary Delivery",
    subtitle: "GitHub PR -> ArgoCD Sync -> Argo Rollouts (5%->25%->100%) -> OTel + SLO Gate",
    scale: "50+ Deploys / Day",
    latencyTarget: "Rollback < 30 s",
    stack: ["GitHub Actions OIDC", "ArgoCD", "Argo Rollouts", "Prometheus", "OpenTelemetry"],
    flow: [
      "CI builds multi-arch container images and updates the GitOps manifest repo via OIDC.",
      "Argo Rollouts shifts 5% of ALB/Ingress traffic to the new version and watches 5xx + p99.",
      "Any SLO burn or 5xx > 1% triggers automatic rollback to 0% within 30 seconds.",
    ],
    tradeoffs: [
      { decision: "Canary vs Blue/Green", why: "Avoids paying for 2x permanent compute while capping bug blast radius at 5%." },
      { decision: "SLO Burn Alert vs CPU > 70%", why: "Eliminates noisy host alerts and pages only on user-visible error budget burn." },
    ],
    costEstimate: "Included in EKS control plane",
    failureMode: "Bad release aborts at 5% weight in 30s; 95% of users experience zero errors.",
    relatedLessonSlug: "blue-green-canary-rollouts",
  },
];

export const CHEATSHEETS: Cheatsheet[] = [
  // ─── COURSE-WIDE CHEATSHEETS ────────────────────────────────
  {
    id: "cs-numbers",
    title: "Cloud Numbers Every Engineer Should Know",
    category: "Reference",
    group: "course",
    badgeLabel: "Reference",
    metaText: "Latency · Throughput · Pricing",
    summary: "Back-of-the-envelope cloud latency, S3/DynamoDB limits, and AWS/GCP pricing benchmarks.",
    columns: ["Resource / Limit", "Typical Number", "Why It Matters"],
    rows: [
      ["Same-AZ Network RTT", "~0.3–0.5 ms", "Baseline for microservice & DB calls"],
      ["Cross-AZ Network RTT", "~1–2 ms ($0.01/GB)", "Chatty cross-AZ calls add latency & egress cost"],
      ["Cross-Ocean RTT (US <-> EU/JP)", "80–160 ms", "Why Edge PoPs / Anycast TLS termination matter"],
      ["NAT Gateway Processing", "$0.045 / GB", "Use free S3/DynamoDB Gateway Endpoints instead"],
      ["S3 Standard Storage", "$23 / TB / month", "Tier cold logs to Glacier IR ($4/TB/mo)"],
      ["S3 Prefix Limits", "3,500 PUT/s · 5,500 GET/s", "Spread hot keys across multiple prefixes"],
      ["DynamoDB Partition Cap", "1,000 WCU · 3,000 RCU", "Avoid low-cardinality Partition Keys"],
      ["Firecracker MicroVM Boot", "~125 ms (< 5 MiB)", "Powers AWS Lambda & Fargate isolation"],
      ["Karpenter Node Launch", "~45 seconds", "5x faster than legacy ASG Cluster Autoscaler"],
    ],
    formulas: [
      { label: "NAT S3 Waste", value: "TB/mo × 1,000 × $0.045 = Monthly Waste" },
      { label: "EKS Nodes Needed", value: "ceil((Pods × Mem_GiB) ÷ Allocatable_GiB)" },
      { label: "30d Error Budget (99.9%)", value: "43,200 min × 0.001 = 43.2 min/mo" },
    ],
  },
  {
    id: "cs-pick",
    title: "Pick the Right Cloud Service",
    category: "Decision Matrix",
    group: "course",
    badgeLabel: "Decision Matrix",
    metaText: "Compute · Storage · Network",
    summary: "Fast architectural decision table for load balancers, storage, compute, and VPC connectivity.",
    columns: ["Need", "Best Choice", "Avoid"],
    rows: [
      ["HTTP routing, TLS offload, WAF", "ALB (Layer 7)", "NLB (no HTTP/WAF inspection)"],
      ["Static IP, raw TCP/UDP, >1M RPS", "NLB (Layer 4)", "ALB (higher latency, dynamic IPs)"],
      ["Connect 5+ VPCs + On-Prem", "Transit Gateway", "O(N²) VPC Peering mesh"],
      ["Expose SaaS across overlapping CIDRs", "PrivateLink", "VPC Peering / TGW (CIDR clash)"],
      ["Database NVMe block storage", "EBS gp3 (< 1 ms)", "EFS (NFS latency kills DBs)"],
      ["Shared POSIX folder across pods", "EFS (ReadWriteMany)", "EBS (single-node/AZ bound)"],
      ["Blobs, backups, static assets", "S3 + Presigned URLs", "Proxying uploads through API pods"],
      ["Zero-secret CI/CD & K8s auth", "OIDC / IRSA", "Static IAM_ACCESS_KEY secrets"],
    ],
  },
  {
    id: "cs-failures",
    title: "Top Cloud Production Outages",
    category: "Postmortems",
    group: "course",
    badgeLabel: "Postmortems",
    metaText: "Root Cause · Prevention",
    summary: "The 6 most common cloud outages and the exact guardrail that prevents each one.",
    columns: ["Outage Pattern", "Root Cause", "Permanent Fix"],
    rows: [
      ["Lambda exhausts RDS `max_connections`", "300 concurrent sandboxes open 300 DB conns", "Insert RDS Proxy / PgBouncer"],
      ["Idle EKS node, 400ms p99 spikes", "CPU `limits` triggers Linux CFS throttling", "Omit `limits.cpu`; keep `requests.cpu`"],
      ["Cache expiry slams Postgres at 00:00", "Synchronized TTLs cause cache stampede", "Add ±15% TTL jitter + singleflight"],
      ["Terraform destroys prod RDS", "Concurrent laptop applies on monolith state", "S3 lockfile + CI-only + split state"],
      ["DynamoDB 500s at 15% table WCU", "Low-cardinality PK (`date`) hits 1 partition", "High-cardinality PK or write sharding"],
      ["Bad deploy breaks 100% of users", "All-at-once rollout with no metric gate", "5% Canary with auto-rollback on 5xx"],
    ],
  },
  {
    id: "cs-interview",
    title: "Cloud Architect Interview Playbook",
    category: "Playbook",
    group: "course",
    badgeLabel: "Playbook",
    metaText: "5-Step Framework",
    summary: "The 5 steps of a Cloud Engineering system design interview and what to nail in each.",
    columns: ["Step", "What to Cover", "Pro Signal"],
    rows: [
      ["1. Requirements & SLOs", "RPS, latency p99, availability (99.9% vs 99.99%), RPO/RTO", "Compute 30d error budget (43m vs 4.3m)"],
      ["2. Network & Edge", "Anycast CDN + WAF, Public (ALB/NAT) vs Private vs Isolated DB", "Mention S3 Gateway EP to save NAT $0.045/GB"],
      ["3. Compute & Scaling", "EKS+Karpenter vs Lambda, Spot+OD mix, graceful drain", "Mention PDBs + 2-min Spot drain + RDS Proxy"],
      ["4. Storage & State", "EBS gp3 vs EFS vs S3, Multi-AZ vs Read Replicas, Redis", "Explain Multi-AZ (HA) != Read Replica (reads)"],
      ["5. Security & FinOps", "OIDC/IRSA, KMS Envelope, Strict mTLS, Savings Plans", "Call out explicit Deny > SCP > Allow order"],
    ],
  },

  // ─── MODULE CHEATSHEETS ────────────────────────────────────
  {
    id: "cs-mod-01",
    title: "Module 01 · Cloud Networking & Edge",
    category: "Module 01",
    group: "module",
    badgeLabel: "Module 01",
    metaText: "5 Lessons",
    summary: "Subnets, IGW vs NAT, Anycast Edge, L4 vs L7 Load Balancing, PrivateLink, and Origin Shield.",
    relatedLessonSlug: "vpc-subnets-routing",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["Public vs Private Subnet", "0.0.0.0/0 -> IGW (Public) vs NAT GW (Private)", "vpc-subnets-routing"],
      ["Anycast vs GeoDNS", "Anycast withdraws BGP in <10s; GeoDNS waits for TTL", "dns-anycast-edge"],
      ["NLB vs ALB", "NLB = L4 TCP/UDP <0.2ms; ALB = L7 HTTP/WAF/Paths", "l4-vs-l7-load-balancing"],
      ["TGW vs PrivateLink", "TGW = O(N) hub; PrivateLink = overlap-safe service ENI", "private-connectivity-peering"],
      ["Origin Shield", "Coalesces 200 PoP misses into 1 origin fetch", "cdn-caching-origin-shield"],
    ],
    progression: {
      title: "Packet Path From User to Origin",
      subtitle: "How every layer of Module 01 handles a request.",
      steps: [
        { num: "01", title: "Anycast Edge", detail: "Local TLS 1.3 in <20ms" },
        { num: "02", title: "CDN + Shield", detail: "98% CHR, coalesced miss" },
        { num: "03", title: "ALB / NLB", detail: "L7 WAF/path or L4 TCP" },
        { num: "04", title: "Private Subnet", detail: "EKS behind NAT + S3 EP" },
      ],
    },
    sections: [
      {
        lessonTitle: "01 · VPCs, Subnets & Route Tables",
        lessonSlug: "vpc-subnets-routing",
        cards: [
          {
            title: "Subnet Tiering & NAT Bypass",
            bullets: [
              "Public Subnet: `0.0.0.0/0 -> igw-xxx` (ALB, NAT Gateway only).",
              "Private App Subnet: `0.0.0.0/0 -> nat-gw` (EKS, Lambda).",
              "Attach free S3 & DynamoDB Gateway Endpoints to avoid $0.045/GB NAT fees.",
            ],
            seeSteps: [
              { label: "step 2", href: "/lesson/vpc-subnets-routing?step=2" },
              { label: "step 4", href: "/lesson/vpc-subnets-routing?step=4" },
            ],
          },
          {
            title: "L4 NLB vs. L7 ALB",
            table: {
              headers: ["Layer", "Latency", "Best For"],
              rows: [
                ["NLB (L4)", "< 0.2 ms", "Static IPs, raw TCP/UDP, >1M RPS"],
                ["ALB (L7)", "1–3 ms", "Path routing, TLS offload, WAF"],
              ],
            },
            seeSteps: [{ label: "step 2", href: "/lesson/l4-vs-l7-load-balancing?step=2" }],
          },
        ],
      },
      {
        lessonTitle: "02–05 · Anycast, PrivateLink & Origin Shield",
        lessonSlug: "cdn-caching-origin-shield",
        cards: [
          {
            title: "Private Connectivity & Edge Caching",
            bullets: [
              "Use Transit Gateway for 5+ non-overlapping VPCs; use PrivateLink when CIDRs overlap.",
              "Strip `utm_*` and unused cookies from CDN cache keys; enable Origin Shield to prevent stampedes.",
            ],
            seeSteps: [
              { label: "anycast step 2", href: "/lesson/dns-anycast-edge?step=2" },
              { label: "shield step 2", href: "/lesson/cdn-caching-origin-shield?step=2" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cs-mod-02",
    title: "Module 02 · Compute, Containers & Serverless",
    category: "Module 02",
    group: "module",
    badgeLabel: "Module 02",
    metaText: "5 Lessons",
    summary: "Firecracker microVMs, K8s requests/limits, Karpenter, Lambda cold starts, and Spot preemption.",
    relatedLessonSlug: "kubernetes-scheduling-pods",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["Firecracker MicroVM", "~125 ms boot, < 5 MiB, hardware KVM boundary", "vms-containers-firecracker"],
      ["K8s CPU vs RAM", "Omit CPU limits (avoid CFS); set RAM request == limit", "kubernetes-scheduling-pods"],
      ["Karpenter", "45s EC2 Fleet bin-packing + automatic consolidation", "autoscaling-hpa-karpenter"],
      ["Serverless + DB", "Use RDS Proxy + Provisioned Concurrency for warm p99", "serverless-cold-starts"],
      ["Spot Preemption", "2-min notice -> cordon & drain across 6+ families", "spot-instances-preemption"],
    ],
    progression: {
      title: "Compute Isolation & Scaling Stack",
      subtitle: "From kernel isolation to autoscaling and Spot draining.",
      steps: [
        { num: "01", title: "Isolation", detail: "Containers vs Firecracker" },
        { num: "02", title: "Pod Sizing", detail: "Requests != Limits" },
        { num: "03", title: "Node Scale", detail: "Karpenter 45s Fleet API" },
        { num: "04", title: "Spot Drain", detail: "2-min cordon + PDBs" },
      ],
    },
    sections: [
      {
        lessonTitle: "07 · Kubernetes Scheduling & Limits",
        lessonSlug: "kubernetes-scheduling-pods",
        cards: [
          {
            title: "CPU (Compressible) vs. RAM (Incompressible)",
            bullets: [
              "Omit `limits.cpu` on latency-sensitive services to avoid 100ms CFS quota freezes.",
              "Set `requests.memory == limits.memory` so nodes never overcommit RAM.",
            ],
            seeSteps: [
              { label: "step 1", href: "/lesson/kubernetes-scheduling-pods?step=1" },
              { label: "step 2", href: "/lesson/kubernetes-scheduling-pods?step=2" },
            ],
          },
          {
            title: "Karpenter & Serverless Pooling",
            bullets: [
              "Karpenter watches `Pending` pods and launches right-sized Spot/OD nodes in ~45s.",
              "Always pair Lambda + RDS Postgres with RDS Proxy to multiplex short-lived connections.",
            ],
            seeSteps: [
              { label: "karpenter step 2", href: "/lesson/autoscaling-hpa-karpenter?step=2" },
              { label: "rds proxy step 2", href: "/lesson/serverless-cold-starts?step=2" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cs-mod-03",
    title: "Module 03 · Cloud Storage & Databases",
    category: "Module 03",
    group: "module",
    badgeLabel: "Module 03",
    metaText: "5 Lessons",
    summary: "EBS vs EFS vs S3, Presigned Multipart uploads, Multi-AZ RDS, DynamoDB sharding, and Redis.",
    relatedLessonSlug: "object-vs-block-vs-file",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["EBS vs EFS vs S3", "EBS = DBs (<1ms); EFS = shared POSIX; S3 = blobs ($0.023)", "object-vs-block-vs-file"],
      ["S3 Multipart", "Presigned URLs offload 100% of bytes from API pods", "s3-internals-multipart-prefix"],
      ["Multi-AZ vs Replica", "Multi-AZ = Sync HA (RPO 0); Replica = Async reads", "managed-rds-read-replicas"],
      ["DynamoDB Partitions", "1,000 WCU / 3,000 RCU cap per partition -> shard hot keys", "distributed-nosql-partitioning"],
      ["Redis Stampede", "TTL ±10% jitter + singleflight + `allkeys-lru`", "caching-redis-clusters"],
    ],
    progression: {
      title: "Cloud State & Caching Hierarchy",
      subtitle: "Match every access pattern to the right persistence tier.",
      steps: [
        { num: "01", title: "Redis (<1ms)", detail: "Jitter + allkeys-lru" },
        { num: "02", title: "RDS / Aurora", detail: "Multi-AZ HA + Replicas" },
        { num: "03", title: "DynamoDB", detail: "High-cardinality PKs" },
        { num: "04", title: "S3 Object", detail: "Presigned Multipart" },
      ],
    },
    sections: [
      {
        lessonTitle: "11–15 · Storage, RDS, DynamoDB & Redis",
        lessonSlug: "managed-rds-read-replicas",
        cards: [
          {
            title: "Multi-AZ Standby vs. Read Replicas",
            table: {
              headers: ["Feature", "Multi-AZ", "Read Replica"],
              rows: [
                ["Replication", "Synchronous (RPO=0)", "Asynchronous (Lag)"],
                ["Serves Reads?", "No (Standby only)", "Yes (Scale SELECTs)"],
              ],
            },
            seeSteps: [{ label: "step 2", href: "/lesson/managed-rds-read-replicas?step=2" }],
          },
          {
            title: "Preventing Hot Shards & Cache Stampedes",
            bullets: [
              "DynamoDB: Never exceed 1,000 WCU/partition; shard hot keys (`date#<0..9>`).",
              "Redis: Add ±10% TTL jitter and set `maxmemory-policy allkeys-lru`.",
            ],
            seeSteps: [
              { label: "ddb step 2", href: "/lesson/distributed-nosql-partitioning?step=2" },
              { label: "redis step 2", href: "/lesson/caching-redis-clusters?step=2" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cs-mod-04",
    title: "Module 04 · Identity, Security & Zero Trust",
    category: "Module 04",
    group: "module",
    badgeLabel: "Module 04",
    metaText: "4 Lessons",
    summary: "IAM policy evaluation, OIDC workload identity, KMS envelope encryption, and mTLS/WAF.",
    relatedLessonSlug: "iam-policy-evaluation",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["IAM Evaluation", "Explicit Deny > SCP > Boundary > Identity Allow", "iam-policy-evaluation"],
      ["OIDC / IRSA", "Short-lived STS tokens locked to repo/branch or K8s SA", "oidc-workload-identity"],
      ["KMS Envelope", "KEK wraps 32B DEK; enable S3 Bucket Key (-99% cost)", "secrets-kms-envelope-encryption"],
      ["Zero Trust", "Edge WAF + Sec Groups + Strict mTLS SPIFFE IDs", "zero-trust-mtls-waf"],
    ],
    progression: {
      title: "Defense-in-Depth Security Layers",
      subtitle: "Zero static secrets from CI/CD to pod-to-pod mTLS.",
      steps: [
        { num: "01", title: "Edge WAF", detail: "Drop bots & SQLi" },
        { num: "02", title: "OIDC / IRSA", detail: "15m STS tokens" },
        { num: "03", title: "IAM + SCP", detail: "Explicit Deny wins" },
        { num: "04", title: "KMS + mTLS", detail: "Envelope + Strict mTLS" },
      ],
    },
    sections: [
      {
        lessonTitle: "16–19 · IAM, OIDC, KMS & mTLS",
        lessonSlug: "oidc-workload-identity",
        cards: [
          {
            title: "Zero Static Credentials",
            bullets: [
              "Lock GitHub OIDC trust policies to exact `repo:org/app:ref:refs/heads/main`.",
              "Enable `bucket_key_enabled = true` on KMS S3 buckets to cut KMS API calls by 99%.",
              "Enforce Strict mTLS + SPIFFE AuthorizationPolicies inside EKS.",
            ],
            seeSteps: [
              { label: "iam step 2", href: "/lesson/iam-policy-evaluation?step=2" },
              { label: "oidc step 2", href: "/lesson/oidc-workload-identity?step=2" },
              { label: "kms step 2", href: "/lesson/secrets-kms-envelope-encryption?step=2" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cs-mod-05",
    title: "Module 05 · IaC, CI/CD & Reliability",
    category: "Module 05",
    group: "module",
    badgeLabel: "Module 05",
    metaText: "3 Lessons",
    summary: "Terraform state locking & blast radius, Canary auto-rollback, and Golden Signals / SLOs.",
    relatedLessonSlug: "terraform-state-drift",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["Terraform State", "S3 lockfile + CI-only applies + split network/data/app", "terraform-state-drift"],
      ["Canary Rollouts", "5% -> 25% -> 100% with automated 5xx rollback", "blue-green-canary-rollouts"],
      ["Observability", "Page on SLO burn rate; trace with OTel `traceparent`", "observability-metrics-traces-slos"],
    ],
    progression: {
      title: "Safe Infra & Release Lifecycle",
      subtitle: "From locked Terraform plans to SLO-gated canary rollouts.",
      steps: [
        { num: "01", title: "TF Plan (PR)", detail: "Split state + S3 lock" },
        { num: "02", title: "5% Canary", detail: "Auto 5xx gate" },
        { num: "03", title: "OTel Traces", detail: "traceparent + JSON logs" },
        { num: "04", title: "SLO Burn", detail: "Zero CPU alert fatigue" },
      ],
    },
    sections: [
      {
        lessonTitle: "20–22 · Terraform, Canary & Observability",
        lessonSlug: "terraform-state-drift",
        cards: [
          {
            title: "State Locking & SLO Burn Gates",
            bullets: [
              "Never run `terraform apply` from laptops; split `network/`, `data/`, and `app/` states.",
              "Gate canary promotions on 5xx error rate and p99 latency, not host CPU.",
            ],
            seeSteps: [
              { label: "tf step 2", href: "/lesson/terraform-state-drift?step=2" },
              { label: "canary step 2", href: "/lesson/blue-green-canary-rollouts?step=2" },
              { label: "otel step 2", href: "/lesson/observability-metrics-traces-slos?step=2" },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "cs-mod-06",
    title: "Module 06 · Production Cloud Architectures",
    category: "Module 06",
    group: "module",
    badgeLabel: "Module 06",
    metaText: "4 Lessons",
    summary: "Multi-region Active-Active, EKS SaaS, Serverless Media Pipeline, and Cloud FinOps.",
    relatedLessonSlug: "cloud-finops-cost-optimization",
    columns: ["Topic", "Key Rule", "Lesson"],
    rows: [
      ["Active-Active", "Self-contained regions + DynamoDB Global Tables + R53 HC", "multi-region-active-active"],
      ["EKS SaaS Stack", "CF+WAF -> ALB -> EKS+Karpenter -> Redis + Aurora + S3 EP", "high-throughput-saas-platform"],
      ["Serverless Media", "S3 Presigned -> SQS -> Step Functions + DLQ", "event-driven-serverless-arch"],
      ["Cloud FinOps", "S3 Gateway EP + Graviton/Spot/SP + S3 Lifecycle (-55%)", "cloud-finops-cost-optimization"],
    ],
    progression: {
      title: "Production Scale & FinOps Levers",
      subtitle: "Architect for 99.995% availability without overpaying.",
      steps: [
        { num: "01", title: "Active-Active", detail: "Self-contained regions" },
        { num: "02", title: "EKS + Aurora", detail: "Multi-AZ + Redis" },
        { num: "03", title: "SQS + DLQ", detail: "Idempotent async jobs" },
        { num: "04", title: "FinOps -55%", detail: "EP + Graviton + Spot" },
      ],
    },
    sections: [
      {
        lessonTitle: "23–26 · Multi-Region, Serverless & FinOps",
        lessonSlug: "cloud-finops-cost-optimization",
        cards: [
          {
            title: "Top 4 FinOps Cost Cutters",
            bullets: [
              "S3/DynamoDB Gateway Endpoints eliminate $0.045/GB NAT processing fees.",
              "Graviton (ARM64) + Karpenter Spot + 1-yr Compute Savings Plans cut compute ~50%.",
              "S3 Lifecycle policies tier cold logs to Glacier IR and abort incomplete multipart uploads.",
            ],
            seeSteps: [
              { label: "active-active step 2", href: "/lesson/multi-region-active-active?step=2" },
              { label: "finops step 2", href: "/lesson/cloud-finops-cost-optimization?step=2" },
            ],
          },
        ],
      },
    ],
  },
];
