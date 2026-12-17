import type { Module } from "@/types/curriculum";

export const module04Security: Module = {
  id: "identity-security",
  number: "04",
  title: "Identity, Security & Zero Trust",
  subtitle: "IAM policy evaluation, OIDC workload identity, KMS envelope encryption, and mTLS/WAF.",
  accentColor: "#d97706",
  lessons: [
    {
      slug: "iam-policy-evaluation",
      moduleId: "identity-security",
      number: 16,
      title: "IAM Policy Evaluation & Least Privilege",
      durationMin: 7,
      difficulty: "Beginner",
      scenario: "You attached `AmazonS3FullAccess` to an IAM role, yet `s3:PutObject` still returns `AccessDenied`. Why did an Explicit Deny or SCP override it?",
      youWillLearn: [
        "The exact IAM evaluation order: Explicit Deny -> SCPs -> Permission Boundaries -> Identity/Resource Policies",
        "Why an Explicit Deny always wins over any Allow",
        "How AWS Organizations SCPs act as multi-account guardrails",
      ],
      deepDive: {
        overview:
          "IAM starts with an Implicit Deny by default. For a request to succeed, it must pass every applicable policy layer: Organizations Service Control Policies (SCPs), Resource-based policies, Permission Boundaries, Session policies, and Identity policies. A single Explicit `Deny` at ANY layer immediately terminates evaluation and rejects the call.",
        productionCode: {
          title: "IAM Policy: Enforce TLS & Restrict S3 Access to One Prefix",
          language: "json",
          code: `{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "AllowAppPrefixOnly",
      "Effect": "Allow",
      "Action": ["s3:GetObject", "s3:PutObject"],
      "Resource": "arn:aws:s3:::prod-app-bucket/uploads/*"
    },
    {
      "Sid": "DenyInsecureTransport",
      "Effect": "Deny",
      "Action": "s3:*",
      "Resource": "*",
      "Condition": { "Bool": { "aws:SecureTransport": "false" } }
    }
  ]
}`,
        },
        tradeoffs: [
          {
            option: "SCP Guardrails + Scoped Role Policies",
            pros: "Prevents any developer or compromised role from disabling CloudTrail or creating public S3 buckets.",
            cons: "Requires careful testing in a sandbox OU before applying to prod accounts.",
          },
          {
            option: "Broad `*` Policies for Speed",
            pros: "Zero friction during initial prototyping.",
            cons: "One SSRF or leaked token grants full account takeover.",
          },
        ],
        pitfalls: [
          "Confusing `s3:GetObject` (requires `bucket/*` resource ARN) with `s3:ListBucket` (requires `bucket` resource ARN without `/*`).",
          "Forgetting that SCPs do not grant permissions — they only filter the maximum permissions an account can exercise.",
          "Using `NotAction` or `NotResource` carelessly and accidentally granting unintended admin privileges.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "AccessDenied",
          title: "FullAccess Role Still Gets AccessDenied",
          description: "A role has `AmazonS3FullAccess`, yet `PutObject` over HTTP (non-TLS) or to a restricted region is denied.",
          body: [
            "An engineer attaches `AmazonS3FullAccess` to debug an upload failure, but the request still returns `403 AccessDenied`.",
            "Why? Because IAM evaluates Organization SCPs, Permission Boundaries, and Bucket Policies—and any Explicit `Deny` overrides every `Allow`.",
          ],
          nodes: [
            { id: "req", label: "API Call", sublabel: "s3:PutObject", kind: "client", x: 14, y: 50, status: "active" },
            { id: "scp", label: "Org SCP", sublabel: "Deny if !TLS / Wrong Region", kind: "router", x: 46, y: 50, status: "error", badge: "Explicit Deny" },
            { id: "role", label: "IAM Role", sublabel: "S3FullAccess (Allow)", kind: "server", x: 78, y: 26, status: "idle" },
            { id: "s3", label: "S3 Bucket", sublabel: "Blocked", kind: "storage", x: 78, y: 74, status: "error" },
          ],
          edges: [
            { id: "e1", from: "req", to: "scp", label: "Evaluate", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "scp", to: "s3", label: "403 Denied", active: true, variant: "error", packets: 1 },
          ],
          metrics: [
            { label: "Default State", value: "Implicit Deny", tone: "neutral" },
            { label: "Explicit Deny", value: "Found (SCP)", tone: "bad" },
            { label: "Allow Overrides", value: "Never", tone: "bad" },
            { label: "Result", value: "403 Denied", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "All Layers Pass",
          title: "Every Policy Layer Must Allow, Zero Explicit Denies",
          changes: ["+ Enforce HTTPS (TLS)", "+ Match SCP + Boundary + Role", "~ Least-privilege Allow"],
          description: "Switching the client to HTTPS clears the Explicit Deny, and the scoped role policy + bucket policy allow the request.",
          body: [
            "Once the SDK uses HTTPS (`aws:SecureTransport: true`), no Explicit Deny matches.",
            "The request then passes the Org SCP, the Role's Permission Boundary, and the scoped Identity Policy (`prod-app-bucket/uploads/*`), returning `200 OK`.",
          ],
          nodes: [
            { id: "req", label: "HTTPS Call", sublabel: "SecureTransport=true", kind: "client", x: 14, y: 50, status: "success" },
            { id: "scp", label: "Org SCP", sublabel: "No Deny · Region OK", kind: "router", x: 42, y: 50, status: "success" },
            { id: "role", label: "Scoped Role", sublabel: "Allow uploads/*", kind: "server", x: 66, y: 50, status: "success" },
            { id: "s3", label: "S3 Bucket", sublabel: "200 OK", kind: "storage", x: 88, y: 50, status: "success", badge: "Allowed" },
          ],
          edges: [
            { id: "e1", from: "req", to: "scp", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "scp", to: "role", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "role", to: "s3", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Explicit Deny", value: "None", tone: "good" },
            { label: "SCP Check", value: "Pass", tone: "good" },
            { label: "Least Privilege", value: "Prefix-Scoped", tone: "good" },
            { label: "Result", value: "200 OK", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "`s3:ListBucket` vs. `s3:GetObject` Resource ARN Trap",
          description: "Attaching `arn:aws:s3:::bucket/*` to `s3:ListBucket` silently fails with AccessDenied—bucket-level actions require the bucket ARN without `/*`.",
          compare: {
            leftTitle: "Object Actions (Get/Put)",
            leftItems: ["Resource: arn:aws:s3:::bucket/*", "Requires trailing /* wildcard", "Scope to prefix: uploads/*"],
            rightTitle: "Bucket Actions (ListBucket)",
            rightItems: ["Resource: arn:aws:s3:::bucket", "Must NOT have /*", "Filter via s3:prefix Condition"],
          },
          nodes: [
            { id: "pol", label: "Policy (bucket/*)", sublabel: "s3:ListBucket", kind: "router", x: 24, y: 50, status: "warning" },
            { id: "s3", label: "S3 AuthZ", sublabel: "403 AccessDenied", kind: "storage", x: 76, y: 50, status: "error", badge: "ARN Mismatch" },
          ],
          edges: [{ id: "e1", from: "pol", to: "s3", label: "ListBucket", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "ListBucket ARN", value: "No /*", tone: "good" },
            { label: "GetObject ARN", value: "With /*", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "IAM Evaluation Rules",
          description: "Remember: Explicit Deny > SCP > Permission Boundary > Identity/Resource Policy.",
          takeaways: [
            "An Explicit `Deny` anywhere in SCPs, boundaries, or policies always wins.",
            "Scope IAM actions to specific resource ARNs and prefixes, never `Resource: *` in production.",
            "Use Condition keys like `aws:SecureTransport` and `aws:PrincipalOrgID` for defense in depth.",
          ],
          nodes: [
            { id: "d", label: "1. Explicit Deny?", sublabel: "Always Wins", kind: "alert", x: 24, y: 50, status: "warning" },
            { id: "s", label: "2. SCP & Boundary", sublabel: "Max Ceiling", kind: "router", x: 54, y: 50, status: "active" },
            { id: "a", label: "3. Identity Allow", sublabel: "Least Privilege", kind: "server", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "d", to: "s", active: true, variant: "normal", packets: 1 },
            { id: "e2", from: "s", to: "a", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Default", value: "Implicit Deny", tone: "neutral" },
            { label: "Deny Wins", value: "100%", tone: "warn" },
            { label: "Guardrails", value: "Org SCPs", tone: "good" },
            { label: "Audit", value: "CloudTrail", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "oidc-workload-identity",
      moduleId: "identity-security",
      number: 17,
      title: "OIDC & Workload Identity Federation",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "Your GitHub Actions CI pipeline and EKS pods currently use static `AWS_ACCESS_KEY_ID` secrets that never rotate. How does OIDC eliminate long-lived credentials completely?",
      youWillLearn: [
        "Why static IAM user keys in CI/CD and Kubernetes are the #1 cloud breach vector",
        "How OIDC exchanges a short-lived signed JWT for temporary STS credentials (15–60 min)",
        "How IRSA / EKS Pod Identity and GitHub OIDC bind trust to a specific repo/branch/namespace",
      ],
      deepDive: {
        overview:
          "Long-lived static API keys eventually leak via git commits, logs, or compromised runners. OpenID Connect (OIDC) Workload Identity Federation replaces static keys with cryptographic trust: GitHub Actions or Kubernetes signs a short-lived JWT containing claims (`repo:org/app`, `ref:refs/heads/main`, or `system:serviceaccount:prod:orders`). AWS STS verifies the JWT signature against the OIDC issuer and issues temporary 1-hour credentials.",
        productionCode: {
          title: "IAM Trust Policy for GitHub Actions OIDC (Main Branch Only)",
          language: "json",
          code: `{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": {
      "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
      "token.actions.githubusercontent.com:sub": "repo:cloudscale/infra:ref:refs/heads/main"
    }
  }
}`,
        },
        tradeoffs: [
          {
            option: "OIDC Short-Lived STS Tokens",
            pros: "Zero static secrets to rotate or leak; scoped to exact repo/branch or K8s ServiceAccount; auto-expires in 15–60 min.",
            cons: "Requires configuring an OIDC Identity Provider and exact `sub` claim conditions.",
          },
          {
            option: "Static IAM User Access Keys",
            pros: "Works anywhere without OIDC setup.",
            cons: "Never expires unless manually rotated; massive blast radius if leaked.",
          },
        ],
        pitfalls: [
          "Using `StringLike: repo:org/*` in GitHub OIDC trust policy — any fork or feature branch in any repo can assume your prod deploy role!",
          "Attaching an IAM Role to the EKS EC2 Node instead of the Pod's ServiceAccount (IRSA/Pod Identity), letting every pod on the node steal the node's permissions.",
          "Forgetting to block IMDSv1 (`http-put-response-hop-limit = 1`, `http-tokens = required`) so SSRF bugs cannot query `169.254.169.254`.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Static Key Leak",
          title: "Static Keys in CI/CD Never Expire",
          description: "A developer accidentally logs `AWS_SECRET_ACCESS_KEY` in CI output. An attacker has permanent admin access.",
          body: [
            "Static IAM User keys have no automatic expiration. Once copied into GitHub Secrets or `.env`, they stay valid for years.",
            "If leaked via a debug log or compromised dependency, the attacker can spin up crypto-miners or exfiltrate S3 buckets indefinitely.",
          ],
          nodes: [
            { id: "ci", label: "GitHub Runner", sublabel: "Static IAM Key", kind: "worker", x: 18, y: 50, status: "warning", badge: "Never Expires" },
            { id: "iam", label: "IAM User", sublabel: "Permanent Access", kind: "alert", x: 54, y: 50, status: "error", badge: "Leaked Risk" },
            { id: "aws", label: "AWS Prod", sublabel: "Full Exposure", kind: "server", x: 86, y: 50, status: "error" },
          ],
          edges: [
            { id: "e1", from: "ci", to: "iam", label: "Static Key", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "iam", to: "aws", label: "24/7 Access", active: true, variant: "error", packets: 2 },
          ],
          metrics: [
            { label: "Secret Lifespan", value: "Forever", tone: "bad" },
            { label: "Rotation", value: "Manual", tone: "bad" },
            { label: "Branch Scoping", value: "None", tone: "bad" },
            { label: "Risk", value: "Critical", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "OIDC Token Exchange",
          title: "Signed JWT Exchanged for 1-Hour STS Token",
          changes: ["- Delete IAM User keys", "+ OIDC JWT (main branch)", "+ 15–60m STS creds"],
          description: "GitHub signs an OIDC JWT; AWS STS verifies the `sub` claim (`refs/heads/main`) and issues ephemeral credentials.",
          body: [
            "The runner requests a short-lived OIDC JWT from GitHub's identity provider, signed with GitHub's private key.",
            "The runner calls `sts:AssumeRoleWithWebIdentity`. AWS verifies the signature and checks `sub == repo:cloudscale/infra:ref:refs/heads/main`, returning temporary credentials valid for 15 minutes.",
          ],
          nodes: [
            { id: "ci", label: "GitHub Runner", sublabel: "OIDC JWT (main)", kind: "worker", x: 16, y: 50, status: "active" },
            { id: "sts", label: "AWS STS", sublabel: "Verify Sig + Claims", kind: "router", x: 50, y: 50, status: "success", badge: "15m Token" },
            { id: "aws", label: "AWS Prod", sublabel: "Scoped Role", kind: "server", x: 84, y: 50, status: "success", badge: "Zero Static Keys" },
          ],
          edges: [
            { id: "e1", from: "ci", to: "sts", label: "Signed JWT", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "sts", to: "aws", label: "Temp STS Creds", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Static Secrets", value: "0", tone: "good" },
            { label: "Token TTL", value: "15–60 min", tone: "good" },
            { label: "Branch Lock", value: "main only", tone: "good" },
            { label: "Rotation", value: "Automatic", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Wildcard `sub` Claim + IMDSv1 SSRF Leak",
          description: "Using `repo:org/*` lets any fork PR assume prod roles, and leaving IMDSv1 enabled lets an SSRF bug steal EC2 node credentials from `169.254.169.254`.",
          compare: {
            leftTitle: "IMDSv1 (Legacy GET)",
            leftItems: ["Simple HTTP GET 169.254.169.254", "Vulnerable to SSRF proxies", "Steals node IAM role creds"],
            rightTitle: "IMDSv2 (Session PUT)",
            rightItems: ["Requires PUT + X-aws-ec2-metadata-token", "Hop limit = 1 blocks containers", "Neutralizes SSRF theft"],
          },
          nodes: [
            { id: "ssrf", label: "SSRF / Fork PR", sublabel: "GET 169.254.169.254", kind: "alert", x: 24, y: 50, status: "error", badge: "IMDSv1" },
            { id: "imds", label: "IMDSv2 Enforced", sublabel: "401 Unauthorized", kind: "server", x: 76, y: 50, status: "success", badge: "Blocked" },
          ],
          edges: [{ id: "e1", from: "ssrf", to: "imds", label: "No Session Token", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "IMDS", value: "v2 Required", tone: "good" },
            { label: "OIDC sub", value: "Exact Branch", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Zero-Static-Credentials Standard",
          description: "Use OIDC for CI/CD and IRSA / Pod Identity for Kubernetes workloads.",
          takeaways: [
            "Eliminate all static `AWS_ACCESS_KEY_ID` / service account JSON keys from CI/CD and containers.",
            "Lock OIDC trust policies to exact `sub` claims (specific repo + `main` branch or environment).",
            "Enforce IMDSv2 on all EC2/EKS nodes to block SSRF credential theft.",
          ],
          nodes: [
            { id: "gh", label: "CI/CD (OIDC)", sublabel: "Repo + Branch Lock", kind: "worker", x: 28, y: 50, status: "success" },
            { id: "eks", label: "EKS Pod Identity", sublabel: "ServiceAccount Lock", kind: "server", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "gh", to: "eks", active: false },
          ],
          metrics: [
            { label: "Static Keys", value: "Zero", tone: "good" },
            { label: "IMDS", value: "v2 Required", tone: "good" },
            { label: "Blast Radius", value: "Per-Pod / Repo", tone: "good" },
            { label: "Compliance", value: "SOC2 Ready", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "secrets-kms-envelope-encryption",
      moduleId: "identity-security",
      number: 18,
      title: "KMS & Envelope Encryption",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "You need to encrypt 10 TB of S3 objects and database backups with KMS, but KMS only accepts 4 KB payloads and throttles at 10,000 req/s. How does Envelope Encryption solve this?",
      youWillLearn: [
        "Why KMS Customer Managed Keys (CMKs) never leave the HSM",
        "How Envelope Encryption splits a Data Encryption Key (DEK) from the Key Encryption Key (KEK)",
        "How S3 Bucket Keys reduce KMS API calls and costs by 99%",
      ],
      deepDive: {
        overview:
          "Cloud KMS keys (KEKs) are stored inside FIPS 140-2 HSMs and can only encrypt up to 4 KB of data over the network. To encrypt gigabytes locally, Envelope Encryption asks KMS for a Data Encryption Key (DEK)—receiving both the plaintext DEK and an encrypted DEK. The app encrypts the 10 GB file locally with the plaintext DEK, discards the plaintext DEK from RAM, and stores the encrypted DEK alongside the ciphertext.",
        productionCode: {
          title: "Terraform: S3 Bucket with KMS + Bucket Key (99% Fewer KMS Calls)",
          language: "hcl",
          code: `resource "aws_s3_bucket_server_side_encryption_configuration" "prod" {
  bucket = aws_s3_bucket.data.id
  rule {
    apply_server_side_encryption_by_default {
      sse_algorithm     = "aws:kms"
      kms_master_key_id = aws_kms_key.data.arn
    }
    bucket_key_enabled = true
  }
}`,
        },
        tradeoffs: [
          {
            option: "KMS CMK + S3 Bucket Key",
            pros: "Full audit trail in CloudTrail, customer-controlled key rotation/revocation, 99% lower KMS request cost.",
            cons: "Slightly more setup than default SSE-S3; cross-account access needs both bucket policy and KMS key policy.",
          },
          {
            option: "Default SSE-S3 (AES-256)",
            pros: "Free, zero KMS throttling, zero extra IAM/key policy configuration.",
            cons: "No per-object KMS CloudTrail audit or ability to revoke access via key disable.",
          },
        ],
        pitfalls: [
          "Forgetting `bucket_key_enabled = true` on high-throughput S3 buckets — millions of PUTs/GETs generate massive KMS API bills.",
          "Assuming an IAM policy `kms:Decrypt` is enough for cross-account access — the KMS Key Policy itself must also trust the other account.",
          "Hardcoding DB passwords in env vars instead of Secrets Manager with automatic 30-day rotation.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "4 KB KMS Limit",
          title: "Sending 10 GB Through KMS Hits 4 KB Cap",
          description: "KMS HSMs cannot stream 10 GB files over the network—and calling KMS per-object at 50k RPS throttles.",
          body: [
            "Hardware Security Modules (HSMs) are designed to protect master keys, not bulk-encrypt gigabytes of video or Parquet files.",
            "KMS enforces a strict 4 KB payload limit on `Encrypt`/`Decrypt` calls.",
          ],
          nodes: [
            { id: "app", label: "App / S3", sublabel: "10 GB File", kind: "server", x: 20, y: 50, status: "active" },
            { id: "kms", label: "AWS KMS HSM", sublabel: "Max 4 KB Payload", kind: "router", x: 76, y: 50, status: "error", badge: "4 KB Limit" },
          ],
          edges: [
            { id: "e1", from: "app", to: "kms", label: "10 GB? Rejected!", active: true, variant: "error", packets: 2 },
          ],
          metrics: [
            { label: "KMS Max Payload", value: "4 KB", tone: "bad" },
            { label: "Network Overhead", value: "Prohibitive", tone: "bad" },
            { label: "KEK Exposure", value: "Never Leaves HSM", tone: "good" },
            { label: "Status", value: "Blocked", tone: "bad" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Envelope Pattern",
          title: "Encrypt Data Locally with DEK, Wrap DEK with KEK",
          changes: ["+ GenerateDataKey (32B)", "+ Local AES-256-GCM", "+ Store Encrypted DEK"],
          description: "KMS generates a 256-bit DEK; the app encrypts 10 GB locally at memory speed and stores the wrapped DEK with the file.",
          body: [
            "The app calls `kms:GenerateDataKey` once. KMS returns a plaintext 256-bit DEK and a KMS-encrypted copy of that DEK.",
            "The app encrypts the 10 GB file locally using AES-256-GCM in seconds, wipes the plaintext DEK from memory, and stores `[Encrypted DEK + Ciphertext]` in S3.",
          ],
          nodes: [
            { id: "app", label: "App / S3", sublabel: "Local AES-256-GCM", kind: "server", x: 18, y: 50, status: "success", badge: "Fast Local" },
            { id: "kms", label: "KMS (KEK)", sublabel: "Wraps 32-byte DEK", kind: "router", x: 54, y: 24, status: "active", badge: "1 Call" },
            { id: "s3", label: "S3 Object", sublabel: "Ciphertext + Wrapped DEK", kind: "storage", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "app", to: "kms", label: "GenerateDataKey", active: true, variant: "normal", packets: 1 },
            { id: "e2", from: "app", to: "s3", label: "10 GB Ciphertext", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "KMS Calls", value: "1 / Object (or Bucket Key)", tone: "good" },
            { label: "Encryption Speed", value: "GB/sec (AES-NI)", tone: "good" },
            { label: "KEK Security", value: "Stays in HSM", tone: "good" },
            { label: "Audit Trail", value: "CloudTrail", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "Cross-Account KMS Access Requires Both Policies",
          description: "Granting `kms:Decrypt` in Account B's IAM Role fails unless Account A's KMS Key Policy explicitly trusts Account B.",
          compare: {
            leftTitle: "Default SSE-S3",
            leftItems: ["$0 KMS API cost", "Automatic cross-account via Bucket Policy", "No per-key CloudTrail audit"],
            rightTitle: "KMS CMK + Bucket Key",
            rightItems: ["99% fewer KMS calls vs raw CMK", "Requires IAM + Key Policy trust", "Instant revocation + CloudTrail"],
          },
          nodes: [
            { id: "b", label: "Account B Role", sublabel: "Has kms:Decrypt", kind: "worker", x: 24, y: 50, status: "warning" },
            { id: "k", label: "Account A KMS Key", sublabel: "Key Policy Missing B!", kind: "router", x: 76, y: 50, status: "error", badge: "AccessDenied" },
          ],
          edges: [{ id: "e1", from: "b", to: "k", label: "Decrypt", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "Cross-Account", value: "IAM + Key Policy", tone: "warn" },
            { label: "Bucket Key", value: "-99% KMS $", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Envelope Encryption & Secrets Checklist",
          description: "Keep master keys in KMS, enable S3 Bucket Keys, and rotate DB secrets automatically.",
          takeaways: [
            "Envelope Encryption: KEK (in KMS) encrypts DEK; DEK encrypts data locally at hardware AES-NI speed.",
            "Always enable `bucket_key_enabled = true` on KMS-encrypted S3 buckets to cut KMS API costs by 99%.",
            "Store DB credentials in Secrets Manager with automatic rotation, never in plaintext env vars.",
          ],
          nodes: [
            { id: "kek", label: "KEK (KMS HSM)", sublabel: "Never Exported", kind: "router", x: 28, y: 50, status: "success" },
            { id: "dek", label: "DEK (32 Bytes)", sublabel: "Encrypts GBs Locally", kind: "storage", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "kek", to: "dek", label: "Wraps DEK", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "S3 Bucket Key", value: "-99% KMS Cost", tone: "good" },
            { label: "DB Secrets", value: "Auto-Rotated", tone: "good" },
            { label: "Cipher", value: "AES-256-GCM", tone: "good" },
            { label: "Compliance", value: "FIPS 140-2", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "zero-trust-mtls-waf",
      moduleId: "identity-security",
      number: 19,
      title: "Zero Trust, mTLS & Edge WAF",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "An attacker exploits a vulnerability in a low-priority frontend pod and tries to curl your internal `payments-service` directly inside the VPC. Why isn't a perimeter firewall enough?",
      youWillLearn: [
        "Why perimeter-only security fails once an attacker lands inside the VPC",
        "How mTLS (mutual TLS) cryptographically verifies both client and server pod identities",
        "How Edge WAF + Security Groups + mTLS form defense-in-depth",
      ],
      deepDive: {
        overview:
          "Traditional castle-and-moat networking trusts everything inside the VPC. Zero Trust assumes the network is already compromised: every request must be authenticated, authorized, and encrypted—even pod-to-pod. At the edge, a WAF blocks SQLi/XSS and rate-limits bots; inside the VPC, Security Groups restrict L4 ports; and at L7, a Service Mesh (Istio/Linkerd) enforces mTLS with SPIFFE identities.",
        productionCode: {
          title: "Istio PeerAuthentication + AuthorizationPolicy (Strict mTLS)",
          language: "yaml",
          code: `apiVersion: security.istio.io/v1
kind: PeerAuthentication
metadata:
  name: default
  namespace: payments
spec:
  mtls:
    mode: STRICT`,
        },
        tradeoffs: [
          {
            option: "Service Mesh mTLS (Istio / Cilium)",
            pros: "Automatic X.509 cert rotation (every 24h) and L7 identity-based authorization without changing app code.",
            cons: "Sidecar proxies add ~1–2 ms latency and ~50–100 MB RAM per pod (mitigated by eBPF/Ambient mesh).",
          },
          {
            option: "Security Groups Only",
            pros: "Zero runtime CPU/RAM overhead; enforced at VPC hypervisor.",
            cons: "Plaintext traffic inside VPC unless apps manage TLS themselves; no L7 identity.",
          },
        ],
        pitfalls: [
          "Leaving mTLS in `PERMISSIVE` mode forever — attackers can still send plaintext HTTP inside the cluster.",
          "Putting WAF rules in `Count` mode during a launch and forgetting to switch to `Block`.",
          "Allowing `0.0.0.0/0` ingress on internal databases or SSH port 22 instead of using SSM Session Manager / Tailscale.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Lateral Movement",
          title: "Compromised Pod Moves Laterally in Plaintext",
          description: "An attacker compromises a blog/CMS pod and sends unencrypted HTTP requests straight to `payments-service`.",
          body: [
            "Because the VPC relies only on perimeter security, internal services trust any packet originating from `10.0.x.x`.",
            "The compromised CMS pod curls `http://payments.prod.svc:8080/refund` in plaintext and succeeds.",
          ],
          nodes: [
            { id: "cms", label: "Compromised CMS Pod", sublabel: "10.0.2.19", kind: "alert", x: 18, y: 50, status: "error", badge: "Breached" },
            { id: "pay", label: "Payments Service", sublabel: "No mTLS · Trusts VPC", kind: "server", x: 80, y: 50, status: "warning", badge: "Exposed" },
          ],
          edges: [
            { id: "e1", from: "cms", to: "pay", label: "Plaintext HTTP /refund", active: true, variant: "error", packets: 3 },
          ],
          metrics: [
            { label: "In-VPC TLS", value: "None", tone: "bad" },
            { label: "Caller Identity", value: "Unverified", tone: "bad" },
            { label: "Lateral Move", value: "Succeeded", tone: "bad" },
            { label: "WAF", value: "Bypassed", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Strict mTLS + Policy",
          title: "Strict mTLS & Identity Authorization Block the Call",
          changes: ["+ Edge WAF (L7 Filter)", "+ Strict mTLS (SPIFFE)", "+ Allow checkout-svc only"],
          description: "Payments requires a valid mTLS client cert from `spiffe://cluster/ns/prod/sa/checkout`. The CMS pod is rejected at TLS.",
          body: [
            "With Strict mTLS enabled, every pod gets an auto-rotated X.509 SPIFFE certificate tied to its Kubernetes ServiceAccount.",
            "When the CMS pod tries to call `payments`, the mTLS handshake and `AuthorizationPolicy` reject it because only `sa/checkout` is authorized.",
          ],
          nodes: [
            { id: "waf", label: "Edge WAF", sublabel: "Blocks SQLi / Bots", kind: "router", x: 16, y: 24, status: "success" },
            { id: "cms", label: "CMS Pod", sublabel: "sa/cms (Untrusted)", kind: "alert", x: 16, y: 74, status: "error" },
            { id: "chk", label: "Checkout Pod", sublabel: "sa/checkout (mTLS)", kind: "worker", x: 52, y: 24, status: "success" },
            { id: "pay", label: "Payments Service", sublabel: "Strict mTLS Only", kind: "server", x: 84, y: 50, status: "success", badge: "Zero Trust" },
          ],
          edges: [
            { id: "e1", from: "waf", to: "chk", label: "Clean HTTPS", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "chk", to: "pay", label: "Valid mTLS", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "cms", to: "pay", label: "403 Denied", active: true, variant: "error", packets: 1 },
          ],
          metrics: [
            { label: "In-VPC TLS", value: "Strict mTLS", tone: "good" },
            { label: "Lateral Move", value: "Blocked (403)", tone: "good" },
            { label: "Cert Rotation", value: "24h Auto", tone: "good" },
            { label: "Edge Protection", value: "WAF + Rate Limit", tone: "good" },
          ],
        },
        {
          id: "s3-edge",
          chapter: "edge-case",
          shortTitle: "Senior Trap",
          title: "PERMISSIVE mTLS & Security Group vs. NACL Confusion",
          description: "Leaving Istio in `PERMISSIVE` mode lets attackers speak plaintext inside the cluster; confusing stateful Security Groups with stateless NACLs breaks return traffic.",
          compare: {
            leftTitle: "Security Groups (ENI)",
            leftItems: ["Stateful (return traffic auto-allowed)", "Allow rules only", "Applied at instance/pod ENI"],
            rightTitle: "Network ACLs (Subnet)",
            rightItems: ["Stateless (must allow 1024–65535 out)", "Allow + Explicit Deny rules", "Evaluated in rule-number order"],
          },
          nodes: [
            { id: "att", label: "Plaintext Probe", sublabel: "No mTLS Cert", kind: "alert", x: 24, y: 50, status: "error" },
            { id: "mesh", label: "PERMISSIVE Mesh", sublabel: "Still Accepts Plaintext!", kind: "server", x: 76, y: 50, status: "warning", badge: "Switch STRICT" },
          ],
          edges: [{ id: "e1", from: "att", to: "mesh", label: "Unencrypted", active: true, variant: "error", packets: 2 }],
          metrics: [
            { label: "mTLS Mode", value: "STRICT Only", tone: "good" },
            { label: "SG vs NACL", value: "Stateful vs Stateless", tone: "neutral" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Defense-in-Depth Zero Trust Stack",
          description: "Layer Edge WAF, VPC Security Groups, and Strict mTLS + AuthorizationPolicies.",
          takeaways: [
            "Edge: WAF + DDoS rate-limiting drops malicious payloads before they hit compute.",
            "Network: Security Groups + NetworkPolicies restrict L4 ports to only required peers.",
            "Identity: Strict mTLS + SPIFFE AuthorizationPolicies verify every caller cryptographically.",
          ],
          nodes: [
            { id: "w", label: "Edge WAF", sublabel: "L7 Filter", kind: "router", x: 20, y: 50, status: "success" },
            { id: "s", label: "Sec Groups", sublabel: "L4 Firewall", kind: "router", x: 50, y: 50, status: "success" },
            { id: "m", label: "Strict mTLS", sublabel: "L7 Identity", kind: "server", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "w", to: "s", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "s", to: "m", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Trust Model", value: "Never Trust, Verify", tone: "good" },
            { label: "SSH Port 22", value: "Closed (Use SSM)", tone: "good" },
            { label: "Encryption", value: "End-to-End", tone: "good" },
            { label: "Blast Radius", value: "1 Service", tone: "good" },
          ],
        },
      ],
    },
  ],
};
