# Clove Mercuro BHMS — 3-Firewall Security Architecture

Because **GitHub Pages** (`https://ajay7919.github.io/Portfolio/`) is public static hosting, server-side IP filtering and login authentication cannot run on GitHub Pages alone. This project implements a **3-Firewall Defense-in-Depth** design:

## Firewall 1 — In-App Data, Payload & CSP Firewall (`index.html` + `app.jsx`)
- **Content-Security-Policy (CSP):** Restricts scripts to `self` + pinned CDNs, disables `object-src`, locks `base-uri` / `form-action`, and sets `referrer: no-referrer`.
- **Upload & Payload Sanitizer:** Enforces `.csv` / `.json` extension allowlist, `10 MB` max size, `100,000` row cap, strips prototype-pollution keys (`__proto__`, `constructor`, `prototype`), and strips `<script>` / `javascript:` / inline event handlers.
- **Telemetry Sanity & Quarantine:** Validates incoming sensor rows against Godavari Bridge 248 physical limits (`PGA 0–2000 mg`, `Freq 0.1–1000 Hz`, `Disp -100–100 mm`, `Tilt -90–90°`, `Load 0–150 kN`, `Wind 0–60 m/s`, `Temp -40–80°C`) and quarantines out-of-range packets in the **Security & Firewalls** tab.

## Firewall 2 — Edge WAF & Rate Limiting (`security/aws_waf_acl.json`, `security/cloudflare_waf_rules.json`)
- **AWS WAFv2 (`aws_waf_acl.json`):** Attach to AWS CloudFront / API Gateway in front of your AWS telemetry API (`RateLimitPerIP`, `AWSManagedRulesCommonRuleSet`, `AWSManagedRulesKnownBadInputsRuleSet`, `AWSManagedRulesSQLiRuleSet`).
- **Cloudflare WAF (`cloudflare_waf_rules.json`):** Point a custom domain through Cloudflare Proxy (orange cloud) to enforce rate limiting (60 req/min), threat-score challenges, and read-only HTTP methods on static assets.

## Firewall 3 — Zero-Trust Access Gate (`cloudflare_waf_rules.json` / AWS Cognito)
- Enable **Cloudflare Access** (Zero Trust → Access → Applications) in front of your custom domain, allowing only verified `@clovetechnologies.com` or `@scr.indianrailways.gov.in` emails (with OTP or Google/Microsoft SSO) before any browser request reaches the dashboard.

## Firewall 4 — Rate-Limit & Replay-Attack Guard (`app.jsx`)
- **Burst Rate Limiter:** Caps Cloud API and file-upload bursts to `10` requests per `60` seconds.
- **Replay Deduplication:** Tracks `(node_id, timestamp)` signatures on incoming telemetry packets and drops duplicate replay packets so compromised gateways cannot skew charts or KPIs.

## Firewall 5 — Schema Signature & SHA-256 Integrity Guard (`app.jsx`)
- **Schema Signature Check:** Validates `node_id` format (`^[A-Za-z0-9_-]{3,32}$`) and caps column counts (`<= 100`).
- **SHA-256 Integrity Fingerprint:** Computes a WebCrypto `SHA-256` hash on loaded datasets for tamper-evident engineering reports.
