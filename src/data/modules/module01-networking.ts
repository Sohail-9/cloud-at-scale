import type { Module } from "@/types/curriculum";

export const module01Networking: Module = {
  id: "cloud-networking",
  number: "01",
  title: "Cloud Networking & Edge",
  subtitle: "How packets traverse VPCs, DNS, load balancers, private links, and global edge caches.",
  accentColor: "#7c3aed",
  lessons: [
    {
      slug: "vpc-subnets-routing",
      moduleId: "cloud-networking",
      number: 1,
      title: "VPCs, Subnets & Route Tables",
      durationMin: 8,
      difficulty: "Beginner",
      scenario: "You deploy an API container in a private subnet, and it immediately times out trying to call Stripe or pull an image. Why can't it reach the internet, and how do IGW and NAT Gateways solve it?",
      youWillLearn: [
        "What makes a subnet 'public' vs. 'private' (it's the route table, not the CIDR)",
        "How an Internet Gateway (IGW) performs 1:1 stateless NAT for public IPs",
        "Why private workloads use a NAT Gateway for outbound-only internet access",
      ],
      deepDive: {
        overview:
          "A Virtual Private Cloud (VPC) is an isolated software-defined network (e.g., 10.0.0.0/16). Subnets partition that CIDR across Availability Zones. A subnet is public only if its route table sends 0.0.0.0/0 to an Internet Gateway (IGW); it is private if 0.0.0.0/0 points to a NAT Gateway (or has no default internet route at all).",
        productionCode: {
          title: "Terraform: Public + Private Subnet Route Tables with NAT Gateway",
          language: "hcl",
          code: `resource "aws_route_table" "public" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block = "0.0.0.0/0"
    gateway_id = aws_internet_gateway.igw.id
  }
}

resource "aws_route_table" "private" {
  vpc_id = aws_vpc.main.id
  route {
    cidr_block     = "0.0.0.0/0"
    nat_gateway_id = aws_nat_gateway.az_a.id
  }
}`,
        },
        tradeoffs: [
          {
            option: "1 NAT Gateway per AZ (Multi-AZ HA)",
            pros: "Eliminates cross-AZ data transfer fees ($0.01/GB) and survives an AZ outage.",
            cons: "Fixed hourly cost (~$32/mo per NAT GW × 3 AZs = ~$96/mo baseline).",
          },
          {
            option: "Single Shared NAT Gateway",
            pros: "Saves ~$64/mo in dev/staging environments.",
            cons: "Single point of failure; cross-AZ traffic from AZ-b/c pays $0.01/GB each way.",
          },
        ],
        pitfalls: [
          "Sizing VPC CIDRs too small (/24) or overlapping with on-prem/peered VPCs (10.0.0.0/16 everywhere) makes future peering painful.",
          "Routing S3 or DynamoDB traffic through a NAT Gateway charges $0.045/GB — use free Gateway VPC Endpoints instead.",
          "Forgetting that Security Groups are stateful while Network ACLs (NACLs) are stateless (requiring explicit ephemeral return ports 1024–65535).",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Outbound Timeout",
          title: "Private Pod Times Out Calling Stripe",
          description: "A microservice in private subnet 10.0.2.0/24 tries to reach api.stripe.com:443, but has no public IP and no default route.",
          body: [
            "Your backend API runs inside a private subnet (10.0.2.0/24) so it isn't directly reachable from the public internet. Its ENI only has a private RFC 1918 IP: 10.0.2.45.",
            "When the app opens a TLS connection to api.stripe.com, the packet reaches the VPC router, which checks the subnet's Route Table. Only 10.0.0.0/16 -> local exists, so the packet is blackholed.",
          ],
          callout: {
            kind: "warning",
            title: "RFC 1918 ADDRESSES ARE UNROUTABLE",
            text: "Private IPs (10.x, 172.16.x, 192.168.x) cannot be routed over the public internet. Even with an IGW attached to the VPC, a host without a public IP and an IGW route cannot speak externally.",
          },
          nodes: [
            { id: "pod", label: "API Service", sublabel: "10.0.2.45 (Private)", kind: "server", x: 15, y: 52, status: "warning", badge: "Timeout" },
            { id: "rt", label: "Private Route Table", sublabel: "10.0.0.0/16 -> local", kind: "router", x: 45, y: 52, status: "error", badge: "No 0.0.0.0/0" },
            { id: "nat", label: "NAT Gateway", sublabel: "10.0.1.10 (Public Subnet)", kind: "router", x: 68, y: 24, status: "idle" },
            { id: "igw", label: "Internet Gateway", sublabel: "VPC Edge", kind: "router", x: 86, y: 52, status: "idle" },
          ],
          edges: [
            { id: "e1", from: "pod", to: "rt", label: "SYN -> Stripe", active: true, variant: "error", packets: 2 },
            { id: "e2", from: "rt", to: "nat", active: false },
            { id: "e3", from: "nat", to: "igw", active: false },
          ],
          metrics: [
            { label: "Subnet Type", value: "Private", tone: "neutral" },
            { label: "Public IP", value: "None", tone: "warn" },
            { label: "Egress Status", value: "Blackholed", tone: "bad" },
            { label: "Inbound Exposure", value: "0%", tone: "good" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "NAT Translation",
          title: "Route 0.0.0.0/0 to NAT Gateway",
          changes: ["+ 0.0.0.0/0 -> nat-gw", "+ SNAT to Elastic IP", "~ Outbound only"],
          description: "The private route table sends internet-bound traffic to a NAT Gateway sitting in a public subnet.",
          body: [
            "We place a NAT Gateway in the public subnet (10.0.1.0/24) with an Elastic IP (e.g., 52.14.88.10) and add `0.0.0.0/0 -> nat-gw-id` to the private route table.",
            "The NAT Gateway rewrites the packet's source IP from 10.0.2.45 to 52.14.88.10 (SNAT), tracks the connection tuple in its state table, and forwards it toward the Internet Gateway.",
          ],
          callout: {
            kind: "insight",
            title: "WHAT MAKES A SUBNET PUBLIC?",
            text: "There is no 'public' checkbox on a subnet. A subnet is public strictly because its associated route table has a 0.0.0.0/0 route pointing to an Internet Gateway (IGW).",
          },
          nodes: [
            { id: "pod", label: "API Service", sublabel: "10.0.2.45", kind: "server", x: 15, y: 52, status: "active" },
            { id: "rt", label: "Private Route Table", sublabel: "0.0.0.0/0 -> nat-gw", kind: "router", x: 42, y: 52, status: "active" },
            { id: "nat", label: "NAT Gateway", sublabel: "SNAT -> 52.14.88.10", kind: "router", x: 66, y: 26, status: "active", badge: "Stateful NAT" },
            { id: "igw", label: "Internet Gateway", sublabel: "Public Edge", kind: "router", x: 88, y: 52, status: "active" },
          ],
          edges: [
            { id: "e1", from: "pod", to: "rt", label: "10.0.2.45", active: true, variant: "normal", packets: 2 },
            { id: "e2", from: "rt", to: "nat", label: "Route match", active: true, variant: "normal", packets: 2 },
            { id: "e3", from: "nat", to: "igw", label: "52.14.88.10", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Source IP", value: "52.14.88.10", tone: "good" },
            { label: "NAT Hop", value: "< 0.5 ms", tone: "good" },
            { label: "Data Charge", value: "$0.045/GB", tone: "warn" },
            { label: "Inbound Exposure", value: "Blocked", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "edge-case",
          shortTitle: "Return & Inbound",
          title: "Return Traffic Allowed, Unsolicited Inbound Dropped",
          description: "Stripe's response returns via IGW -> NAT Gateway -> Private Pod, while unsolicited internet scans are dropped at the NAT.",
          body: [
            "Because the NAT Gateway tracks active outbound connections, Stripe's TLS response to 52.14.88.10:49152 is translated back to 10.0.2.45 and delivered to the pod.",
            "Meanwhile, if an attacker on the internet sends a SYN packet to 52.14.88.10 on port 22 or 8080, the NAT Gateway finds no matching outbound state entry and drops it silently.",
          ],
          compare: {
            leftTitle: "Internet Gateway (IGW)",
            leftItems: ["Stateless 1:1 NAT (public <-> private IP)", "Allows unsolicited inbound (if SG allows)", "Zero hourly or per-GB processing fee"],
            rightTitle: "NAT Gateway",
            rightItems: ["Stateful many-to-1 SNAT", "Drops all unsolicited inbound connections", "$0.045/hr + $0.045/GB processed"],
          },
          nodes: [
            { id: "pod", label: "API Service", sublabel: "10.0.2.45", kind: "server", x: 15, y: 52, status: "success", badge: "200 OK" },
            { id: "nat", label: "NAT Gateway", sublabel: "State table match", kind: "router", x: 52, y: 32, status: "success" },
            { id: "igw", label: "Internet Gateway", sublabel: "52.14.88.10", kind: "router", x: 84, y: 32, status: "active" },
            { id: "scan", label: "Random Scanner", sublabel: "Unsolicited SYN", kind: "alert", x: 84, y: 76, status: "error", badge: "Dropped" },
          ],
          edges: [
            { id: "e1", from: "igw", to: "nat", label: "Return TLS", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "nat", to: "pod", label: "DNAT -> 10.0.2.45", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "scan", to: "nat", label: "No state", active: true, variant: "error", packets: 1 },
          ],
          metrics: [
            { label: "Return Path", value: "Allowed", tone: "good" },
            { label: "Inbound Scans", value: "Dropped", tone: "good" },
            { label: "Cross-AZ Fee", value: "$0 if same AZ", tone: "good" },
            { label: "HA Pattern", value: "1 NAT / AZ", tone: "neutral" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "VPC & Subnet Design Checklist",
          description: "Separate public edge (ALB, NAT) from private compute and isolated DB subnets, and bypass NAT for S3/DynamoDB.",
          takeaways: [
            "Use 3 subnet tiers per AZ: Public (ALB/NAT), Private App (EKS/ECS), and Isolated Data (RDS/ElastiCache with no 0.0.0.0/0 route).",
            "Deploy one NAT Gateway per Availability Zone in production to avoid cross-AZ charges and AZ single points of failure.",
            "Attach Gateway VPC Endpoints for S3 and DynamoDB so large transfers never pay $0.045/GB NAT processing fees.",
          ],
          nodes: [
            { id: "pub", label: "Public Subnet", sublabel: "ALB + NAT GW", kind: "router", x: 20, y: 30, status: "success" },
            { id: "priv", label: "Private App", sublabel: "EKS / Lambda", kind: "server", x: 52, y: 30, status: "success" },
            { id: "db", label: "Isolated Data", sublabel: "RDS · No IGW", kind: "database", x: 84, y: 30, status: "success" },
            { id: "s3", label: "S3 Gateway EP", sublabel: "$0/GB Bypass", kind: "storage", x: 52, y: 74, status: "success", badge: "Free" },
          ],
          edges: [
            { id: "e1", from: "pub", to: "priv", label: "ALB -> App", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "priv", to: "db", label: "SQL/TLS", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "priv", to: "s3", label: "Private route", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Tiers", value: "3 / AZ", tone: "good" },
            { label: "Blast Radius", value: "Isolated", tone: "good" },
            { label: "S3 Egress", value: "$0.00/GB", tone: "good" },
            { label: "AZ Resilience", value: "Multi-AZ", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "dns-anycast-edge",
      moduleId: "cloud-networking",
      number: 2,
      title: "DNS, Anycast & Global Edge Routing",
      durationMin: 7,
      difficulty: "Beginner",
      scenario: "A user in Tokyo opens your app hosted in us-east-1. Why does the first TCP+TLS handshake cost ~240 ms, and how do Anycast DNS + Edge PoPs cut that to 15 ms?",
      youWillLearn: [
        "How recursive DNS resolution walks Root -> TLD -> Authoritative nameservers",
        "The difference between GeoDNS (unicast) and Anycast BGP routing",
        "Why TTL caching delays failover unless paired with Anycast or health-checked routing",
      ],
      deepDive: {
        overview:
          "DNS translates human names into IPs, but DNS TTLs (e.g., 60s–300s) mean clients and ISP resolvers cache answers. Anycast solves both latency and failover by announcing the exact same IP prefix from 200+ global Edge PoPs over BGP—the internet's routers automatically send each user to the topologically nearest healthy PoP.",
        productionCode: {
          title: "Terraform: Route 53 Latency-Based Routing with Health Check",
          language: "hcl",
          code: `resource "aws_route53_record" "api_us" {
  zone_id        = aws_route53_zone.main.zone_id
  name           = "api.cloudscale.dev"
  type           = "A"
  set_identifier = "us-east-1"
  latency_routing_policy { region = "us-east-1" }
  health_check_id = aws_route53_health_check.us.id
  alias {
    name                   = aws_lb.us_alb.dns_name
    zone_id                = aws_lb.us_alb.zone_id
    evaluate_target_health = true
  }
}`,
        },
        tradeoffs: [
          {
            option: "Anycast Edge (Cloudflare / CloudFront)",
            pros: "Sub-20ms TCP/TLS termination globally; instant BGP withdrawal on PoP failure without waiting for DNS TTL.",
            cons: "Requires proxy/CDN layer in front of origin; stateful long-lived connections can shift on BGP flaps.",
          },
          {
            option: "GeoDNS / Latency DNS (Route 53)",
            pros: "Direct connection to regional ALB without an extra proxy hop; simple setup.",
            cons: "Failover speed is bounded by DNS TTL + misbehaving ISP/browser caches.",
          },
        ],
        pitfalls: [
          "Setting a 3600s (1 hour) DNS TTL before a migration or cutover — users stay pinned to the old IP long after you switch.",
          "Using CNAME at the zone apex (example.com) violates DNS RFCs; use ALIAS / ANAME records instead.",
          "Assuming health-check failover is instant: 3 failed checks × 30s interval + 60s TTL = 2.5 minutes of downtime.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Cross-Ocean RTT",
          title: "240 ms Before a Single Byte of App Data",
          description: "A Tokyo client connects directly to an origin in Virginia (us-east-1). Speed-of-light RTT is ~160 ms, plus DNS and TLS.",
          body: [
            "Every new HTTPS connection requires a DNS lookup, a 1-RTT TCP handshake (SYN/SYN-ACK/ACK), and a 1–2 RTT TLS handshake before the HTTP GET even leaves the browser.",
            "Across the Pacific (Tokyo -> Virginia), one round trip is ~160 ms. Two handshakes cost 320+ ms of pure network physics.",
          ],
          callout: {
            kind: "math",
            title: "HANDSHAKE LATENCY MATH",
            text: "DNS (40 ms) + TCP 1-RTT (160 ms) + TLS 1.3 1-RTT (160 ms) + HTTP GET (160 ms) = 520 ms Time-to-First-Byte before any backend compute.",
          },
          nodes: [
            { id: "user", label: "Tokyo User", sublabel: "Browser", kind: "client", x: 15, y: 50, status: "active" },
            { id: "dns", label: "ISP Resolver", sublabel: "Recursive DNS", kind: "router", x: 46, y: 24, status: "idle" },
            { id: "origin", label: "Origin ALB", sublabel: "us-east-1 (160ms RTT)", kind: "server", x: 82, y: 50, status: "warning", badge: "520ms TTFB" },
          ],
          edges: [
            { id: "e1", from: "user", to: "dns", label: "Query", active: true, variant: "normal", packets: 1 },
            { id: "e2", from: "user", to: "origin", label: "TCP + TLS (320ms)", active: true, variant: "bottleneck", packets: 3 },
          ],
          metrics: [
            { label: "RTT to Origin", value: "160 ms", tone: "bad" },
            { label: "Handshakes", value: "2–3 RTT", tone: "bad" },
            { label: "TTFB", value: "520 ms", tone: "bad" },
            { label: "Edge PoP", value: "None", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Anycast BGP",
          title: "Anycast Routes to the Nearest Tokyo PoP",
          changes: ["+ Anycast IP 104.16.x.x", "+ 12 ms local RTT", "+ Warm origin pool"],
          description: "BGP announces the same Anycast IP from 200+ edge locations. Tokyo's ISP routes packets to the Tokyo PoP 12 ms away.",
          body: [
            "Instead of returning a Virginia IP, DNS returns a single Anycast IP shared by edge PoPs worldwide. BGP automatically steers Tokyo packets to the Tokyo PoP.",
            "TCP and TLS 1.3 terminate locally in 12 ms. The PoP then forwards the HTTP request over a pre-warmed, persistent HTTP/2 or HTTP/3 connection to us-east-1.",
          ],
          nodes: [
            { id: "user", label: "Tokyo User", sublabel: "Browser", kind: "client", x: 14, y: 50, status: "active" },
            { id: "pop", label: "Tokyo Edge PoP", sublabel: "Anycast · 12 ms RTT", kind: "router", x: 48, y: 50, status: "success", badge: "TLS Terminated" },
            { id: "origin", label: "Origin ALB", sublabel: "us-east-1 · Warm Pool", kind: "server", x: 84, y: 50, status: "active" },
          ],
          edges: [
            { id: "e1", from: "user", to: "pop", label: "TCP+TLS (24ms)", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "pop", to: "origin", label: "Pooled H2", active: true, variant: "normal", packets: 2 },
          ],
          metrics: [
            { label: "Client RTT", value: "12 ms", tone: "good" },
            { label: "TLS Handshake", value: "12 ms", tone: "good" },
            { label: "Origin Handshake", value: "0 ms (pooled)", tone: "good" },
            { label: "TTFB", value: "~185 ms", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "edge-case",
          shortTitle: "PoP Outage",
          title: "Instant BGP Failover vs. DNS TTL Lag",
          description: "If the Tokyo PoP goes offline, BGP withdraws its route in seconds—whereas DNS-only failover waits for TTL expiration.",
          body: [
            "With traditional GeoDNS, if a regional endpoint dies, clients with cached 300s TTL records keep hammering the dead IP for up to 5 minutes.",
            "With Anycast, the failing PoP stops advertising its BGP /24 prefix, and internet routers converge to the next nearest PoP (e.g., Osaka or Seoul) within seconds—zero DNS change required.",
          ],
          nodes: [
            { id: "user", label: "Tokyo User", sublabel: "Same Anycast IP", kind: "client", x: 14, y: 50, status: "active" },
            { id: "pop1", label: "Tokyo PoP", sublabel: "BGP Withdrawn", kind: "alert", x: 48, y: 24, status: "error", badge: "Offline" },
            { id: "pop2", label: "Osaka PoP", sublabel: "Auto-rerouted (18ms)", kind: "router", x: 48, y: 74, status: "success", badge: "Healthy" },
            { id: "origin", label: "Origin ALB", sublabel: "us-east-1", kind: "server", x: 84, y: 50, status: "active" },
          ],
          edges: [
            { id: "e1", from: "user", to: "pop1", active: false },
            { id: "e2", from: "user", to: "pop2", label: "BGP reroute", active: true, variant: "fast", packets: 3 },
            { id: "e3", from: "pop2", to: "origin", label: "Warm tunnel", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "DNS Change", value: "None", tone: "good" },
            { label: "BGP Failover", value: "< 10 s", tone: "good" },
            { label: "Packet Loss", value: "Minimal", tone: "good" },
            { label: "Added RTT", value: "+6 ms", tone: "neutral" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Global Routing & DNS Rules",
          description: "Combine low-TTL health-checked DNS for origins with Anycast edge termination for users.",
          takeaways: [
            "Terminate TCP/TLS as close to the user as possible using Anycast Edge PoPs to eliminate multi-RTT ocean penalties.",
            "Keep DNS TTLs at 60s for active/failover records so health-check switches propagate quickly.",
            "Use ALIAS/ANAME records at the root domain and keep origin connection pools warm from edge to region.",
          ],
          nodes: [
            { id: "user", label: "Global Users", sublabel: "Anycast IP", kind: "client", x: 16, y: 50, status: "success" },
            { id: "edge", label: "Edge PoPs", sublabel: "Local TLS + Cache", kind: "router", x: 50, y: 50, status: "success" },
            { id: "r53", label: "Health-Checked Origin", sublabel: "60s TTL · Multi-Region", kind: "server", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "user", to: "edge", label: "< 20 ms", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "edge", to: "r53", label: "Backbone", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Edge RTT", value: "< 20 ms", tone: "good" },
            { label: "Origin TTL", value: "60 s", tone: "good" },
            { label: "Failover", value: "BGP + HC", tone: "good" },
            { label: "TLS Version", value: "1.3 0-RTT", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "l4-vs-l7-load-balancing",
      moduleId: "cloud-networking",
      number: 3,
      title: "L4 vs. L7 Load Balancing (NLB vs. ALB)",
      durationMin: 8,
      difficulty: "Beginner",
      scenario: "Your gRPC service handles 250k RPS with spiky bursts. Should you put an Application Load Balancer (L7) or Network Load Balancer (L4) in front of it?",
      youWillLearn: [
        "How L4 (NLB) forwards TCP/UDP packets vs. L7 (ALB) terminating HTTP/TLS",
        "Why L7 enables path/header routing, WAF, and sticky cookies at a latency cost",
        "How connection draining (deregistration delay) prevents 502s during deployments",
      ],
      deepDive: {
        overview:
          "Load balancers operate at OSI Layer 4 (Transport: TCP/UDP) or Layer 7 (Application: HTTP/gRPC). An NLB inspects only IP/port tuples and forwards packets in hardware/kernel at millions of RPS with sub-millisecond latency. An ALB terminates TLS, parses HTTP headers/paths, enforces WAF rules, and routes `/api/*` vs `/auth/*` to different target groups.",
        productionCode: {
          title: "Terraform: ALB Target Group with Health Check & Deregistration Delay",
          language: "hcl",
          code: `resource "aws_lb_target_group" "api" {
  name                 = "api-tg"
  port                 = 8080
  protocol             = "HTTP"
  vpc_id               = aws_vpc.main.id
  target_type          = "ip"
  deregistration_delay = 30

  health_check {
    path                = "/healthz"
    interval            = 10
    healthy_threshold   = 2
    unhealthy_threshold = 3
  }
}`,
        },
        tradeoffs: [
          {
            option: "L7 Load Balancer (ALB / Envoy)",
            pros: "Path/host routing, TLS offload, WAF integration, HTTP/2 & gRPC multiplexing.",
            cons: "1–3 ms added latency; pre-warming needed for sudden 10x+ flash spikes; higher $/LCU cost.",
          },
          {
            option: "L4 Load Balancer (NLB)",
            pros: "Millions of RPS, < 0.2 ms latency, static IPs, preserves client source IP, handles non-HTTP TCP/UDP.",
            cons: "No HTTP path routing, no WAF inspection, no HTTP header injection.",
          },
        ],
        pitfalls: [
          "Leaving default 300s deregistration delay slows down rolling deploys; setting it to 0s causes 502 Bad Gateway on in-flight requests.",
          "Using L4 load balancing for long-lived gRPC/HTTP2 connections without client-side balancing pins all RPCs to the first backend pod.",
          "Pointing ALB health checks to `/` or a DB-dependent `/ready` endpoint causes cascading restarts when the DB blips.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Traffic Arrives",
          title: "Choosing L4 Packet Forwarding vs. L7 Inspection",
          description: "Clients send TLS-encrypted HTTP and gRPC requests. The load balancer must distribute them across backend pods.",
          body: [
            "Incoming connections hit your VPC edge. Depending on whether you choose an NLB (Layer 4) or ALB (Layer 7), the load balancer does fundamentally different work.",
            "L4 only sees TCP 4-tuples (src IP, src port, dst IP, dst port). L7 terminates TLS, decrypts the payload, and reads the HTTP method, path, and headers.",
          ],
          nodes: [
            { id: "client", label: "Clients", sublabel: "TLS + HTTP/2", kind: "client", x: 14, y: 50, status: "active" },
            { id: "nlb", label: "NLB (Layer 4)", sublabel: "TCP Pass-through", kind: "router", x: 50, y: 26, status: "idle" },
            { id: "alb", label: "ALB (Layer 7)", sublabel: "TLS + HTTP Parse", kind: "router", x: 50, y: 74, status: "idle" },
            { id: "pods", label: "Backend Pods", sublabel: "Target Group", kind: "server", x: 86, y: 50, status: "idle" },
          ],
          edges: [
            { id: "e1", from: "client", to: "nlb", active: false },
            { id: "e2", from: "client", to: "alb", active: false },
            { id: "e3", from: "nlb", to: "pods", active: false },
            { id: "e4", from: "alb", to: "pods", active: false },
          ],
          metrics: [
            { label: "Protocol", value: "HTTPS / gRPC", tone: "neutral" },
            { label: "Peak RPS", value: "250,000", tone: "neutral" },
            { label: "WAF Needed?", value: "Evaluate", tone: "neutral" },
            { label: "Latency Budget", value: "< 5 ms", tone: "neutral" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "L4 vs L7 Paths",
          title: "NLB Forwards Streams; ALB Routes Requests",
          changes: ["+ NLB <0.2ms L4 forward", "+ ALB /api vs /auth split", "~ TLS offload on ALB"],
          description: "NLB forwards raw TCP connections straight to pods; ALB terminates TLS and routes /api/* and /auth/* to separate services.",
          body: [
            "On the L4 path, the NLB hashes the TCP 4-tuple and forwards packets directly to a healthy pod IP—the pod itself terminates TLS. Throughput scales to millions of RPS effortlessly.",
            "On the L7 path, the ALB terminates TLS, inspects `GET /api/orders`, runs WAF rules, adds `X-Forwarded-For`, and routes to the `orders` target group.",
          ],
          nodes: [
            { id: "client", label: "Clients", sublabel: "250k RPS", kind: "client", x: 14, y: 50, status: "active" },
            { id: "nlb", label: "NLB (L4)", sublabel: "0.1 ms · Raw TCP", kind: "router", x: 48, y: 26, status: "success", badge: "Ultra Fast" },
            { id: "alb", label: "ALB (L7)", sublabel: "1.8 ms · Path Route", kind: "router", x: 48, y: 74, status: "active", badge: "WAF + TLS" },
            { id: "grpc", label: "gRPC Pods", sublabel: "Own TLS", kind: "server", x: 84, y: 26, status: "success" },
            { id: "web", label: "API / Auth Pods", sublabel: "Plain HTTP", kind: "server", x: 84, y: 74, status: "success" },
          ],
          edges: [
            { id: "e1", from: "client", to: "nlb", label: "TCP stream", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "nlb", to: "grpc", label: "Pass-through", active: true, variant: "fast", packets: 3 },
            { id: "e3", from: "client", to: "alb", label: "HTTPS", active: true, variant: "normal", packets: 2 },
            { id: "e4", from: "alb", to: "web", label: "/api/* -> TG", active: true, variant: "normal", packets: 2 },
          ],
          metrics: [
            { label: "NLB Overhead", value: "~0.1 ms", tone: "good" },
            { label: "ALB Overhead", value: "~1.8 ms", tone: "neutral" },
            { label: "Path Routing", value: "ALB Only", tone: "neutral" },
            { label: "Static IP", value: "NLB Only", tone: "neutral" },
          ],
        },
        {
          id: "s3",
          chapter: "edge-case",
          shortTitle: "Graceful Drain",
          title: "Connection Draining Prevents 502s on Deploy",
          description: "During a rolling deploy, the LB stops sending new requests to a terminating pod while letting in-flight requests finish.",
          body: [
            "When Kubernetes or ECS replaces a pod, it marks the target as `draining` in the load balancer for `deregistration_delay` (e.g., 30 seconds).",
            "New requests go only to healthy pods, while the draining pod finishes its active HTTP responses and closes keep-alive connections cleanly before receiving SIGKILL.",
          ],
          nodes: [
            { id: "alb", label: "Load Balancer", sublabel: "Draining Pod-1", kind: "router", x: 24, y: 50, status: "active" },
            { id: "p1", label: "Pod-1 (Old)", sublabel: "Draining 30s", kind: "server", x: 74, y: 26, status: "warning", badge: "No New Traffic" },
            { id: "p2", label: "Pod-2 (New)", sublabel: "Healthy", kind: "server", x: 74, y: 74, status: "success", badge: "100% New Req" },
          ],
          edges: [
            { id: "e1", from: "alb", to: "p1", label: "In-flight only", active: true, variant: "dashed", packets: 1 },
            { id: "e2", from: "alb", to: "p2", label: "All new traffic", active: true, variant: "fast", packets: 3 },
          ],
          metrics: [
            { label: "502 Errors", value: "0", tone: "good" },
            { label: "Drain Window", value: "30 s", tone: "good" },
            { label: "New Requests", value: "Pod-2", tone: "good" },
            { label: "Zero Downtime", value: "Yes", tone: "good" },
          ],
        },
        {
          id: "s4",
          chapter: "recap",
          shortTitle: "Recap",
          title: "L4 vs. L7 Selection Matrix",
          description: "Use ALB for HTTP/WAF/path routing; use NLB for raw TCP/UDP, static IPs, or extreme RPS.",
          takeaways: [
            "Default to L7 (ALB) for web APIs when you need TLS termination, WAF, host/path routing, or OIDC auth.",
            "Use L4 (NLB) for non-HTTP protocols, static Anycast/Elastic IPs, or ultra-low-latency multi-million RPS workloads.",
            "Always configure deregistration delay (15–30s) + SIGTERM graceful shutdown in your app to eliminate deploy 502s.",
          ],
          nodes: [
            { id: "nlb", label: "NLB (L4)", sublabel: "TCP/UDP · Static IP", kind: "router", x: 28, y: 50, status: "success" },
            { id: "alb", label: "ALB (L7)", sublabel: "HTTP/gRPC · WAF", kind: "router", x: 72, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "nlb", to: "alb", label: "NLB -> ALB (Static IP + L7)", active: true, variant: "dashed", packets: 1 },
          ],
          metrics: [
            { label: "L4 Latency", value: "< 0.2 ms", tone: "good" },
            { label: "L7 Features", value: "WAF + Routes", tone: "good" },
            { label: "Drain Delay", value: "30 s", tone: "good" },
            { label: "Deploy 502s", value: "0%", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "private-connectivity-peering",
      moduleId: "cloud-networking",
      number: 4,
      title: "PrivateLink, VPC Peering & Transit Gateway",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "You have 12 VPCs across teams and need to expose a shared Kafka cluster and SaaS APIs without traversing the public internet or creating an O(N²) peering mesh.",
      youWillLearn: [
        "Why VPC Peering doesn't scale past ~5 VPCs (non-transitive, O(N²) mesh)",
        "How Transit Gateway acts as a regional hub-and-spoke router",
        "How PrivateLink exposes a single service endpoint without CIDR overlap issues",
      ],
      deepDive: {
        overview:
          "Connecting VPCs naively with point-to-point VPC Peering creates N×(N-1)/2 connections because peering is non-transitive (A->B and B->C does not let A reach C). Transit Gateway centralizes routing as a hub, while AWS PrivateLink (Interface VPC Endpoints) projects a single service's ENI directly into consumer VPCs—even if both VPCs use overlapping 10.0.0.0/16 CIDRs.",
        productionCode: {
          title: "Terraform: Interface VPC Endpoint (PrivateLink) for Secrets Manager",
          language: "hcl",
          code: `resource "aws_vpc_endpoint" "secrets" {
  vpc_id              = aws_vpc.app.id
  service_name        = "com.amazonaws.us-east-1.secretsmanager"
  vpc_endpoint_type   = "Interface"
  subnet_ids          = aws_subnet.private[*].id
  security_group_ids  = [aws_security_group.vpce.id]
  private_dns_enabled = true
}`,
        },
        tradeoffs: [
          {
            option: "PrivateLink (VPC Endpoint Service)",
            pros: "Zero CIDR overlap conflicts, unidirectional access (consumer -> provider only), stays on AWS backbone.",
            cons: "Per-hour + per-GB cost ($0.01/GB); TCP-only via NLB.",
          },
          {
            option: "Transit Gateway (TGW)",
            pros: "Transitive hub-and-spoke routing across hundreds of VPCs and on-prem Direct Connect/VPN.",
            cons: "Requires non-overlapping CIDRs; $0.05/hr per attachment + $0.02/GB data processing.",
          },
        ],
        pitfalls: [
          "Forgetting `private_dns_enabled = true` on Interface Endpoints — SDKs continue resolving public IPs and routing over NAT.",
          "Attaching overlapping 10.0.0.0/16 VPCs to a Transit Gateway causes ambiguous route tables.",
          "Enabling VPC Flow Logs only after an incident — always log REJECT traffic to debug security group vs. NACL drops.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Peering Mesh",
          title: "The O(N²) VPC Peering Spaghetti",
          description: "With 12 VPCs, point-to-point peering requires 66 connections and strict non-overlapping CIDRs.",
          body: [
            "VPC Peering is simple for 2 VPCs, but it is non-transitive: if App-VPC peers with Shared-VPC, and Shared-VPC peers with Data-VPC, App-VPC still cannot reach Data-VPC.",
            "Connecting 12 VPCs in a full mesh requires 12 × 11 / 2 = 66 peering links and 66 route table updates—plus one overlapping CIDR breaks everything.",
          ],
          nodes: [
            { id: "v1", label: "App VPC 1", sublabel: "10.1.0.0/16", kind: "server", x: 18, y: 24, status: "warning" },
            { id: "v2", label: "App VPC 2", sublabel: "10.2.0.0/16", kind: "server", x: 82, y: 24, status: "warning" },
            { id: "v3", label: "Data VPC", sublabel: "10.3.0.0/16", kind: "database", x: 18, y: 76, status: "warning" },
            { id: "v4", label: "ML VPC", sublabel: "10.0.0.0/16 (Overlap!)", kind: "worker", x: 82, y: 76, status: "error", badge: "CIDR Clash" },
          ],
          edges: [
            { id: "e1", from: "v1", to: "v2", active: true, variant: "bottleneck", packets: 1 },
            { id: "e2", from: "v1", to: "v3", active: true, variant: "bottleneck", packets: 1 },
            { id: "e3", from: "v2", to: "v3", active: true, variant: "bottleneck", packets: 1 },
            { id: "e4", from: "v1", to: "v4", label: "Blocked", active: true, variant: "error", packets: 1 },
          ],
          metrics: [
            { label: "Peering Links", value: "66 (O(N²))", tone: "bad" },
            { label: "Transitive?", value: "No", tone: "bad" },
            { label: "CIDR Overlap", value: "Fails", tone: "bad" },
            { label: "Auditability", value: "Low", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Hub & PrivateLink",
          title: "Transit Gateway Hub + PrivateLink Services",
          changes: ["+ TGW Hub (12 links)", "+ PrivateLink ENI", "~ 0 public internet"],
          description: "Transit Gateway connects non-overlapping VPCs in O(N), while PrivateLink exposes services even across overlapping CIDRs.",
          body: [
            "Replacing the mesh with a Transit Gateway reduces 66 links to 12 attachments, giving transitive routing between VPCs and on-prem Direct Connect.",
            "For shared SaaS or ML APIs with overlapping CIDRs, PrivateLink projects a private ENI (`10.1.5.20`) straight into the consumer VPC backed by an NLB in the provider VPC.",
          ],
          nodes: [
            { id: "v1", label: "App VPC 1", sublabel: "10.1.0.0/16", kind: "server", x: 16, y: 28, status: "success" },
            { id: "v3", label: "Data VPC", sublabel: "10.3.0.0/16", kind: "database", x: 16, y: 74, status: "success" },
            { id: "tgw", label: "Transit Gateway", sublabel: "O(N) Hub Router", kind: "router", x: 52, y: 50, status: "active", badge: "Transitive" },
            { id: "pl", label: "PrivateLink ENI", sublabel: "Overlap-Safe", kind: "router", x: 84, y: 28, status: "success", badge: "1-Way" },
          ],
          edges: [
            { id: "e1", from: "v1", to: "tgw", label: "Attach", active: true, variant: "fast", packets: 2 },
            { id: "e2", from: "v3", to: "tgw", label: "Attach", active: true, variant: "fast", packets: 2 },
            { id: "e3", from: "v1", to: "pl", label: "PrivateLink", active: true, variant: "fast", packets: 2 },
          ],
          metrics: [
            { label: "Links Needed", value: "12 (O(N))", tone: "good" },
            { label: "Internet Exposure", value: "0%", tone: "good" },
            { label: "Overlap Safe", value: "PrivateLink", tone: "good" },
            { label: "Throughput", value: "50+ Gbps", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "recap",
          shortTitle: "Recap",
          title: "Choosing Private Connectivity",
          description: "Match VPC Peering, Transit Gateway, and PrivateLink to your scale and CIDR constraints.",
          takeaways: [
            "Use VPC Peering for 2–3 high-throughput VPCs in the same region (lowest per-GB cost).",
            "Use Transit Gateway when connecting 5+ VPCs or integrating on-prem Direct Connect / VPN.",
            "Use PrivateLink for SaaS/internal service exposure across accounts or overlapping CIDRs.",
          ],
          nodes: [
            { id: "peer", label: "VPC Peering", sublabel: "2–3 VPCs · Lowest $", kind: "router", x: 20, y: 50, status: "success" },
            { id: "tgw", label: "Transit Gateway", sublabel: "5+ VPCs · Hub", kind: "router", x: 50, y: 50, status: "success" },
            { id: "pl", label: "PrivateLink", sublabel: "Service-only · Overlap OK", kind: "router", x: 80, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "peer", to: "tgw", active: false },
            { id: "e2", from: "tgw", to: "pl", active: false },
          ],
          metrics: [
            { label: "Mesh Complexity", value: "Eliminated", tone: "good" },
            { label: "Backbone Only", value: "100%", tone: "good" },
            { label: "DNS Override", value: "Private DNS", tone: "good" },
            { label: "Security", value: "Zero Public IP", tone: "good" },
          ],
        },
      ],
    },
    {
      slug: "cdn-caching-origin-shield",
      moduleId: "cloud-networking",
      number: 5,
      title: "CDN Edge Caching & Origin Shielding",
      durationMin: 7,
      difficulty: "Intermediate",
      scenario: "A viral product launch sends 80,000 RPS to your catalog API. Even with a CDN enabled, 40% of requests miss cache and crush your origin database. Why?",
      youWillLearn: [
        "How cache key bloat (headers, cookies, query strings) destroys Cache Hit Ratio",
        "How Origin Shield collapses regional PoP misses into a single origin fetch",
        "How Stale-While-Revalidate prevents thundering herds on TTL expiry",
      ],
      deepDive: {
        overview:
          "A CDN's value is measured by Cache Hit Ratio (CHR). If your cache key includes `Cookie`, `User-Agent`, or marketing query params (`?utm_source=...`), every user gets a unique cache key and misses to origin. Adding an Origin Shield tier between 200 Edge PoPs and your origin collapses concurrent misses into 1 request.",
        productionCode: {
          title: "HTTP Cache-Control Header for Edge + Stale-While-Revalidate",
          language: "http",
          code: `Cache-Control: public, max-age=60, s-maxage=300, stale-while-revalidate=60
Vary: Accept-Encoding`,
        },
        tradeoffs: [
          {
            option: "Edge PoPs + Origin Shield",
            pros: "Collapses global cache misses into 1 regional shield fetch; boosts CHR from ~60% to 98%+.",
            cons: "Adds 1 extra internal hop (~15–25 ms) on a true cold cache miss.",
          },
          {
            option: "Direct Edge -> Origin (No Shield)",
            pros: "Slightly lower cold-miss latency.",
            cons: "200 PoPs independently miss on the same object, multiplying origin load by 200x.",
          },
        ],
        pitfalls: [
          "Forwarding all cookies or `Authorization` headers in the cache key turns your CDN into an expensive pass-through proxy.",
          "Using `Vary: *` or `Vary: User-Agent` fragments the cache into thousands of copies.",
          "Forgetting `stale-while-revalidate` causes a thundering herd spike every time a popular key's TTL expires.",
        ],
      },
      steps: [
        {
          id: "s1",
          chapter: "problem",
          shortTitle: "Cache Miss Storm",
          title: "80k RPS Viral Spike Overwhelms Origin",
          description: "200 Edge PoPs forward cache misses with ?utm_source=... query strings directly to the origin ALB.",
          body: [
            "Marketing shares a link with `?utm_source=twitter&fbclid=123`. Because your CDN cache key includes all query parameters and cookies, every visitor misses the cache.",
            "200 Edge PoPs each open connections to your origin ALB, sending 32,000 RPS of identical catalog queries straight to RDS.",
          ],
          nodes: [
            { id: "users", label: "80k RPS Users", sublabel: "?utm_source=...", kind: "client", x: 14, y: 50, status: "active" },
            { id: "edge", label: "200 Edge PoPs", sublabel: "60% CHR (Fragmented)", kind: "cache", x: 48, y: 50, status: "warning", badge: "40% Miss" },
            { id: "origin", label: "Origin + RDS", sublabel: "32k RPS Hit!", kind: "database", x: 84, y: 50, status: "error", badge: "CPU 100%" },
          ],
          edges: [
            { id: "e1", from: "users", to: "edge", label: "80k RPS", active: true, variant: "normal", packets: 3 },
            { id: "e2", from: "edge", to: "origin", label: "32k RPS miss", active: true, variant: "bottleneck", packets: 4 },
          ],
          metrics: [
            { label: "Cache Hit Ratio", value: "60%", tone: "bad" },
            { label: "Origin RPS", value: "32,000", tone: "bad" },
            { label: "Origin CPU", value: "100%", tone: "bad" },
            { label: "Egress Cost", value: "High", tone: "warn" },
          ],
        },
        {
          id: "s2",
          chapter: "walkthrough",
          shortTitle: "Normalized Key + Shield",
          title: "Normalize Cache Keys & Add Origin Shield",
          changes: ["+ Strip utm_* & cookies", "+ Origin Shield tier", "~ CHR 60% -> 98.5%"],
          description: "Stripping tracking params unifies the cache key, and Origin Shield coalesces misses from all 200 PoPs.",
          body: [
            "We configure the CDN Cache Policy to ignore cookies and `utm_*`/`fbclid` query params, keeping only `product_id` and `Accept-Encoding`.",
            "Next, we enable Origin Shield in `us-east-1`. When 50 PoPs miss on `/catalog/42` simultaneously, they all hit the Shield, which collapses them into 1 origin request.",
          ],
          nodes: [
            { id: "users", label: "80k RPS Users", sublabel: "Normalized Key", kind: "client", x: 14, y: 50, status: "active" },
            { id: "edge", label: "200 Edge PoPs", sublabel: "98.5% Edge Hit", kind: "cache", x: 42, y: 50, status: "success", badge: "98.5% CHR" },
            { id: "shield", label: "Origin Shield", sublabel: "Request Coalescing", kind: "cache", x: 66, y: 50, status: "active", badge: "Collapse" },
            { id: "origin", label: "Origin + RDS", sublabel: "120 RPS", kind: "database", x: 88, y: 50, status: "success", badge: "CPU 8%" },
          ],
          edges: [
            { id: "e1", from: "users", to: "edge", label: "80k RPS", active: true, variant: "fast", packets: 3 },
            { id: "e2", from: "edge", to: "shield", label: "1.2k misses", active: true, variant: "normal", packets: 1 },
            { id: "e3", from: "shield", to: "origin", label: "120 RPS", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "Cache Hit Ratio", value: "98.5%", tone: "good" },
            { label: "Origin RPS", value: "120", tone: "good" },
            { label: "Origin CPU", value: "8%", tone: "good" },
            { label: "Edge Latency", value: "14 ms", tone: "good" },
          ],
        },
        {
          id: "s3",
          chapter: "recap",
          shortTitle: "Recap",
          title: "CDN Optimization Checklist",
          description: "Protect origins with strict cache keys, Origin Shield, and stale-while-revalidate.",
          takeaways: [
            "Whitelist only the exact query params and headers needed for the response in your Cache Key.",
            "Enable Origin Shield + Request Coalescing so 200 PoPs never stampede your origin on a cold key.",
            "Set `stale-while-revalidate` and `stale-if-error` so users get instant cached responses during background refresh or origin blips.",
          ],
          nodes: [
            { id: "edge", label: "Edge PoP", sublabel: "Strict Cache Key", kind: "cache", x: 24, y: 50, status: "success" },
            { id: "shield", label: "Origin Shield", sublabel: "Coalesced Fetch", kind: "cache", x: 54, y: 50, status: "success" },
            { id: "origin", label: "Origin", sublabel: "Protected", kind: "server", x: 84, y: 50, status: "success" },
          ],
          edges: [
            { id: "e1", from: "edge", to: "shield", label: "Misses", active: true, variant: "fast", packets: 1 },
            { id: "e2", from: "shield", to: "origin", label: "1x Fetch", active: true, variant: "fast", packets: 1 },
          ],
          metrics: [
            { label: "CHR Target", value: "> 95%", tone: "good" },
            { label: "Thundering Herd", value: "Prevented", tone: "good" },
            { label: "Origin Load", value: "-99%", tone: "good" },
            { label: "Egress Savings", value: "Massive", tone: "good" },
          ],
        },
      ],
    },
  ],
};
