import type { Module } from "@/types/curriculum";

export const module06Architectures: Module = {
  id: "production-architectures",
  number: "06",
  title: "Production Cloud Architectures",
  subtitle: "End-to-end multi-region active-active, EKS SaaS, event-driven serverless, and Cloud FinOps.",
  accentColor: "#4f46e5",
  lessons: [
    {
      slug: "multi-region-active-active",
      moduleId: "production-architectures",
      number: 23,
      title: "Multi-Region Active-Active Architecture",
      durationMin: 9,
      difficulty: "Advanced",
      scenario: "Your global fintech app needs 99.995% availability (< 26 min downtime/year) and < 50 ms latency across North America and Europe—even if an entire AWS region goes down.",
      youWillLearn: [
        "Why Active-Passive DR still suffers minutes of failover RTO and cold-cache shock",
        "How Route 53 Latency Routing + DynamoDB Global Tables achieve Active-Active",
        "How to handle cross-region replication conflicts (Last-Writer-Wins vs. Cell-Pinned)",
      ],
      deepDive: {
        overview:
          "Single-region Multi-AZ protects against AZ failures, not regional control-plane outages (e.g., `us-east-1` IAM/S3/DynamoDB disruption). Active-Active runs full stateless compute stacks in both `us-east-1` and `eu-west-1`, backed by DynamoDB Global Tables (or Aurora Global Database for read-local/write-primary) and health-checked Route 53 latency routing.",
        productionCode: {
          title: "Terraform: DynamoDB Global Table Replicated Across US & EU",
          language: "hcl",
          code: `resource "aws_dynamodb_table" "sessions" {
  name             = "global-sessions"
  billing_mode     = "PAY_PER_REQUEST"
  hash_key         = "session_id"
  stream_enabled   = true
  stream_view_type = "NEW_AND_OLD_IMAGES"
  attribute { name = "session_id"; type = "S" }

  replica { region_name = "eu-west-1" }
}`,
        },
        tradeoffs: [
          {
            option: "Active-Active (DynamoDB Global Tables)",
            pros: "Sub-second regional failover (RTO ~30s DNS health check), < 30 ms local reads & writes in both US and EU.",
            cons: "2x infrastructure cost + cross-region replication ($0.02/GB); Last-Writer-Wins conflict resolution.",
          },
          {
            option: "Pilot Light / Warm Standby (Active-Passive)",
            pros: "50–70% cheaper than full Active-Active.",
            cons: "Failover takes 5–15 minutes to scale compute and warm caches; untested DR often breaks during real outages.",
          },
        ],
        pitfalls: [
          "Sharing a single-region control plane (e.g., `us-east-1` Secrets Manager or Cognito) from `eu-west-1` — a `us-east-1` outage still breaks Europe!",
          "Testing regional failover only on paper — run quarterly GameDays by failing health checks in one region.",
          "Assuming Active-Active works for strongly consistent financial ledgers without pinning each user/account to a home cell.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Single-Region Risk",
          title: "Regional Outage Takes Down Both US & EU Users",
          description: "Everything runs in `us-east-1`. EU users suffer 140 ms RTT, and a regional control-plane outage causes total downtime.",
          body: [
            "Even with 3 AZs in `us-east-1`, a regional networking or DynamoDB disruption takes down 100% of global traffic.",
            "Meanwhile, European users pay a 140 ms transatlantic RTT penalty on every API call.",
          ],
          nodes: [
            { id: "us", label: "US Users", sublabel: "25 ms RTT", kind: "client", x: 16, y: 26, status: "active" },
            { id: "eu", label: "EU Users", sublabel: "140 ms RTT", kind: "client", x: 16, y: 74, status: "warning" },
            { id: "r1", label: "us-east-1 Stack", sublabel: "Regional Outage!", kind: "server", x: 74, y: 50, status: "error", badge: "SPOF" },
          ],
          edges: [
            { id: "e1", from: "us", to: "r1", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "eu", to: "r1", label: "140 ms", active: true, variant: "error", packets: 2 },
          ],
          metrics: [
            { label: "EU Latency", value: "140 ms", tone: "bad" },
            { label: "Regional SPOF", value: "Yes", tone: "bad" },
            { label: "Availability", value: "99.9%", tone: "warn" },
            { label: "RTO", value: "Hours", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Active-Active Mesh",
          title: "Dual-Region Stacks + Global Tables + Health-Checked DNS",
          changes: ["+ eu-west-1 Full Stack", "+ DynamoDB Global Table", "+ Route 53 Failover"],
          description: "US users hit `us-east-1`, EU users hit `eu-west-1`, and DynamoDB replicates state asynchronously in ~1 second.",
          body: [
            "Route 53 Latency Routing sends EU users to `eu-west-1` (22 ms) and US users to `us-east-1` (20 ms).",
            "If `us-east-1` fails health checks, Route 53 automatically drains 100% of US traffic to `eu-west-1` within ~30–60 seconds.",
          ],
          nodes: [
            { id: "r53", label: "Route 53", sublabel: "Latency + Health Check", kind: "router", x: 18, y: 50, status: "success" },
            { id: "us", label: "us-east-1", sublabel: "ALB + EKS + DDB", kind: "server", x: 56, y: 26, status: "success", badge: "20 ms" },
            { id: "eu", label: "eu-west-1", sublabel: "ALB + EKS + DDB", kind: "server", x: 56, y: 74, status: "success", badge: "22 ms" },
            { id: "ddb", label: "Global Table Sync", sublabel: "~1s Async Replication", kind: "database", x: 88, y: 50, status: "active" },
          ],
          edges: [
            { id: "e1", from: "r53", to: "us", label: "US Traffic", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "r53", to: "eu", label: "EU Traffic", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "us", to: "ddb", active: true, variant: "dashed", packets: 1 },
            { id: "e4", from: "eu", to: "ddb", active: true, variant: "dashed", packets: 1 },
          ],
          metrics: [
            { label: "Local RTT", value: "20–22 ms", tone: "good" },
            { label: "Failover RTO", value: "~45 s", tone: "good" },
            { label: "Availability", value: "99.995%", tone: "good" },
            { label: "Replication", value: "~1 s Async", tone: "neutral" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Hidden `us-east-1` Control-Plane Dependency",
          description: "If `eu-west-1` calls `us-east-1` Cognito, Secrets Manager, or global IAM writes during requests, a `us-east-1` outage still takes down Europe.",
          compare: {
            leftTitle: "Active-Active (Global Tables)",
            leftItems: ["< 30ms local reads/writes", "~45s DNS failover RTO", "2x infra + LWW conflict resolution"],
            rightTitle: "Warm Standby (Pilot Light)",
            rightItems: ["50–70% lower steady-state cost", "5–15 min scale-up RTO", "Must test via GameDays"],
          },
          nodes: [
            { id: "eu", label: "eu-west-1 Stack", sublabel: "Healthy Compute", kind: "server", x: 24, y: 50, status: "warning" },
            { id: "us", label: "us-east-1 Auth", sublabel: "Regional Outage!", kind: "alert", x: 76, y: 50, status: "error", badge: "Hidden SPOF" },
          ],
          edges: [{ id: "e1", from: "eu", to: "us", label: "Sync Auth Call", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Rule", value: "0 Cross-Region Sync", tone: "good" },
            { label: "Failover Test", value: "Quarterly GameDay", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Multi-Region Rules",
          description: "Eliminate cross-region dependencies and practice failover regularly.",
          takeaways: [
            "Keep each region 100% self-contained (local secrets, local auth, local compute) with zero cross-region synchronous calls.",
            "Use Route 53 Health Checks + 60s TTL to drain failed regions automatically.",
            "Run quarterly GameDays to verify failover actually works under load.",
          ],
          nodes: [
            { id: "r1", label: "Region A (Active)", sublabel: "Self-Contained", kind: "server", x: 28, y: 50, status: "success" },
            { id: "r2", label: "Region B (Active)", sublabel: "Self-Contained", kind: "server", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "r1", to: "r2", label: "Async State Sync", active: true, variant: "dashed", packets: 2 },
          ],
          metrics: [
            { label: "SLA", value: "99.995%", tone: "good" },
            { label: "Cross-Region Sync", value: "Async Only", tone: "good" },
            { label: "Failover Test", value: "Quarterly", tone: "good" },
            { label: "Latency", value: "< 30 ms", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "high-throughput-saas-platform",
      moduleId: "production-architectures",
      number: 24,
      title: "Production Multi-Tenant SaaS on EKS",
      durationMin: 8,
      difficulty: "Advanced",
      scenario: "You're architecting a B2B SaaS platform serving 50,000 RPS on AWS. How do CloudFront, WAF, ALB, EKS + Karpenter, Redis, Aurora, and S3 fit together cleanly?",
      youWillLearn: [
        "How edge caching + WAF protect the VPC ingress tier",
        "How EKS + Karpenter + IRSA run stateless microservices across 3 AZs",
        "How Redis + Aurora Multi-AZ + S3 Gateway Endpoints handle state at scale",
      ],
      deepDive: {
        overview:
          "A battle-tested cloud SaaS stack separates Edge (CloudFront + WAF), Public Ingress (ALB in public subnets), Private Compute (EKS pods in private subnets using Karpenter & IRSA), and Isolated Data (ElastiCache Redis + Aurora Multi-AZ in isolated subnets with no internet route, plus free S3 Gateway Endpoints).",
        productionCode: {
          title: "End-to-End SaaS Traffic Flow Summary",
          language: "text",
          code: `Client -> Route 53 -> CloudFront + WAF -> ALB (Public Subnets, 3 AZs)
  -> EKS Pods (Private Subnets, Karpenter Spot/OD, IRSA)
  -> ElastiCache Redis (<1ms) -> Aurora Postgres (Multi-AZ + Read Replicas)
  -> S3 (via Free Gateway VPC Endpoint)`,
        },
        tradeoffs: [
          {
            option: "Managed EKS + Karpenter + Aurora",
            pros: "Full Kubernetes ecosystem, rapid Spot autoscaling, Multi-AZ HA with zero server patching for DB.",
            cons: "Requires platform engineering expertise for cluster upgrades and observability.",
          },
          {
            option: "ECS Fargate + RDS",
            pros: "Simpler operations with zero EC2 node management.",
            cons: "Higher per-vCPU cost at 50k+ RPS and fewer ecosystem add-ons than EKS.",
          },
        ],
        pitfalls: [
          "Putting EKS worker nodes in public subnets — keep nodes in private subnets behind the ALB.",
          "Missing tenant-level rate limiting at the Edge/WAF, allowing one noisy B2B tenant to starve others.",
          "Skipping Gateway VPC Endpoints for S3, paying thousands in unnecessary NAT Gateway egress.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "walkthrough",
          shortTitle: "Edge & Ingress",
          title: "Edge Caching, WAF & Multi-AZ ALB",
          description: "CloudFront + WAF absorb DDoS and static/cacheable reads; ALB terminates TLS and routes to EKS pods.",
          body: [
            "Requests hit CloudFront + WAF first. 70% of static assets and cacheable API reads are served at the edge.",
            "Dynamic API calls pass through WAF rate-limiting to a Multi-AZ ALB in public subnets.",
          ],
          nodes: [
            { id: "cf", label: "CloudFront + WAF", sublabel: "Edge Cache + DDoS", kind: "cache", x: 18, y: 50, status: "success", badge: "70% Edge" },
            { id: "alb", label: "Multi-AZ ALB", sublabel: "Public Subnets", kind: "router", x: 52, y: 50, status: "active" },
            { id: "eks", label: "EKS + Karpenter", sublabel: "Private Subnets", kind: "worker", x: 84, y: 50, status: "active" },
          ],
          edges: [
            { id: "e1", from: "cf", to: "alb", label: "Clean HTTPS", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "alb", to: "eks", label: "TargetGroup IP", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "Edge Offload", value: "70%", tone: "good" },
            { label: "WAF", value: "Active Block", tone: "good" },
            { label: "Subnets", value: "3 AZs", tone: "good" },
            { label: "ALB Target", value: "Pod IP Mode", tone: "good" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Compute & Data",
          title: "EKS Pods Talk Privately to Redis, Aurora & S3",
          changes: ["+ IRSA (No static keys)", "+ Redis 95% cache hit", "+ S3 Gateway EP ($0)"],
          description: "Pods use IRSA for IAM, Redis for sub-ms reads, Aurora Multi-AZ for ACID writes, and S3 Gateway Endpoint for blobs.",
          body: [
            "EKS pods run on Karpenter-managed Spot/On-Demand nodes across 3 AZs, using IRSA for zero-secret IAM.",
            "Reads hit ElastiCache Redis first; writes go to Aurora Primary with Read Replicas; S3 traffic bypasses NAT via a free Gateway Endpoint.",
          ],
          nodes: [
            { id: "eks", label: "EKS Pods", sublabel: "IRSA · Karpenter", kind: "worker", x: 18, y: 50, status: "success" },
            { id: "red", label: "ElastiCache Redis", sublabel: "< 1ms Cache", kind: "cache", x: 54, y: 20, status: "success" },
            { id: "aur", label: "Aurora Multi-AZ", sublabel: "Isolated Subnets", kind: "database", x: 54, y: 52, status: "success" },
            { id: "s3", label: "S3 (Gateway EP)", sublabel: "$0/GB Bypass", kind: "storage", x: 54, y: 84, status: "success" },
          ],
          edges: [
            { id: "e1", from: "eks", to: "red", label: "95% Reads", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "eks", to: "aur", label: "Writes + 5% Reads", active: true, variant: "normal", packets: 1 },
            { id: "e3", from: "eks", to: "s3", label: "Private Backbone", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Throughput", value: "50,000 RPS", tone: "good" },
            { label: "p99 Latency", value: "24 ms", tone: "good" },
            { label: "Static Keys", value: "0", tone: "good" },
            { label: "Availability", value: "99.99%", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "event-driven-serverless-arch",
      moduleId: "production-architectures",
      number: 25,
      title: "Event-Driven Serverless Media Pipeline",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "Users upload 100,000 videos/day for transcoding, thumbnailing, and AI moderation. How do S3 Events, SQS, Lambda, Step Functions, and DLQs process them reliably without dropping a single job?",
      youWillLearn: [
        "Why decoupling S3 uploads with SQS absorbs 100x upload spikes without dropping jobs",
        "How Step Functions orchestrate multi-step workflows with retries and backoff",
        "Why Dead-Letter Queues (DLQs) + idempotency keys prevent poison-pill infinite loops",
      ],
      deepDive: {
        overview:
          "Synchronous APIs fail on long-running media processing. Instead, clients upload directly to S3 via Presigned URLs. S3 emits an `ObjectCreated` event into SQS (buffering spikes). A Lambda or ECS Fargate worker pulls from SQS, triggers a Step Functions state machine (Transcode -> Moderate -> Save to DynamoDB), and routes any poison-pill failures after 3 retries to a Dead-Letter Queue (DLQ).",
        productionCode: {
          title: "Terraform: SQS Queue with Redrive Policy to Dead-Letter Queue",
          language: "hcl",
          code: `resource "aws_sqs_queue" "media_jobs" {
  name                       = "media-transcode-jobs"
  visibility_timeout_seconds = 300
  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.media_dlq.arn
    maxReceiveCount     = 3
  })
}`,
        },
        tradeoffs: [
          {
            option: "SQS + Step Functions + Lambda/Fargate",
            pros: "$0 idle cost, automatic backpressure buffering, visual workflow state & retries.",
            cons: "Asynchronous UX — client polls status or receives a WebSocket/webhook notification.",
          },
          {
            option: "Synchronous API Transcoding",
            pros: "Simple request/response.",
            cons: "Times out at 29s API Gateway / 60s ALB limit; crashes under bursts.",
          },
        ],
        pitfalls: [
          "Setting SQS `visibility_timeout` shorter than Lambda/worker execution time — causes duplicate concurrent processing of the same video!",
          "Omitting a DLQ (`maxReceiveCount`) — one corrupted video file retries infinitely and blocks capacity.",
          "Assuming SQS Standard delivers strictly once — always make workers idempotent using the S3 `object_key + etag`.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "walkthrough",
          shortTitle: "Buffered Pipeline",
          title: "S3 -> SQS -> Step Functions -> DynamoDB",
          description: "Direct S3 uploads emit events to SQS, which buffers bursts and feeds Step Functions workers.",
          body: [
            "Users upload straight to S3. S3 sends an `ObjectCreated` notification to SQS, absorbing sudden bursts of 10,000 uploads/minute.",
            "Step Functions orchestrates thumbnailing, transcoding, and moderation in parallel, writing final metadata idempotently to DynamoDB.",
          ],
          nodes: [
            { id: "s3", label: "S3 Uploads", sublabel: "Presigned Direct", kind: "storage", x: 14, y: 50, status: "success" },
            { id: "sqs", label: "SQS Queue", sublabel: "Spike Buffer", kind: "queue", x: 40, y: 50, status: "active" },
            { id: "sf", label: "Step Functions", sublabel: "Transcode + AI Mod", kind: "worker", x: 66, y: 30, status: "success" },
            { id: "dlq", label: "SQS DLQ", sublabel: "Max 3 Retries", kind: "alert", x: 66, y: 76, status: "warning" },
            { id: "ddb", label: "DynamoDB", sublabel: "Idempotent State", kind: "database", x: 88, y: 30, status: "success" },
          ],
          edges: [
            { id: "e1", from: "s3", to: "sqs", label: "ObjectCreated", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "sqs", to: "sf", label: "Poll Batch", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "sqs", to: "dlq", label: "Poison Pill >3x", active: true, variant: "dashed", packets: 1 },
            { id: "e4", from: "sf", to: "ddb", label: "Save Status", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Idle Cost", value: "$0", tone: "good" },
            { label: "Spike Buffer", value: "Unlimited SQS", tone: "good" },
            { label: "Poison Pills", value: "Isolated to DLQ", tone: "good" },
            { label: "Idempotency", value: "ETag Keyed", tone: "good" },
          ],
        },
        {
          id: "s2-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "SQS Visibility Timeout < Worker Runtime = Duplicate Jobs",
          description: "If SQS `visibility_timeout` is 30s but transcoding takes 90s, SQS assumes the worker died and hands the same video to a second worker.",
          compare: {
            leftTitle: "Short Visibility Timeout (30s)",
            leftItems: ["Job re-appears mid-transcode", "2+ workers process same video", "Wastes compute & corrupts state"],
            rightTitle: "6x Timeout + Heartbeat",
            rightItems: ["Set timeout >= 6× max runtime", "Or extend via ChangeMessageVisibility", "ETag idempotency guards DB"],
          },
          nodes: [
            { id: "sqs", label: "SQS (30s Timeout)", sublabel: "Re-delivers at 31s!", kind: "queue", x: 24, y: 50, status: "warning" },
            { id: "w", label: "2× Workers", sublabel: "Duplicate Transcode", kind: "worker", x: 76, y: 50, status: "error", badge: "2x Cost" },
          ],
          edges: [{ id: "e1", from: "sqs", to: "w", label: "Duplicate Delivery", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Visibility Rule", value: ">= 6x Max Runtime", tone: "good" },
            { label: "DLQ", value: "maxReceiveCount=3", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Event-Driven Serverless Rules",
          description: "Buffer with SQS, isolate failures with DLQs, and enforce idempotency.",
          takeaways: [
            "Set SQS `visibility_timeout` >= 6x your worker's max processing time.",
            "Always attach a Dead-Letter Queue (`maxReceiveCount = 3`) and alarm on DLQ depth > 0.",
            "Design every consumer to be idempotent so at-least-once delivery is 100% safe.",
          ],
          nodes: [
            { id: "q", label: "SQS Buffer", sublabel: "Backpressure", kind: "queue", x: 26, y: 50, status: "success" },
            { id: "w", label: "Idempotent Worker", sublabel: "Step Functions", kind: "worker", x: 56, y: 50, status: "success" },
            { id: "d", label: "DLQ + Alarm", sublabel: "Zero Lost Jobs", kind: "alert", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "q", to: "w", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "w", to: "d", active: true, variant: "dashed", packets: 1 },
          ],
          metrics: [
            { label: "Lost Jobs", value: "0", tone: "good" },
            { label: "Scaling", value: "Event-Driven", tone: "good" },
            { label: "Cost Model", value: "Pay-Per-Use", tone: "good" },
            { label: "Retries", value: "Exp. Backoff", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "cloud-finops-cost-optimization",
      moduleId: "production-architectures",
      number: 26,
      title: "Cloud FinOps: Cutting AWS/GCP Spend by 55%",
      durationMin: 8,
      difficulty: "Intermediate",
      scenario: "Your startup's monthly AWS bill jumped from $28k to $74k in 3 months. Where is the hidden waste, and how do 4 targeted FinOps changes cut it by 55% with zero performance loss?",
      youWillLearn: [
        "Why NAT Gateway egress, idle On-Demand EC2, and un-tiered S3 logs dominate bills",
        "How S3/DynamoDB Gateway Endpoints + CloudFront cut egress fees immediately",
        "How Graviton (ARM64), Spot + Compute Savings Plans, and S3 Lifecycle rules compound savings",
      ],
      deepDive: {
        overview:
          "Cloud bills rarely spike because of one big server—they spike from compounding invisible waste: (1) S3/DynamoDB traffic paying $0.045/GB through NAT Gateways, (2) 100% On-Demand x86 compute instead of Graviton + Spot + 1-yr Savings Plans, (3) Petabytes of cold logs sitting in S3 Standard ($23/TB) forever, and (4) Unattached EBS volumes and forgotten snapshots.",
        productionCode: {
          title: "Terraform: S3 Lifecycle Rule to Tier Cold Logs & Expire Old Versions",
          language: "hcl",
          code: `resource "aws_s3_bucket_lifecycle_configuration" "logs" {
  bucket = aws_s3_bucket.logs.id
  rule {
    id     = "tier-and-expire"
    status = "Enabled"
    transition { days = 30;  storage_class = "STANDARD_IA" }
    transition { days = 90;  storage_class = "GLACIER_IR" }
    expiration { days = 365 }
    abort_incomplete_multipart_upload { days_after_initiation = 7 }
  }
}`,
        },
        tradeoffs: [
          {
            option: "1-Year Compute Savings Plan + Spot + Graviton",
            pros: "Saves 40–65% on compute with flexibility to change instance families and regions.",
            cons: "1-year hourly spend commitment (cover only your steady 60% baseline, never 100%).",
          },
          {
            option: "100% On-Demand Compute",
            pros: "Zero commitment.",
            cons: "Pays full retail price for baseline 24/7 workloads.",
          },
        ],
        pitfalls: [
          "Buying a 3-year Reserved Instance for an architecture you'll refactor in 8 months — prefer 1-year Compute Savings Plans.",
          "Transitioning millions of tiny (< 128 KB) S3 files to Glacier — per-object transition fees cost more than the storage savings!",
          "Ignoring cross-AZ data transfer ($0.01/GB each way) in chatty microservices and Kafka clusters.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "$74k/mo Bill",
          title: "The 4 Silent Cloud Bill Killers",
          description: "Audit reveals $14k/mo in NAT Gateway S3 egress, $38k in On-Demand x86, $16k in un-tiered S3 logs, and $6k in orphaned EBS.",
          body: [
            "Cost Explorer shows compute is only half the bill. NAT Gateways are charging $0.045/GB on 300 TB/mo of internal S3 reads!",
            "Meanwhile, 200 TB of old logs sit in S3 Standard, and all EKS nodes run on-demand x86 at full retail price.",
          ],
          nodes: [
            { id: "nat", label: "NAT Egress", sublabel: "$14k/mo S3 Traffic", kind: "router", x: 20, y: 26, status: "error", badge: "$14k" },
            { id: "ec2", label: "On-Demand x86", sublabel: "$38k/mo Full Retail", kind: "server", x: 80, y: 26, status: "error", badge: "$38k" },
            { id: "s3", label: "S3 Standard Logs", sublabel: "$16k/mo Forever", kind: "storage", x: 20, y: 74, status: "warning", badge: "$16k" },
            { id: "ebs", label: "Orphan EBS/Snaps", sublabel: "$6k/mo Unattached", kind: "storage", x: 80, y: 74, status: "warning", badge: "$6k" },
          ],
          edges: [
            { id: "e1", from: "nat", to: "s3", label: "$0.045/GB", active: true, variant: "error", packets: 3 },
          ],
          metrics: [
            { label: "Monthly Spend", value: "$74,000", tone: "bad" },
            { label: "NAT S3 Waste", value: "$14,000", tone: "bad" },
            { label: "Compute Discount", value: "0%", tone: "bad" },
            { label: "S3 Tiering", value: "None", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "55% Cost Cut",
          title: "4 FinOps Fixes Drop Bill to $33k/mo",
          changes: ["- $14k S3 Gateway EP", "- $18k Graviton+Spot+SP", "- $9k S3 Lifecycle+EBS"],
          description: "Adding free S3 Gateway Endpoints, Graviton + Spot + 1-yr Savings Plans, and S3 Lifecycle rules saves $41k/month.",
          body: [
            "1. Attach free S3 & DynamoDB Gateway Endpoints -> $14k/mo NAT fee drops to $0 overnight.",
            "2. Switch EKS to ARM64 Graviton + Spot (70%) + 1-yr Compute Savings Plan (30%) -> compute drops from $38k to $20k.",
            "3. Enable S3 Lifecycle tiering + delete orphaned EBS volumes -> saves another $9k/mo.",
          ],
          nodes: [
            { id: "ep", label: "S3 Gateway EP", sublabel: "$0/mo (Was $14k)", kind: "router", x: 20, y: 26, status: "success", badge: "-$14k" },
            { id: "ec2", label: "Graviton + Spot + SP", sublabel: "$20k/mo (Was $38k)", kind: "server", x: 80, y: 26, status: "success", badge: "-$18k" },
            { id: "s3", label: "S3 Lifecycle", sublabel: "Glacier IR + Expire", kind: "storage", x: 20, y: 74, status: "success", badge: "-$6k" },
            { id: "ebs", label: "gp3 + Cleanup", sublabel: "Orphans Deleted", kind: "storage", x: 80, y: 74, status: "success", badge: "-$3k" },
          ],
          edges: [
            { id: "e1", from: "ep", to: "s3", label: "$0.00/GB", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Monthly Spend", value: "$33,000", tone: "good" },
            { label: "Net Savings", value: "$41k/mo (55%)", tone: "good" },
            { label: "Performance", value: "+15% (Graviton)", tone: "good" },
            { label: "Annualized", value: "$492k Saved", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Tiny-File Glacier Transitions & Cross-AZ Chatty Calls",
          description: "Transitioning millions of 10 KB files to Glacier costs more in per-object transition fees than you save; chatty cross-AZ microservices quietly pay $0.02/GB round-trip.",
          compare: {
            leftTitle: "3-Yr Reserved Instance",
            leftItems: ["Max discount (~60%)", "Locked to region/family", "Stranded if you refactor"],
            rightTitle: "1-Yr Compute Savings Plan",
            rightItems: ["~35–40% discount", "Auto-applies across EC2/Fargate/Lambda", "Safe for evolving architectures"],
          },
          nodes: [
            { id: "tiny", label: "10M Tiny Files (10KB)", sublabel: "Glacier Transition Fee", kind: "storage", x: 24, y: 50, status: "error", badge: "Negative ROI" },
            { id: "az", label: "Cross-AZ Kafka/gRPC", sublabel: "$0.01/GB Each Way", kind: "router", x: 76, y: 50, status: "warning", badge: "Hidden Egress" },
          ],
          edges: [{ id: "e1", from: "tiny", to: "az", active: false }],
          metrics: [
            { label: "Min Glacier Size", value: ">= 128 KB", tone: "good" },
            { label: "AZ Affinity", value: "Topology Aware", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Cloud FinOps Top 4 Levers",
          description: "Eliminate egress waste first, then optimize compute commitments and storage lifecycles.",
          takeaways: [
            "Always attach free S3 & DynamoDB Gateway VPC Endpoints before paying NAT Gateway data fees.",
            "Combine Graviton (ARM64), Spot for burst, and 1-year Compute Savings Plans for steady baseline.",
            "Set S3 Lifecycle policies (tier + expire + abort multipart) and clean up unattached EBS/EIPs weekly.",
          ],
          nodes: [
            { id: "net", label: "Network ($0 EP)", sublabel: "Bypass NAT", kind: "router", x: 20, y: 50, status: "success" },
            { id: "cmp", label: "Compute (SP+Spot)", sublabel: "Graviton ARM64", kind: "server", x: 50, y: 50, status: "success" },
            { id: "stg", label: "Storage (Lifecycle)", sublabel: "Tier & Expire", kind: "storage", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "net", to: "cmp", active: false },
            { id: "e2", from: "cmp", to: "stg", active: false },
          ],
          metrics: [
            { label: "Bill Reduction", value: "50–60%", tone: "good" },
            { label: "Tagging", value: "team / env / svc", tone: "good" },
            { label: "Budgets", value: "Anomaly Alerts", tone: "good" },
            { label: "Reliability", value: "Unchanged", tone: "good" },
          ],
        },
      ],
    },
  ],
};
