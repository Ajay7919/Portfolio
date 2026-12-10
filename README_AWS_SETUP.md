# Connecting Clove Mercuro BHMS to AWS Cloud Platform

This folder contains [template.yaml](file:///c:/clove%20Mercuto/aws/template.yaml), a ready-to-deploy AWS CloudFormation template that provisions the full backend pipeline:

`LoRa / 4G Gateways (MQTT) → AWS IoT Core → Ingestion Lambda (Bounds Check + Auto-Alarms) → DynamoDB → API Gateway (HTTPS + CORS) → Clove Mercuro Dashboard`

## Step 1: Deploy in AWS Console (No CLI Required)
1. Sign in to the **AWS Console** and open **CloudFormation → Create stack → With new resources (standard)**.
2. Choose **Upload a template file** and select `C:\clove Mercuto\aws\template.yaml`.
3. Set **Stack name** to `clove-mercuro-bhms` and keep **AllowedOrigin** as `https://ajay7919.github.io` (or your custom domain).
4. Check **"I acknowledge that AWS CloudFormation might create IAM resources"** and click **Submit**.
5. Wait ~2 minutes for status `CREATE_COMPLETE`, then open the **Outputs** tab and copy **`TelemetryApiUrl`**.

## Step 2: Connect Your Gateways (MQTT)
Configure your Worldsensing / 4G edge gateways to publish JSON sensor payloads to AWS IoT Core on topic:
- `godavari/bridge248/<node_id>/telemetry`

Example payload:
```json
{
  "node_id": "VM-177607",
  "span": 14,
  "pga_max_axis": 64.2,
  "frequency_hz": 22.61,
  "temperature_c": 31.4,
  "train_event_flag": 0
}
```

## Step 3: Connect the Dashboard to AWS
1. Open your dashboard (`https://ajay7919.github.io/Portfolio/` or `http://localhost:8765/`).
2. In the **Cloud API** bar, paste your **`TelemetryApiUrl`** (`https://<api-id>.execute-api.<region>.amazonaws.com/telemetry`).
3. Click **Fetch Cloud API** — `amazonaws.com` is already in **Firewall 2 (Trusted Cloud API Domains)**, so the dashboard will validate, quarantine any out-of-range packets, and render your live AWS telemetry immediately.

## Step 4: Attach Edge WAF (Optional)
Attach [aws_waf_acl.json](file:///c:/clove%20Mercuto/security/aws_waf_acl.json) to CloudFront / API Gateway for rate-limiting and AWS Managed WAF rules.
