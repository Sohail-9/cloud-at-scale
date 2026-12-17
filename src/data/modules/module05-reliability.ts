import type { Module } from "@/types/curriculum";

export const module05Reliability: Module = {
  id: "iac-reliability",
  number: "05",
  title: "IaC, CI/CD & Reliability",
  subtitle: "Terraform state locking & blast radius, Blue/Green & Canary rollouts, and Golden Signals/SLOs.",
  accentColor: "#e11d48",
  lessons: [
    {
      slug: "terraform-state-drift",
      moduleId: "iac-reliability",
      number: 20,
      title: "Terraform State, Locking & Drift Detection",
      durationMin: 7,
      difficulty: "Beginner",
      scenario: "Two engineers run `terraform apply` at the same time from their laptops, corrupting state and accidentally destroying a production RDS instance. How do remote state locking and isolated state files prevent this?",
      youWillLearn: [
        "Why Terraform stores a state file (`terraform.tfstate`) mapping HCL to real cloud IDs",
        "How S3 + Lockfile/DynamoDB state locking prevents concurrent corrupting applies",
        "Why splitting state per environment/layer shrinks blast radius",
      ],
      deepDive: {
        overview:
          "Terraform compares your HCL code against `terraform.tfstate` and the live cloud API to compute a diff. If two engineers run `apply` concurrently against local or unlocked state, they overwrite each other's state—causing orphaned resources or accidental deletions. Remote S3 backend with locking + CI-only applies + small blast-radius state files (network, data, app) eliminates this.",
        productionCode: {
          title: "Terraform Remote S3 Backend with Native State Locking",
          language: "hcl",
          code: `terraform {
  backend "s3" {
    bucket       = "cloudscale-tfstate-prod"
    key          = "network/vpc/terraform.tfstate"
    region       = "us-east-1"
    encrypt      = true
    use_lockfile = true
  }
}`,
        },
        tradeoffs: [
          {
            option: "Split State by Layer (Network / Data / App)",
            pros: "A bad app apply cannot touch your VPC or RDS; `terraform plan` runs in 5 seconds instead of 5 minutes.",
            cons: "Requires `terraform_remote_state` or SSM/outputs to pass VPC/subnet IDs across layers.",
          },
          {
            option: "Monolithic Single State File",
            pros: "Everything in one graph, no cross-state references.",
            cons: "Slow plans, locks entire company's infra on every PR, huge blast radius.",
          },
        ],
        pitfalls: [
          "Running `terraform apply` from laptops instead of CI/CD (Atlantis / GitHub Actions with PR plan review).",
          "Making manual 'ClickOps' hotfixes in the AWS Console without backporting to HCL — causes silent drift that gets overwritten on the next apply.",
          "Deleting `terraform.tfstate` or forgetting S3 versioning on the state bucket.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "State Race",
          title: "Concurrent Local Applies Corrupt State",
          description: "Alice and Bob both run `terraform apply` simultaneously on a monolithic state file with no locking.",
          body: [
            "Alice adds a security group rule; Bob updates an EKS node group. Both read the same stale state and write back conflicting versions.",
            "Worse, a careless change in the monolithic state triggers a force-replacement on `aws_db_instance`—wiping production.",
          ],
          nodes: [
            { id: "alice", label: "Alice Laptop", sublabel: "apply (stale state)", kind: "client", x: 18, y: 26, status: "warning" },
            { id: "bob", label: "Bob Laptop", sublabel: "apply (concurrent!)", kind: "client", x: 18, y: 74, status: "warning" },
            { id: "state", label: "Monolith State", sublabel: "No Lock · Corrupted", kind: "storage", x: 54, y: 50, status: "error", badge: "Race!" },
            { id: "prod", label: "Prod Infra", sublabel: "Accidental Destroy", kind: "database", x: 86, y: 50, status: "error" },
          ],
          edges: [
            { id: "e1", from: "alice", to: "state", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "bob", to: "state", active: true, variant: "error", packets: 2 },
            { id: "e3", from: "state", to: "prod", label: "Force Replace!", active: true, variant: "error", packets: 2 },
          ],
          metrics: [
            { label: "State Lock", value: "None", tone: "bad" },
            { label: "Blast Radius", value: "100% Infra", tone: "bad" },
            { label: "Plan Review", value: "Skipped", tone: "bad" },
            { label: "ClickOps Drift", value: "High", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Locked CI + Layers",
          title: "S3 State Locking + CI Plan + Layered Blast Radius",
          changes: ["+ S3 + Lockfile", "+ CI-only PR Plan", "+ Network/Data/App split"],
          description: "PRs run `terraform plan` in CI; merges acquire an S3 lock and apply only the targeted `app/` state.",
          body: [
            "Laptop applies are disabled. Every PR runs `terraform plan` in GitHub Actions and posts the exact diff for peer review.",
            "On merge, CI acquires the S3 lock (`use_lockfile = true`) so no two applies can overlap, and `prevent_destroy = true` protects stateful RDS/S3 resources.",
          ],
          nodes: [
            { id: "ci", label: "CI/CD Runner", sublabel: "PR Plan -> Merge Apply", kind: "worker", x: 18, y: 50, status: "success" },
            { id: "lock", label: "S3 + Lockfile", sublabel: "Versioned · Encrypted", kind: "storage", x: 54, y: 50, status: "success", badge: "Locked" },
            { id: "app", label: "App State Only", sublabel: "RDS Isolated", kind: "server", x: 86, y: 50, status: "success", badge: "Safe" },
          ],
          edges: [
            { id: "e1", from: "ci", to: "lock", label: "Acquire Lock", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "lock", to: "app", label: "Scoped Apply", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "State Lock", value: "Enforced", tone: "good" },
            { label: "Blast Radius", value: "1 Layer", tone: "good" },
            { label: "Plan Time", value: "6 sec", tone: "good" },
            { label: "State Backup", value: "S3 Versioned", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "ClickOps Drift & `terraform import` Pain",
          description: "A 2 AM console hotfix creates silent drift—the next CI `terraform apply` reverts it unless you import or backport the change into HCL immediately.",
          compare: {
            leftTitle: "Console Hotfix (ClickOps)",
            leftItems: ["Fast at 2 AM", "Invisible to Git & state", "Overwritten on next PR merge"],
            rightTitle: "Layered GitOps PR",
            rightItems: ["Audited diff via PR plan", "5-second plan on split state", "Zero surprise regressions"],
          },
          nodes: [
            { id: "ops", label: "2 AM Console Fix", sublabel: "SG Port Opened", kind: "alert", x: 24, y: 50, status: "warning" },
            { id: "ci", label: "Next CI Apply", sublabel: "Reverts Hotfix!", kind: "worker", x: 76, y: 50, status: "error", badge: "Drift Wiped" },
          ],
          edges: [{ id: "e1", from: "ops", to: "ci", label: "Not in HCL", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Drift Detection", value: "Nightly Plan", tone: "good" },
            { label: "Prod Hotfix", value: "Via PR Only", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Terraform Production Standards",
          description: "Lock remote state, split by blast radius, and run scheduled drift detection.",
          takeaways: [
            "Always store state in encrypted, versioned S3 with locking enabled.",
            "Split state by lifecycle & blast radius: `network/`, `data/`, `compute/`, `app/`.",
            "Run `terraform apply` exclusively from CI/CD and run nightly `plan` jobs to catch ClickOps drift.",
          ],
          nodes: [
            { id: "net", label: "network.tfstate", sublabel: "Rarely Changes", kind: "router", x: 20, y: 50, status: "success" },
            { id: "dat", label: "data.tfstate", sublabel: "prevent_destroy", kind: "database", x: 50, y: 50, status: "success" },
            { id: "app", label: "app.tfstate", sublabel: "Daily Deploys", kind: "server", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "net", to: "dat", active: false },
            { id: "e2", from: "dat", to: "app", active: false },
          ],
          metrics: [
            { label: "Concurrent Apply", value: "Blocked", tone: "good" },
            { label: "Drift Check", value: "Nightly Plan", tone: "good" },
            { label: "DB Protection", value: "prevent_destroy", tone: "good" },
            { label: "Audit", value: "Git PR History", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "blue-green-canary-rollouts",
      moduleId: "iac-reliability",
      number: 21,
      title: "Blue/Green & Canary Deployments",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "A buggy release slips past unit tests and starts returning 500 errors. With an all-at-once rolling deploy, 100% of users are impacted for 12 minutes. How do Canary rollouts limit blast radius to 5%?",
      youWillLearn: [
        "How Blue/Green swaps 100% of traffic between two full environments for instant rollback",
        "How Canary rollouts shift 5% -> 25% -> 100% while watching 5xx & p99 metrics",
        "How Argo Rollouts / ALB weighted target groups automate rollback in seconds",
      ],
      deepDive: {
        overview:
          "Standard rolling updates replace pods one by one, mixing old and new versions and making rollback slow (you have to re-deploy the old image). Blue/Green runs two identical environments and flips the load balancer weight 100%->0% in 1 second. Canary shifts 5% of traffic to the new version, checks Prometheus/CloudWatch error rates for 5 minutes, and automatically aborts if 5xx > 1%.",
        productionCode: {
          title: "Argo Rollouts: Automated Canary Steps with Analysis",
          language: "yaml",
          code: `strategy:
  canary:
    steps:
      - setWeight: 5
      - pause: { duration: 3m }
      - setWeight: 25
      - pause: { duration: 5m }
      - setWeight: 100`,
        },
        tradeoffs: [
          {
            option: "Canary Rollout (5% -> 25% -> 100%)",
            pros: "Limits bug blast radius to 5% of users; doesn't require 2x permanent compute capacity.",
            cons: "Requires automated SLO/error-rate metrics and backward-compatible DB schemas.",
          },
          {
            option: "Blue/Green Deployment",
            pros: "Zero mixed versions; instant 1-second rollback by flipping LB weight back to Blue.",
            cons: "Requires 2x compute capacity during the deploy window.",
          },
        ],
        pitfalls: [
          "Running destructive DB migrations (`DROP COLUMN`) before the canary/rollback window closes — old Blue pods will crash on rollback!",
          "Shipping canary traffic without automated metric gates (if nobody watches the dashboard, 5% still turns into 100%).",
          "Forgetting sticky sessions or schema compatibility when Blue and Green share the same database.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Bad Release",
          title: "All-at-Once Deploy Impacts 100% of Users",
          description: "A rolling deploy replaces all 20 pods with v2.4, which has a nil-pointer bug on checkout.",
          body: [
            "Unit tests passed, but v2.4 crashes when a coupon code is empty. Within 4 minutes, all 20 pods are running v2.4.",
            "100% of checkout requests fail with 500s while engineers scramble to revert and wait for a new build.",
          ],
          nodes: [
            { id: "alb", label: "ALB", sublabel: "100% -> v2.4", kind: "router", x: 18, y: 50, status: "active" },
            { id: "v24", label: "20 Pods (v2.4)", sublabel: "500 Error Bug!", kind: "worker", x: 76, y: 50, status: "error", badge: "100% Down" },
          ],
          edges: [
            { id: "e1", from: "alb", to: "v24", label: "100% Traffic", active: true, variant: "error", packets: 4 },
          ],
          metrics: [
            { label: "Blast Radius", value: "100% Users", tone: "bad" },
            { label: "5xx Rate", value: "42%", tone: "bad" },
            { label: "Rollback Time", value: "12 min", tone: "bad" },
            { label: "Detection", value: "Manual Pager", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "5% Canary Abort",
          title: "Canary Catches 5xx at 5% & Auto-Rolls Back in 30s",
          changes: ["+ 5% Weight to v2.4", "+ Auto 5xx Gate", "~ 95% users untouched"],
          description: "Argo Rollouts routes 5% to v2.4, detects 5xx > 1% in 30 seconds, and shifts weight back to 0% automatically.",
          body: [
            "Only 1 canary pod receives 5% of traffic. Within 30 seconds, Prometheus reports 5xx errors jumping above the 1% threshold.",
            "Argo Rollouts immediately sets canary weight to 0% and scales down v2.4—95% of users never noticed a blip.",
          ],
          nodes: [
            { id: "alb", label: "ALB / Ingress", sublabel: "Auto-Rollback -> 0%", kind: "router", x: 18, y: 50, status: "success" },
            { id: "v23", label: "v2.3 (Stable)", sublabel: "100% Restored", kind: "server", x: 64, y: 26, status: "success", badge: "Healthy" },
            { id: "v24", label: "v2.4 (Canary)", sublabel: "Aborted at 5%", kind: "alert", x: 64, y: 74, status: "error", badge: "0% Traffic" },
          ],
          edges: [
            { id: "e1", from: "alb", to: "v23", label: "100% Restored", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "alb", to: "v24", active: false },
          ],
          metrics: [
            { label: "Max Blast Radius", value: "5% Users", tone: "good" },
            { label: "Rollback Time", value: "30 sec", tone: "good" },
            { label: "Stable 5xx", value: "0.01%", tone: "good" },
            { label: "Human Action", value: "None Needed", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Destructive DB Migrations Break Rollback",
          description: "If v2.4 runs `ALTER TABLE DROP COLUMN` during deploy, rolling back to v2.3 fails because v2.3 still queries that column—always use Expand-and-Contract.",
          compare: {
            leftTitle: "Breaking Migration",
            leftItems: ["Rename/drop column in same PR", "Old pods crash during rollout", "Rollback is impossible"],
            rightTitle: "Expand & Contract",
            rightItems: ["1. Add new col (both versions work)", "2. Backfill + switch reads to new col", "3. Drop old col in later PR"],
          },
          nodes: [
            { id: "rb", label: "v2.3 Rollback", sublabel: "SELECT old_col", kind: "server", x: 24, y: 50, status: "warning" },
            { id: "db", label: "DB (Dropped Col)", sublabel: "Column Does Not Exist!", kind: "database", x: 76, y: 50, status: "error", badge: "Rollback Broken" },
          ],
          edges: [{ id: "e1", from: "rb", to: "db", label: "SQL Error", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Rule", value: "Expand -> Contract", tone: "good" },
            { label: "Schema", value: "N-1 Compatible", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Safe Progressive Delivery",
          description: "Pair Canary/Blue-Green traffic shifting with expand-and-contract DB migrations.",
          takeaways: [
            "Canary (5% -> 25% -> 100%) minimizes blast radius without 2x permanent compute.",
            "Gate every promotion step on automated 5xx error rate and p99 latency checks.",
            "Always keep DB schema changes backward-compatible (expand/contract) so rollback works.",
          ],
          nodes: [
            { id: "c", label: "5% Canary", sublabel: "Check 5xx & p99", kind: "worker", x: 26, y: 50, status: "success" },
            { id: "p", label: "100% Promote", sublabel: "Or Auto-Rollback", kind: "server", x: 74, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "c", to: "p", label: "Metrics Pass", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Blast Radius", value: "5%", tone: "good" },
            { label: "Rollback", value: "< 30 s", tone: "good" },
            { label: "DB Migrations", value: "Backward Compat", tone: "good" },
            { label: "Confidence", value: "High", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "observability-metrics-traces-slos",
      moduleId: "iac-reliability",
      number: 22,
      title: "Observability: Golden Signals, Traces & SLOs",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "Your team gets 400 Slack alerts a week (mostly CPU > 70%), yet customers still report slow checkouts before your team notices. How do Golden Signals, OpenTelemetry traces, and SLO burn-rate alerts fix this?",
      youWillLearn: [
        "The 4 Golden Signals: Latency, Traffic, Errors, and Saturation",
        "How OpenTelemetry propagates `traceparent` IDs across microservices to pinpoint bottlenecks",
        "Why alerting on SLO Error Budget Burn Rate eliminates alert fatigue",
      ],
      deepDive: {
        overview:
          "CPU > 70% is a cause, not a user-facing symptom—healthy autoscaling services run at 70% CPU all day. Instead, measure the 4 Golden Signals (Latency, Traffic, Errors, Saturation) and define an SLO (e.g., 99.9% of requests < 300 ms over 30 days = 43.2 minutes of error budget). Page engineers only when the Error Budget is burning fast enough to threaten the SLO.",
        productionCode: {
          title: "OpenTelemetry Collector: OTLP -> Prometheus + Tempo/Jaeger",
          language: "yaml",
          code: `receivers:
  otlp:
    protocols:
      grpc: { endpoint: "0.0.0.0:4317" }
exporters:
  prometheus: { endpoint: "0.0.0.0:8889" }
  otlp/tempo: { endpoint: "tempo.monitoring:4317" }
service:
  pipelines:
    traces:  { receivers: [otlp], exporters: [otlp/tempo] }
    metrics: { receivers: [otlp], exporters: [prometheus] }`,
        },
        tradeoffs: [
          {
            option: "SLO Burn-Rate Alerting + Tail Sampling",
            pros: "Zero false-positive CPU pages; captures 100% of slow/error traces while sampling 5% of fast 200s.",
            cons: "Requires defining clear SLIs/SLOs per service and running an OTel collector.",
          },
          {
            option: "Threshold Alerts (CPU > 70%) + 100% Logging",
            pros: "Trivial to set up out of the box.",
            cons: "Massive alert fatigue and huge log ingestion bills.",
          },
        ],
        pitfalls: [
          "Putting high-cardinality IDs (`user_id`, `request_id`) into Prometheus metric labels — explodes time-series memory and crashes Prometheus!",
          "Averaging latency (`avg`) instead of percentiles (`p95`, `p99`) — averages hide 5-second tail spikes affecting 5% of users.",
          "Logging unstructured text instead of JSON with `trace_id`, making it impossible to jump from a log line to its distributed trace.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Alert Fatigue",
          title: "400 CPU Alerts, Zero Visibility Into Slow Checkouts",
          description: "Engineers ignore noisy CPU alerts while a slow downstream payment call pushes checkout p99 to 4.2s.",
          body: [
            "Monitoring only host CPU misses downstream timeouts: a pod waiting on a locked DB row uses 0% CPU while users wait 4.2 seconds.",
            "Meanwhile, 400 weekly CPU alerts desensitize the on-call rotation.",
          ],
          nodes: [
            { id: "cpu", label: "CPU > 70% Alerts", sublabel: "400/wk Noise", kind: "alert", x: 20, y: 26, status: "warning", badge: "Ignored" },
            { id: "api", label: "Checkout API", sublabel: "CPU 12% · p99 4.2s", kind: "server", x: 52, y: 50, status: "error", badge: "Slow!" },
            { id: "db", label: "Downstream Lock", sublabel: "Hidden Bottleneck", kind: "database", x: 84, y: 50, status: "error" },
          ],
          edges: [
            { id: "e1", from: "api", to: "db", label: "4.1s Wait", active: true, variant: "bottleneck", packets: 2 },
          ],
          metrics: [
            { label: "Weekly Pages", value: "400 (Noise)", tone: "bad" },
            { label: "Checkout p99", value: "4,200 ms", tone: "bad" },
            { label: "Trace Context", value: "Missing", tone: "bad" },
            { label: "SLO Visibility", value: "None", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "OTel + SLO Burn",
          title: "SLO Burn Alert + OTel Trace Pinpoints Lock in 10s",
          changes: ["+ 99.9% SLO Burn Alert", "+ OTel traceparent", "+ Structured JSON logs"],
          description: "A 14.4x error-budget burn alert pages on-call; clicking the trace immediately highlights the 4.1s DB span.",
          body: [
            "We replace CPU pages with a multi-window SLO burn-rate alert: page only if >2% of the 30-day error budget burns in 1 hour.",
            "OpenTelemetry propagates `traceparent` from ALB -> API -> Postgres, showing the exact 4.1s lock span in 10 seconds.",
          ],
          nodes: [
            { id: "slo", label: "SLO Burn Alert", sublabel: "14.4x Budget Burn", kind: "alert", x: 18, y: 50, status: "active", badge: "Actionable" },
            { id: "otel", label: "OTel Trace", sublabel: "Span Waterfall", kind: "analytics", x: 52, y: 50, status: "success", badge: "10s RCA" },
            { id: "fix", label: "DB Span (4.1s)", sublabel: "Exact Query Found", kind: "database", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "slo", to: "otel", label: "Jump to Trace", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "otel", to: "fix", label: "Pinpoint Span", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Actionable Pages", value: "3 / mo", tone: "good" },
            { label: "MTTR", value: "4 min", tone: "good" },
            { label: "Golden Signals", value: "All 4 Tracked", tone: "good" },
            { label: "Cardinality", value: "Safe Labels", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "High-Cardinality Prometheus Labels OOM the Collector",
          description: "Adding `user_id` or `request_id` as a Prometheus metric label creates millions of unique time series—keep high-cardinality IDs in traces/logs, never metric labels.",
          compare: {
            leftTitle: "Averages (`avg`)",
            leftItems: ["Hides 5-second tail spikes", "Looks green while 5% fail", "Misleading for SLAs"],
            rightTitle: "Percentiles (`p95`/`p99`)",
            rightItems: ["Exposes tail latency pain", "Tracks user experience", "Drives SLO error budgets"],
          },
          nodes: [
            { id: "app", label: "Metric + user_id", sublabel: "5M Unique Series", kind: "worker", x: 24, y: 50, status: "warning" },
            { id: "prom", label: "Prometheus", sublabel: "TSDB OOMCrash!", kind: "analytics", x: 76, y: 50, status: "error", badge: "Cardinality Bomb" },
          ],
          edges: [{ id: "e1", from: "app", to: "prom", label: "5M Labels", active: true, variant: "error", packets: 3 }],
          metrics: [
            { label: "Metric Labels", value: "Bounded Only", tone: "good" },
            { label: "High-Card IDs", value: "Logs & Traces", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Cloud Observability Pillars",
          description: "Alert on user-facing SLOs, debug with distributed traces, and protect metric cardinality.",
          takeaways: [
            "Track the 4 Golden Signals: Latency (p99), Traffic (RPS), Errors (5xx), Saturation (CPU/RAM/Queue).",
            "Page on SLO Error Budget Burn Rate, not raw CPU thresholds.",
            "Propagate OpenTelemetry `trace_id` into structured JSON logs and keep high-cardinality IDs out of Prometheus labels.",
          ],
          nodes: [
            { id: "m", label: "Metrics (SLOs)", sublabel: "When to Page", kind: "analytics", x: 20, y: 50, status: "success" },
            { id: "t", label: "Traces (OTel)", sublabel: "Where It's Slow", kind: "router", x: 50, y: 50, status: "success" },
            { id: "l", label: "Logs (JSON)", sublabel: "Why It Failed", kind: "storage", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "m", to: "t", active: true, variant: "fast", packets: 1 },
            { id: "e2", from: "t", to: "l", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "Alert Noise", value: "-95%", tone: "good" },
            { label: "Latency Metric", value: "p95 / p99", tone: "good" },
            { label: "Tracing", value: "OTLP Standard", tone: "good" },
            { label: "SLO", value: "99.9% Target", tone: "good" },
          ],
        },
      ],
    },
  ],
};
