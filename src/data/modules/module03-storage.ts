import type { Module } from "@/types/curriculum";

export const module03Storage: Module = {
  id: "storage-databases",
  number: "03",
  title: "Cloud Storage & Databases",
  subtitle: "Object, block, and file storage internals, S3 scaling, Multi-AZ RDS, DynamoDB partitioning, and Redis caching.",
  accentColor: "#059669",
  lessons: [
    {
      slug: "object-vs-block-vs-file",
      moduleId: "storage-databases",
      number: 11,
      title: "Object (S3) vs. Block (EBS) vs. File (EFS)",
      durationMin: 7,
      difficulty: "Beginner",
      scenario: "You're designing storage for 3 workloads: a Postgres database, a shared WordPress/CMS media mount across 10 pods, and 50 TB of user uploads. Which storage service fits each?",
      youWillLearn: [
        "Why Block storage (EBS) gives sub-millisecond IOPS but attaches to a single AZ",
        "Why File storage (EFS/NFS) supports ReadWriteMany across AZs at higher latency",
        "Why Object storage (S3) offers 11 9s durability and infinite scale over HTTP",
      ],
      deepDive: {
        overview:
          "Cloud storage splits into three primitives: Block (EBS) acts like a raw local SSD attached over the network to one EC2 instance in one AZ; File (EFS) exposes a POSIX NFSv4 filesystem mountable by thousands of pods across AZs simultaneously; Object (S3) stores immutable blobs addressed by key over HTTP with 99.999999999% (11 9s) durability.",
        productionCode: {
          title: "Terraform: EBS gp3 Volume with Decoupled IOPS & Throughput",
          language: "hcl",
          code: `resource "aws_ebs_volume" "db_data" {
  availability_zone = "us-east-1a"
  size              = 500
  type              = "gp3"
  iops              = 6000
  throughput        = 400 # MB/s
  encrypted         = true
}`,
        },
        tradeoffs: [
          {
            option: "Object (S3 / GCS)",
            pros: "$0.023/GB/mo, 11 9s durability, infinite capacity, direct browser/CDN presigned URLs.",
            cons: "10–50 ms HTTP latency, not POSIX mountable for databases.",
          },
          {
            option: "Block (EBS gp3 / io2)",
            pros: "< 1 ms latency, high random IOPS for Postgres/Kafka.",
            cons: "Bound to 1 AZ and typically 1 instance; ~$0.08/GB/mo.",
          },
        ],
        pitfalls: [
          "Still using legacy `gp2` EBS volumes where IOPS is tied to disk size (3 IOPS/GB) instead of `gp3` (3,000 baseline IOPS at 20% lower cost).",
          "Putting a database on EFS — NFS network latency + locking destroys transactional throughput.",
          "Storing user uploads on EBS instead of S3, forcing manual disk resizing and preventing CDN offloading.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "3 Workloads",
          title: "Matching Storage Primitives to Access Patterns",
          description: "A database needs random 4KB writes, 10 pods need a shared POSIX folder, and users upload 50 TB of videos.",
          body: [
            "Using the wrong storage tier causes either massive over-billing or catastrophic latency. A Postgres WAL needs sub-millisecond random block writes.",
            "Meanwhile, 10 pods sharing config/CMS assets need POSIX file locking (`ReadWriteMany`), and 50 TB of videos need cheap, durable HTTP delivery.",
          ],
          nodes: [
            { id: "db", label: "Postgres DB", sublabel: "Random 4KB IOPS", kind: "database", x: 18, y: 24, status: "active" },
            { id: "pods", label: "10 App Pods", sublabel: "Shared POSIX Dir", kind: "worker", x: 18, y: 52, status: "active" },
            { id: "vid", label: "50 TB Videos", sublabel: "HTTP / CDN Delivery", kind: "client", x: 18, y: 80, status: "active" },
            { id: "ebs", label: "EBS gp3 (Block)", sublabel: "< 1ms · Single AZ", kind: "storage", x: 78, y: 24, status: "success" },
            { id: "efs", label: "EFS (File / NFS)", sublabel: "Multi-AZ · RWX", kind: "storage", x: 78, y: 52, status: "success" },
            { id: "s3", label: "S3 (Object)", sublabel: "11 9s · $0.023/GB", kind: "storage", x: 78, y: 80, status: "success" },
          ],
          edges: [
            { id: "e1", from: "db", to: "ebs", label: "NVMe Block", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "pods", to: "efs", label: "NFSv4 Mount", active: true, variant: "normal", packets: 2 },
            { id: "e3", from: "vid", to: "s3", label: "HTTP PUT/GET", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "EBS Latency", value: "< 1 ms", tone: "good" },
            { label: "EFS Sharing", value: "1,000+ Pods", tone: "good" },
            { label: "S3 Durability", value: "99.999999999%", tone: "good" },
            { label: "S3 Cost", value: "$0.023/GB", tone: "good" },
          ],
        },
        {
          id: "s2-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "EBS Single-AZ Lock-In & gp2 Burst Balance",
          description: "EBS volumes live in ONE AZ—an EKS pod rescheduled to AZ-b cannot mount an AZ-a volume, and legacy `gp2` throttles to 100 IOPS when burst credits drain.",
          compare: {
            leftTitle: "EBS gp2 (Legacy)",
            leftItems: ["3 IOPS/GB coupled to size", "Relies on 5.4M burst credits", "Drops to 100 IOPS when empty"],
            rightTitle: "EBS gp3 (Default)",
            rightItems: ["3,000 baseline IOPS at any size", "IOPS & MB/s scale independently", "20% cheaper per GB than gp2"],
          },
          nodes: [
            { id: "pod", label: "Pod (AZ-b)", sublabel: "Rescheduled", kind: "worker", x: 24, y: 50, status: "warning" },
            { id: "ebs", label: "EBS gp2 (AZ-a)", sublabel: "Cross-AZ Attach Blocked", kind: "storage", x: 76, y: 50, status: "error", badge: "AZ Mismatch" },
          ],
          edges: [{ id: "e1", from: "pod", to: "ebs", label: "Mount Failed", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "EBS Scope", value: "Single AZ", tone: "warn" },
            { label: "Always Use", value: "gp3 (-20% $)", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Cloud Storage Decision Rule",
          description: "Default to S3 for blobs, EBS gp3 for databases, and EFS only when multiple pods need shared POSIX files.",
          takeaways: [
            "Block (EBS gp3): Databases, Kafka brokers, and boot disks needing < 1 ms random I/O.",
            "File (EFS): Shared POSIX filesystems across multiple AZs/containers (`ReadWriteMany`).",
            "Object (S3): Images, backups, logs, static assets, and data lakes at $0.023/GB.",
          ],
          nodes: [
            { id: "ebs", label: "EBS (Block)", sublabel: "DBs · <1ms · $0.08/GB", kind: "storage", x: 20, y: 50, status: "success" },
            { id: "efs", label: "EFS (File)", sublabel: "Shared NFS · $0.30/GB", kind: "storage", x: 50, y: 50, status: "success" },
            { id: "s3", label: "S3 (Object)", sublabel: "Blobs · $0.023/GB", kind: "storage", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "ebs", to: "efs", active: false },
            { id: "e2", from: "efs", to: "s3", active: false },
          ],
          metrics: [
            { label: "Cheapest", value: "S3 ($0.023)", tone: "good" },
            { label: "Fastest IOPS", value: "EBS (< 1ms)", tone: "good" },
            { label: "Multi-Pod POSIX", value: "EFS", tone: "good" },
            { label: "gp2 -> gp3", value: "-20% Cost", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "s3-internals-multipart-prefix",
      moduleId: "storage-databases",
      number: 12,
      title: "S3 Internals: Multipart & Request Scaling",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "Users uploading 2 GB videos through your API server are timing out, and your analytics cluster is hitting S3 `503 Slow Down` errors. How do presigned URLs and S3 prefixes fix both?",
      youWillLearn: [
        "Why proxying large uploads through your API server wastes bandwidth and memory",
        "How Multipart Upload parallelizes 5–100 MB chunks directly from browser to S3",
        "How S3 scales to 3,500 PUT/s and 5,500 GET/s per partitioned prefix",
      ],
      deepDive: {
        overview:
          "Never proxy large file uploads through your backend API. Instead, your API returns a short-lived S3 Presigned URL so the client uploads directly to S3 using Multipart Upload (splitting a 2 GB file into 40× 50 MB parallel parts). On the read/write side, S3 automatically partitions prefixes to sustain 3,500 PUT/POST/DELETE and 5,500 GET/HEAD requests per second per prefix.",
        productionCode: {
          title: "AWS CLI: S3 Multipart Threshold & Presigned URL Generation",
          language: "bash",
          code: `# Generate a 5-minute presigned PUT URL for direct client upload
aws s3 presign s3://media-uploads-prod/2026/12/video-991.mp4 --expires-in 300`,
        },
        tradeoffs: [
          {
            option: "Direct-to-S3 Presigned Multipart Upload",
            pros: "Zero backend CPU/network bottleneck; automatic retry of failed 50 MB chunks; 5–10x faster for users.",
            cons: "Requires S3 CORS configuration and an S3 Event/SQS trigger to validate completed uploads.",
          },
          {
            option: "Backend Proxy Upload",
            pros: "Synchronous virus-scan before writing to S3.",
            cons: "Doubles egress/ingress load on ALB & pods; OOMs or times out on multi-GB files.",
          },
        ],
        pitfalls: [
          "Leaving incomplete Multipart Uploads forever — orphaned parts still incur full S3 storage charges! Always set an S3 Lifecycle rule to abort incomplete multipart uploads after 7 days.",
          "Exceeding 3,500 PUT/s or 5,500 GET/s on a single prefix without spreading keys across multiple prefixes (e.g., `hash/year/month/`).",
          "Giving presigned URLs a 7-day expiry instead of 1–5 minutes.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "API Bottleneck",
          title: "Proxying 2 GB Uploads Crushes API Pods",
          description: "Clients stream 2 GB videos through ALB -> API Pods -> S3, saturating pod memory and ALB timeouts.",
          body: [
            "Every 2 GB upload ties up an API worker for minutes, consumes double network bandwidth, and fails completely if a single TCP blip happens at 98%.",
            "Meanwhile, thousands of workers writing to a single hot S3 prefix hit `503 Slow Down`.",
          ],
          nodes: [
            { id: "client", label: "Browser", sublabel: "2 GB Video", kind: "client", x: 14, y: 50, status: "active" },
            { id: "api", label: "API Pods", sublabel: "Proxying 2 GB!", kind: "server", x: 50, y: 50, status: "error", badge: "OOM / Timeout" },
            { id: "s3", label: "S3 Bucket", sublabel: "Single Prefix", kind: "storage", x: 84, y: 50, status: "warning" },
          ],
          edges: [
            { id: "e1", from: "client", to: "api", label: "2 GB stream", active: true, variant: "bottleneck", packets: 4 },
            { id: "e2", from: "api", to: "s3", label: "2 GB re-upload", active: true, variant: "bottleneck", packets: 4 },
          ],
          metrics: [
            { label: "API Bandwidth", value: "2x Wasted", tone: "bad" },
            { label: "Upload Time", value: "4m 20s", tone: "bad" },
            { label: "Retry Unit", value: "Whole 2 GB", tone: "bad" },
            { label: "Pod Memory", value: "95%", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Presigned Multipart",
          title: "Direct Multipart Upload via Presigned URLs",
          changes: ["+ 1 KB Presigned URL", "+ 8x Parallel 50MB parts", "~ API load -99%"],
          description: "API signs a 1 KB URL; the browser uploads 50 MB chunks in parallel straight to S3.",
          body: [
            "The browser calls `POST /uploads/init` (1 KB). Your API returns presigned URLs for 40× 50 MB parts.",
            "The browser uploads 8 parts concurrently straight to S3's edge. If part #17 drops, only that 50 MB part retries. S3 emits an `ObjectCreated` event to SQS when complete.",
          ],
          nodes: [
            { id: "client", label: "Browser", sublabel: "40× 50 MB Parts", kind: "client", x: 16, y: 50, status: "active" },
            { id: "api", label: "API Pods", sublabel: "Sign URL only (1 KB)", kind: "server", x: 50, y: 24, status: "success", badge: "CPU 2%" },
            { id: "s3", label: "S3 Bucket", sublabel: "8x Parallel PUT", kind: "storage", x: 84, y: 50, status: "success", badge: "Direct" },
          ],
          edges: [
            { id: "e1", from: "client", to: "api", label: "Get URL (1KB)", active: true, variant: "normal", packets: 1 },
            { id: "e2", from: "client", to: "s3", label: "Parallel Multipart", active: true, variant: "fast", packets: 4 },
          ],
          metrics: [
            { label: "API Bandwidth", value: "~1 KB", tone: "good" },
            { label: "Upload Time", value: "34 s (7.6x)", tone: "good" },
            { label: "Prefix Limit", value: "3.5k PUT / 5.5k GET", tone: "neutral" },
            { label: "Lifecycle Rule", value: "Abort 7d", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Orphaned Multipart Uploads Silently Drain Budget",
          description: "If a user closes their browser at 80% of a 5 GB multipart upload, those 4 GB of parts sit in S3 hidden from `aws s3 ls`—and bill full Standard rates forever.",
          compare: {
            leftTitle: "No Abort Lifecycle Rule",
            leftItems: ["Failed uploads stay invisible", "Billed $0.023/GB/mo forever", "Can grow to TBs of zombie parts"],
            rightTitle: "AbortIncompleteMultipartUpload",
            rightItems: ["Lifecycle rule cleans after 7 days", "$0 cost for aborted uploads", "Zero app code required"],
          },
          nodes: [
            { id: "cli", label: "Browser Closed", sublabel: "80% Uploaded (4 GB)", kind: "client", x: 24, y: 50, status: "warning" },
            { id: "s3", label: "S3 Hidden Parts", sublabel: "Invisible to `ls` · Billed!", kind: "storage", x: 76, y: 50, status: "error", badge: "Zombie GBs" },
          ],
          edges: [{ id: "e1", from: "cli", to: "s3", label: "Never Completed", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Fix", value: "Abort after 7d", tone: "good" },
            { label: "Visibility", value: "Storage Lens", tone: "neutral" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "S3 Scaling & Upload Rules",
          description: "Offload bytes to Presigned Multipart Uploads and clean up aborted parts.",
          takeaways: [
            "Never proxy large uploads/downloads through app servers — use short-lived Presigned URLs.",
            "Use Multipart Upload for files > 100 MB to parallelize chunks and isolate retries.",
            "Add an S3 Lifecycle rule to abort incomplete multipart uploads after 7 days.",
          ],
          nodes: [
            { id: "c", label: "Client", sublabel: "Multipart", kind: "client", x: 20, y: 50, status: "success" },
            { id: "s3", label: "S3", sublabel: "5.5k GET/s/prefix", kind: "storage", x: 52, y: 50, status: "success" },
            { id: "sqs", label: "SQS Event", sublabel: "Post-process", kind: "queue", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "c", to: "s3", label: "Direct PUT", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "s3", to: "sqs", label: "ObjectCreated", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "API Load", value: "Near Zero", tone: "good" },
            { label: "Consistency", value: "Strong Read/Write", tone: "good" },
            { label: "Throughput", value: "Multi-Prefix", tone: "good" },
            { label: "Orphan Parts", value: "Auto-Aborted", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "managed-rds-read-replicas",
      moduleId: "storage-databases",
      number: 13,
      title: "Managed RDS, Multi-AZ & Read Replicas",
      durationMin: 8,
      difficulty: "Intermediate",
      scenario: "Your primary Postgres RDS instance is at 90% CPU from heavy analytics/read queries, and last month's AZ outage caused 20 minutes of downtime. How do Multi-AZ and Read Replicas solve different problems?",
      youWillLearn: [
        "Why Multi-AZ Standby uses synchronous replication for HA (and cannot serve reads)",
        "Why Read Replicas use asynchronous replication to scale reads (with replica lag)",
        "How automatic DNS failover promotes a Multi-AZ standby in ~60 seconds",
      ],
      deepDive: {
        overview:
          "Engineers often confuse Multi-AZ with Read Replicas. Multi-AZ maintains a synchronous physical standby in another AZ solely for High Availability and automatic failover—you cannot run `SELECT` queries against it. Read Replicas use asynchronous WAL streaming to offload read traffic, and can have milliseconds to seconds of replication lag.",
        productionCode: {
          title: "Terraform: RDS Postgres with Multi-AZ + Read Replica",
          language: "hcl",
          code: `resource "aws_db_instance" "primary" {
  identifier     = "orders-prod"
  engine         = "postgres"
  instance_class = "db.r6g.xlarge"
  multi_az       = true
  storage_type   = "gp3"
}

resource "aws_db_instance" "read_replica" {
  identifier          = "orders-prod-ro"
  replicate_source_db = aws_db_instance.primary.identifier
  instance_class      = "db.r6g.large"
}`,
        },
        tradeoffs: [
          {
            option: "Multi-AZ Standby (Synchronous)",
            pros: "Zero data loss (RPO = 0) on AZ failure; automatic ~60s DNS failover.",
            cons: "Slightly higher write commit latency; standby sits idle for reads (2x instance cost).",
          },
          {
            option: "Read Replicas (Asynchronous)",
            pros: "Scales read-heavy workloads horizontally; can be placed cross-region for DR.",
            cons: "Replication lag means read-your-own-writes consistency isn't guaranteed.",
          },
        ],
        pitfalls: [
          "Routing read-after-write flows (e.g., user updates profile -> immediately reloads page) to an async Read Replica, showing stale data.",
          "Assuming a Read Replica gives automatic failover — unlike Multi-AZ, Read Replicas require manual promotion (or Aurora cluster failover).",
          "Hardcoding the primary's IP instead of the RDS DNS endpoint, breaking automatic Multi-AZ failover.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Single Primary",
          title: "Reads & Writes Overload One Primary",
          description: "All writes and heavy reporting `SELECT`s hit one primary in AZ-a. CPU hits 92% and an AZ outage would take the app down.",
          body: [
            "Every checkout write and every dashboard `SELECT` hits the same primary RDS instance in `us-east-1a`.",
            "CPU is pinned at 92%, and if `us-east-1a` has a power or network issue, there is no synchronous standby to take over.",
          ],
          nodes: [
            { id: "app", label: "App Pods", sublabel: "Writes + Heavy Reads", kind: "server", x: 18, y: 50, status: "active" },
            { id: "pri", label: "RDS Primary (AZ-a)", sublabel: "CPU 92% · Single AZ", kind: "database", x: 76, y: 50, status: "error", badge: "SPOF" },
          ],
          edges: [
            { id: "e1", from: "app", to: "pri", label: "100% RW Traffic", active: true, variant: "bottleneck", packets: 4 },
          ],
          metrics: [
            { label: "Primary CPU", value: "92%", tone: "bad" },
            { label: "AZ Resilience", value: "None (SPOF)", tone: "bad" },
            { label: "RPO on Outage", value: "Minutes", tone: "bad" },
            { label: "Read Scaling", value: "Vertical Only", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Multi-AZ + Replica",
          title: "Sync Standby for HA + Async Replica for Reads",
          changes: ["+ Sync Multi-AZ Standby", "+ Async Read Replica", "~ Primary CPU 92% -> 28%"],
          description: "Multi-AZ mirrors writes synchronously to AZ-b for HA; an async Read Replica absorbs 80% of `SELECT` queries.",
          body: [
            "Enabling `multi_az = true` provisions a synchronous standby in `us-east-1b`. Every commit is written to both AZs before returning `OK` (RPO = 0).",
            "Adding a Read Replica in `us-east-1c` offloads reporting and catalog reads asynchronously, dropping Primary CPU from 92% to 28%.",
          ],
          nodes: [
            { id: "app", label: "App Pods", sublabel: "RW / RO Split", kind: "server", x: 16, y: 50, status: "active" },
            { id: "pri", label: "RDS Primary (AZ-a)", sublabel: "Writes + Critical Reads", kind: "database", x: 54, y: 26, status: "success", badge: "CPU 28%" },
            { id: "stby", label: "Sync Standby (AZ-b)", sublabel: "RPO=0 · No Reads", kind: "database", x: 86, y: 26, status: "active", badge: "HA Standby" },
            { id: "rep", label: "Read Replica (AZ-c)", sublabel: "Async · 15ms Lag", kind: "database", x: 54, y: 76, status: "success", badge: "80% Reads" },
          ],
          edges: [
            { id: "e1", from: "app", to: "pri", label: "Writes", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "pri", to: "stby", label: "Sync WAL", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "pri", to: "rep", label: "Async WAL", active: true, variant: "dashed", packets: 1 },
            { id: "e4", from: "app", to: "rep", label: "Read-only", active: true, variant: "normal", packets: 3 },
          ],
          metrics: [
            { label: "Primary CPU", value: "28%", tone: "good" },
            { label: "Failover RPO", value: "0 (Sync)", tone: "good" },
            { label: "Failover RTO", value: "~60 s", tone: "good" },
            { label: "Replica Lag", value: "~15 ms", tone: "neutral" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Read-Your-Own-Writes Bug on Async Replicas",
          description: "A user updates their email on Primary, immediately redirects to `/profile`, and reads from an async Read Replica—seeing the old email due to 50ms WAL lag.",
          compare: {
            leftTitle: "Multi-AZ Standby",
            leftItems: ["Synchronous physical replication", "RPO = 0, ~60s DNS failover", "Cannot serve SELECT traffic"],
            rightTitle: "Async Read Replica",
            rightItems: ["Asynchronous WAL streaming", "10–200ms replication lag", "Route stale-tolerant reads only"],
          },
          nodes: [
            { id: "u", label: "User", sublabel: "UPDATE then SELECT", kind: "client", x: 18, y: 50, status: "active" },
            { id: "pri", label: "Primary", sublabel: "New Email Committed", kind: "database", x: 54, y: 26, status: "success" },
            { id: "rep", label: "Read Replica", sublabel: "50ms Behind -> Old Email!", kind: "database", x: 54, y: 74, status: "warning", badge: "Stale Read" },
          ],
          edges: [
            { id: "e1", from: "u", to: "pri", label: "1. Write", active: true, variant: "fast", packets: 1 },
            { id: "e2", from: "u", to: "rep", label: "2. Read (Stale!)", active: true, variant: "bottleneck", packets: 2 },
          ],
          metrics: [
            { label: "Post-Write Window", value: "Pin to Primary (2s)", tone: "good" },
            { label: "Hardcoded IP", value: "Breaks Failover", tone: "bad" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Multi-AZ vs. Read Replicas",
          description: "Use Multi-AZ for availability and Read Replicas for read scalability.",
          takeaways: [
            "Multi-AZ = Synchronous HA standby (RPO = 0, automatic DNS failover, not readable).",
            "Read Replica = Asynchronous read scaling (eventual consistency, manual promotion).",
            "Always route read-after-write queries to the primary, and connect via RDS DNS endpoints.",
          ],
          nodes: [
            { id: "ma", label: "Multi-AZ", sublabel: "Sync HA · RPO=0", kind: "database", x: 30, y: 50, status: "success" },
            { id: "rr", label: "Read Replica", sublabel: "Async Read Scale", kind: "database", x: 70, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "ma", to: "rr", active: false },
          ],
          metrics: [
            { label: "HA Pattern", value: "Multi-AZ", tone: "good" },
            { label: "Read Scale", value: "Replicas", tone: "good" },
            { label: "Aurora Bonus", value: "Shared Storage", tone: "neutral" },
            { label: "DNS TTL", value: "Low (RDS)", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "distributed-nosql-partitioning",
      moduleId: "storage-databases",
      number: 14,
      title: "DynamoDB / NoSQL Partition Keys & Hot Shards",
      durationMin: 8,
      difficulty: "Intermediate",
      scenario: "Your DynamoDB table is provisioned for 10,000 WCU, yet writes are getting `ProvisionedThroughputExceededException` at only 1,500 WCU. Why is a hot partition throttling you?",
      youWillLearn: [
        "How DynamoDB hashes the Partition Key to route items across physical 1,000 WCU / 3,000 RCU partitions",
        "Why low-cardinality keys (like `status=PENDING` or `date=2026-12-17`) create hot shards",
        "How composite keys and write sharding (`key#0..9`) spread load evenly",
      ],
      deepDive: {
        overview:
          "Distributed NoSQL databases like DynamoDB scale horizontally by hashing your Partition Key (`PK`) to a physical storage partition. Each physical partition has a hard ceiling of 1,000 WCU and 3,000 RCU. If 80% of traffic targets a single `PK` (e.g., `tenant=free_tier` or `date=today`), that single partition throttles at 1,000 WCU even if the rest of the table is idle.",
        productionCode: {
          title: "Write Sharding Pattern for High-Velocity Partition Keys",
          language: "typescript",
          code: `// Instead of PK = "2026-12-17" (1 hot partition = max 1,000 WCU)
// Append a random suffix 0..9 to spread across 10 partitions (10,000 WCU)
const shard = Math.floor(Math.random() * 10);
const pk = \`EVENT#\${isoDate}#\${shard}\`;`,
        },
        tradeoffs: [
          {
            option: "High-Cardinality PK (e.g. `USER#<uuid>`)",
            pros: "Naturally uniform distribution across all partitions; zero write sharding needed.",
            cons: "Cannot query across all users without a GSI or Scatter-Gather.",
          },
          {
            option: "Write Sharding (`KEY#<0..N>`)",
            pros: "Eliminates hot-partition throttling on celebrity/date keys.",
            cons: "Readers must query all N shards in parallel and merge results.",
          },
        ],
        pitfalls: [
          "Using `date` or `boolean` as a Partition Key or GSI Partition Key — every write in a day hits one partition.",
          "Using `Scan` instead of `Query` in production — scans read every partition and burn RCU.",
          "Forgetting that GSIs also have their own partition keys and can throttle independently, causing backpressure on the base table.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Hot Partition",
          title: "Throttled at 1,500 WCU Out of 10,000",
          description: "Using `PK = date` sends all 1,500 writes/sec to Partition-1, hitting its 1,000 WCU physical cap.",
          body: [
            "Your table has 10 physical partitions (10,000 WCU total). However, you chose `PK = '2026-12-17'`.",
            "Every single write hashes to Partition-1. At 1,500 writes/sec, Partition-1 hits its 1,000 WCU ceiling and drops 500 writes/sec while Partitions 2–10 sit at 0%!",
          ],
          nodes: [
            { id: "app", label: "1,500 Writes/s", sublabel: "PK = 2026-12-17", kind: "server", x: 16, y: 50, status: "active" },
            { id: "p1", label: "Partition 1", sublabel: "Max 1,000 WCU", kind: "database", x: 64, y: 24, status: "error", badge: "Throttling!" },
            { id: "p2", label: "Partitions 2–10", sublabel: "9,000 WCU Idle", kind: "database", x: 64, y: 74, status: "idle", badge: "0% Used" },
          ],
          edges: [
            { id: "e1", from: "app", to: "p1", label: "1,500 WCU", active: true, variant: "error", packets: 4 },
            { id: "e2", from: "app", to: "p2", active: false },
          ],
          metrics: [
            { label: "Table WCU", value: "10,000", tone: "neutral" },
            { label: "Partition 1", value: "1,500 / 1,000", tone: "bad" },
            { label: "Throttled", value: "33% Drops", tone: "bad" },
            { label: "Partitions 2–10", value: "Idle", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Write Sharding",
          title: "Shard the Key Across 10 Partitions",
          changes: ["+ PK = date#<0..9>", "+ 150 WCU / partition", "~ 0% throttling"],
          description: "Appending a `#0..9` shard suffix distributes 1,500 WCU evenly as 150 WCU across 10 partitions.",
          body: [
            "By changing the Partition Key to `2026-12-17#<0..9>` (or using a high-cardinality `user_id`), the hash function spreads writes across all 10 physical partitions.",
            "Each partition now handles just 150 WCU—well below its 1,000 WCU limit—with room to scale to 10,000 WCU.",
          ],
          nodes: [
            { id: "app", label: "1,500 Writes/s", sublabel: "PK = date#<0..9>", kind: "server", x: 16, y: 50, status: "success" },
            { id: "p1", label: "Partition 1", sublabel: "150 / 1,000 WCU", kind: "database", x: 64, y: 24, status: "success", badge: "15% Load" },
            { id: "p2", label: "Partitions 2–10", sublabel: "150 WCU Each", kind: "database", x: 64, y: 74, status: "success", badge: "15% Load" },
          ],
          edges: [
            { id: "e1", from: "app", to: "p1", label: "150 WCU", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "app", to: "p2", label: "1,350 WCU", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "Per-Partition", value: "150 WCU", tone: "good" },
            { label: "Throttled", value: "0%", tone: "good" },
            { label: "Headroom", value: "6.6x", tone: "good" },
            { label: "Latency", value: "3 ms", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "GSI Backpressure Throttles the Base Table",
          description: "Even if your base table has plenty of WCU, an under-provisioned Global Secondary Index (GSI) fills its replication buffer and throttles writes on the base table.",
          compare: {
            leftTitle: "Query (Targeted)",
            leftItems: ["Hashes PK -> reads 1 partition", "O(1) partition lookup", "Predictable RCU cost"],
            rightTitle: "Scan (Full Table)",
            rightItems: ["Reads every partition in table", "Burns massive RCU & triggers throttles", "Never use in hot request paths"],
          },
          nodes: [
            { id: "base", label: "Base Table", sublabel: "Has WCU Headroom", kind: "database", x: 24, y: 50, status: "warning" },
            { id: "gsi", label: "Under-Sized GSI", sublabel: "Buffer Full -> Backpressure!", kind: "alert", x: 76, y: 50, status: "error", badge: "Throttles Base" },
          ],
          edges: [{ id: "e1", from: "base", to: "gsi", label: "Async Replicate", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "GSI Rule", value: "Size >= Base WCU", tone: "good" },
            { label: "Access", value: "Query Only", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "NoSQL Partition Key Rules",
          description: "Design partition keys for high cardinality and uniform access.",
          takeaways: [
            "Every DynamoDB physical partition caps at 1,000 WCU and 3,000 RCU.",
            "Choose high-cardinality Partition Keys (`user_id`, `order_id`) to spread load naturally.",
            "For inherently skewed keys (celebrities, dates), use write sharding (`key#0..N`).",
          ],
          nodes: [
            { id: "pk", label: "High-Cardinality PK", sublabel: "Uniform Hash", kind: "router", x: 28, y: 50, status: "success" },
            { id: "parts", label: "N Partitions", sublabel: "1k WCU / 3k RCU each", kind: "database", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "pk", to: "parts", label: "Even spread", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "Hot Shards", value: "Eliminated", tone: "good" },
            { label: "Scan vs Query", value: "Always Query", tone: "good" },
            { label: "GSI Check", value: "High Card.", tone: "good" },
            { label: "p99", value: "< 5 ms", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "caching-redis-clusters",
      moduleId: "storage-databases",
      number: 15,
      title: "ElastiCache / Redis Clusters & Eviction",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "At midnight, 50,000 cached user profiles expire at the exact same second. Your Redis hit rate drops and Postgres falls over from a cache stampede. How do you prevent it?",
      youWillLearn: [
        "How Cache-Aside works and why synchronized TTLs cause thundering herds",
        "How TTL Jitter and Singleflight / Mutex locking stop cache stampedes",
        "Why `allkeys-lru` vs `volatile-lru` eviction policy matters when RAM fills up",
      ],
      deepDive: {
        overview:
          "In-memory Redis clusters serve reads in < 1 ms, protecting relational databases. However, if you populate keys with a fixed `TTL = 3600` during a batch job, they all expire together—causing a Cache Stampede where thousands of pods miss simultaneously and slam Postgres. Adding random TTL jitter (±10%) and `allkeys-lru` eviction keeps both Redis and Postgres stable.",
        productionCode: {
          title: "Cache-Aside with TTL Jitter (TypeScript)",
          language: "typescript",
          code: `const baseTtl = 3600;
const jitter = Math.floor(Math.random() * 360); // 0..10% jitter
await redis.set(\`user:\${userId}\`, JSON.stringify(user), "EX", baseTtl + jitter);`,
        },
        tradeoffs: [
          {
            option: "allkeys-lru Eviction",
            pros: "Never fails writes with OOM when memory fills; evicts least-recently-used keys.",
            cons: "Can evict keys even if they had no TTL.",
          },
          {
            option: "noeviction (Default in some setups)",
            pros: "Guarantees cached data is never silently dropped.",
            cons: "Returns `OOM command not allowed` errors on every SET once RAM hits 100%.",
          },
        ],
        pitfalls: [
          "Leaving Redis `maxmemory-policy` at `noeviction` for a cache — writes crash as soon as RAM fills.",
          "Not caching negative results (e.g., `user:999 -> null` for 60s), allowing bots to bypass cache and hammer Postgres (cache penetration).",
          "Using `KEYS *` in production Redis — blocks the single-threaded event loop; use `SCAN` instead.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Cache Stampede",
          title: "Synchronized TTL Expiry Slams Postgres",
          description: "50,000 keys expire at 00:00:00. Thousands of pods miss Redis simultaneously and query Postgres.",
          body: [
            "All 50,000 keys were warmed with `EX 3600` at 23:00:00. At midnight, they all vanish together.",
            "Every incoming request misses Redis and hits Postgres at once, spiking DB CPU to 100%.",
          ],
          nodes: [
            { id: "app", label: "App Pods", sublabel: "50k Misses/sec", kind: "server", x: 16, y: 50, status: "active" },
            { id: "redis", label: "Redis Cluster", sublabel: "0% Hit (Expired!)", kind: "cache", x: 50, y: 50, status: "warning", badge: "All Expired" },
            { id: "db", label: "RDS Postgres", sublabel: "Stampede Hit!", kind: "database", x: 84, y: 50, status: "error", badge: "CPU 100%" },
          ],
          edges: [
            { id: "e1", from: "app", to: "redis", label: "Miss", active: true, variant: "bottleneck", packets: 3 },
            { id: "e2", from: "app", to: "db", label: "50k queries/s", active: true, variant: "error", packets: 4 },
          ],
          metrics: [
            { label: "Redis Hit Rate", value: "0%", tone: "bad" },
            { label: "DB Queries/s", value: "50,000", tone: "bad" },
            { label: "DB CPU", value: "100%", tone: "bad" },
            { label: "p99 Latency", value: "3,200 ms", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Jitter + LRU",
          title: "TTL Jitter + Singleflight + allkeys-lru",
          changes: ["+ TTL ±10% Jitter", "+ Singleflight Lock", "+ allkeys-lru policy"],
          description: "Expirations spread smoothly over 6 minutes, and concurrent misses for the same key coalesce into 1 DB query.",
          body: [
            "Adding ±10% random jitter spreads those 50,000 expirations evenly across 360 seconds (~138/sec instead of 50,000/sec).",
            "For hot keys, a singleflight/mutex lock ensures only 1 pod queries Postgres while others wait 5ms or read stale data.",
          ],
          nodes: [
            { id: "app", label: "App Pods", sublabel: "Singleflight", kind: "server", x: 16, y: 50, status: "success" },
            { id: "redis", label: "Redis Cluster", sublabel: "97% Hit · allkeys-lru", kind: "cache", x: 50, y: 50, status: "success", badge: "97% CHR" },
            { id: "db", label: "RDS Postgres", sublabel: "140 QPS Steady", kind: "database", x: 84, y: 50, status: "success", badge: "CPU 12%" },
          ],
          edges: [
            { id: "e1", from: "app", to: "redis", label: "97% Hit (<1ms)", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "app", to: "db", label: "140 QPS", active: true, variant: "normal", packets: 1 },
          ],
          metrics: [
            { label: "Redis Hit Rate", value: "97%", tone: "good" },
            { label: "DB Queries/s", value: "140", tone: "good" },
            { label: "DB CPU", value: "12%", tone: "good" },
            { label: "p99 Latency", value: "2 ms", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "`KEYS *` Freezes Single-Threaded Redis & Cache Penetration",
          description: "Redis runs commands on a single thread—one `KEYS *` scan over 10M keys blocks all reads for seconds, and uncached 404s let bots punch straight through to Postgres.",
          compare: {
            leftTitle: "noeviction (Dangerous)",
            leftItems: ["Fails all SETs once RAM hits 100%", "Breaks login/session writes", "Only for strict queues"],
            rightTitle: "allkeys-lru (Cache Default)",
            rightItems: ["Evicts coldest keys automatically", "Writes always succeed", "Zero OOM crashes"],
          },
          nodes: [
            { id: "cmd", label: "KEYS * / Bot 404s", sublabel: "Blocks Event Loop", kind: "alert", x: 24, y: 50, status: "error", badge: "Blocked 4s" },
            { id: "red", label: "Redis Main Thread", sublabel: "Single-Threaded", kind: "cache", x: 76, y: 50, status: "error" },
          ],
          edges: [{ id: "e1", from: "cmd", to: "red", label: "10M Key Scan", active: true, variant: "error", packets: 3 }],
          metrics: [
            { label: "Use Instead", value: "SCAN (Cursor)", tone: "good" },
            { label: "Null Cache", value: "60s TTL for 404s", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Redis Production Guardrails",
          description: "Spread expirations with jitter, set `allkeys-lru`, and never run `KEYS *`.",
          takeaways: [
            "Always add random jitter (±10–20%) to TTLs to prevent synchronized cache stampedes.",
            "Set `maxmemory-policy allkeys-lru` for caches so Redis evicts old keys instead of throwing OOM errors.",
            "Cache negative lookups briefly (30–60s) to block cache penetration attacks.",
          ],
          nodes: [
            { id: "r", label: "Redis Cluster", sublabel: "Jitter + LRU", kind: "cache", x: 30, y: 50, status: "success" },
            { id: "d", label: "Database", sublabel: "Protected", kind: "database", x: 70, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "r", to: "d", label: "3% Misses", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "Eviction", value: "allkeys-lru", tone: "good" },
            { label: "Stampede", value: "Prevented", tone: "good" },
            { label: "Read Latency", value: "< 1 ms", tone: "good" },
            { label: "Blocking Cmds", value: "Avoid KEYS *", tone: "warn" },
          ],
        },
      ],
    },
  ],
};
