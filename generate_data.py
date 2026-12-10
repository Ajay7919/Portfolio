import csv
import math
import random
from datetime import datetime, timedelta

random.seed(42)

# Exact 265-Sensor Br. No. 248 Godavari Arch Bridge Layout (28 Spans):
# Tier 1 (All 28 spans):
#   - 2 Deck Accelerometers (0.25L, 0.75L) x 28 = 56
#   - 2 Hanger Accelerometers (5A, 5C) x 28      = 56
#   - 4 Hanger Load Cells (3A, 4B, 3C, 4D) x 28 = 112
#   - 1 Pier Cap Tiltmeter per span x 28        = 28
# Tier 2 (3 Selected Spans: 2, 14, 20):
#   - 2 Arch-Rib Accelerometers (2A, 2B) x 3    = 6
#   - 2 Joint/Bearing VW Displacement x 3       = 6
#   - 1 MaxiMet 500 Weather Station             = 1
# TOTAL = 56 + 56 + 112 + 28 + 6 + 6 + 1 = 265 sensors

nodes = []
tier2_spans = {2, 14, 20}
span_width = (1860 - 60) / 28.0

for sp in range(1, 29):
    x0 = 60 + (sp - 1) * span_width
    gw = f"Gateway-{(sp - 1) // 4 + 1}" + (" (Span 10 Repeater)" if 9 <= sp <= 12 else " (Span 20 Main)" if 17 <= sp <= 20 else "")
    is_crit_span = sp == 1
    is_inact_node = sp == 2

    # 2 Deck Accelerometers (0.25L, 0.75L)
    for idx, (frac, lbl) in enumerate([(0.25, "Deck 0.25L"), (0.75, "Deck 0.75L")], start=1):
        status = "Critical" if (is_crit_span and idx == 1) else ("Inactive" if (is_inact_node and idx == 2) else "Active")
        offset = 192 if status == "Critical" else (36 if status == "Inactive" else 0)
        nodes.append({
            "node_id": f"ACC-S{sp:02d}-D{idx}",
            "channel_id": f"ls-s{sp:02d}-deck-{idx}",
            "sensor_type": "Vibration",
            "span": sp,
            "pier_dist_m": round(frac * 91.75, 1),
            "level": lbl,
            "gateway": gw,
            "firmware": "3.15",
            "status": status,
            "x_coord": round(x0 + frac * span_width, 1),
            "y_coord": 340,
            "last_seen_offset_hrs": offset,
        })

    # 2 Hanger Accelerometers (5A, 5C)
    for idx, lbl in enumerate(["Hanger 5A", "Hanger 5C"], start=1):
        frac = 0.42 if idx == 1 else 0.58
        status = "Critical" if (is_crit_span and idx == 2) else "Active"
        offset = 192 if status == "Critical" else 0
        nodes.append({
            "node_id": f"ACC-S{sp:02d}-H{idx}",
            "channel_id": f"ls-s{sp:02d}-hng-{idx}",
            "sensor_type": "Vibration",
            "span": sp,
            "pier_dist_m": round(frac * 91.75, 1),
            "level": lbl,
            "gateway": gw,
            "firmware": "3.15",
            "status": status,
            "x_coord": round(x0 + frac * span_width, 1),
            "y_coord": 268,
            "last_seen_offset_hrs": offset,
        })

    # 4 Hanger Load Cells (3A, 4B, 3C, 4D)
    for idx, (frac, lbl) in enumerate([(0.30, "Hanger 3A"), (0.38, "Hanger 4B"), (0.62, "Hanger 3C"), (0.70, "Hanger 4D")], start=1):
        nodes.append({
            "node_id": f"LC-S{sp:02d}-{idx}",
            "channel_id": f"adc-s{sp:02d}-lc-{idx}",
            "sensor_type": "Load Cell",
            "span": sp,
            "pier_dist_m": round(frac * 91.75, 1),
            "level": lbl,
            "gateway": "Bridge Things IoT (4G)",
            "firmware": "2.08",
            "status": "Active",
            "x_coord": round(x0 + frac * span_width, 1),
            "y_coord": 292,
            "last_seen_offset_hrs": 0,
        })

    # 1 Pier Cap Tiltmeter
    nodes.append({
        "node_id": f"TL-P{sp:02d}",
        "channel_id": f"ls-p{sp:02d}-tlt-1",
        "sensor_type": "Tilt",
        "span": sp,
        "pier_dist_m": 0.0,
        "level": f"Pier Cap P{sp}",
        "gateway": gw,
        "firmware": "3.12",
        "status": "Active",
        "x_coord": round(x0, 1),
        "y_coord": 410,
        "last_seen_offset_hrs": 0,
    })

    # Tier 2 Enhanced Spans (2, 14, 20): 2 Arch-Rib Accelerometers + 2 Joint/Bearing Displacement
    if sp in tier2_spans:
        for idx, (frac, lbl) in enumerate([(0.28, "Arch Rib 2A"), (0.72, "Arch Rib 2B")], start=1):
            nodes.append({
                "node_id": f"ARB-S{sp:02d}-{idx}",
                "channel_id": f"ls-s{sp:02d}-arch-{idx}",
                "sensor_type": "Vibration",
                "span": sp,
                "pier_dist_m": round(frac * 91.75, 1),
                "level": lbl,
                "gateway": gw,
                "firmware": "3.15",
                "status": "Active",
                "x_coord": round(x0 + frac * span_width, 1),
                "y_coord": 212,
                "last_seen_offset_hrs": 0,
            })
        for idx, (frac, lbl) in enumerate([(0.02, f"Expansion Joint P{sp}"), (0.98, f"Bearing P{sp+1}")], start=1):
            nodes.append({
                "node_id": f"DS-S{sp:02d}-{idx}",
                "channel_id": f"ls-s{sp:02d}-disp-{idx}",
                "sensor_type": "Displacement",
                "span": sp,
                "pier_dist_m": round(frac * 91.75, 1),
                "level": lbl,
                "gateway": gw,
                "firmware": "3.14",
                "status": "Active",
                "x_coord": round(x0 + frac * span_width, 1),
                "y_coord": 352,
                "last_seen_offset_hrs": 0,
            })

# 1 MaxiMet 500 Weather Station on Span 10
nodes.append({
    "node_id": "WS-500-S10",
    "channel_id": "maximet-500-env-1",
    "sensor_type": "Weather",
    "span": 10,
    "pier_dist_m": 45.9,
    "level": "Deck Weather Pole",
    "gateway": "Gateway-3 (Span 10 Repeater)",
    "firmware": "4.02",
    "status": "Active",
    "x_coord": round(60 + 9.5 * span_width, 1),
    "y_coord": 318,
    "last_seen_offset_hrs": 0,
})

assert len(nodes) == 265, f"Expected 265 sensors, got {len(nodes)}"

with open("Nodes_Metadata.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=nodes[0].keys())
    writer.writeheader()
    writer.writerows(nodes)

# 2. SENSOR TELEMETRY (72 Hours Hourly across all 265 sensors = ~18,900 rows)
end_time = datetime(2026, 12, 3, 15, 0)
timestamps = [end_time - timedelta(hours=i) for i in range(72)][::-1]

telemetry_fields = [
    "timestamp", "node_id", "span", "pga_max_axis", "frequency_hz",
    "displacement_mm", "tilt_deg", "load_kn", "wind_speed_ms",
    "temperature_c", "train_event_flag"
]

with open("Sensor_Telemetry.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=telemetry_fields)
    writer.writeheader()
    for node in nodes:
        cutoff = end_time - timedelta(hours=node["last_seen_offset_hrs"])
        for ts in timestamps:
            if ts > cutoff:
                continue
            hour_angle = (ts.hour - 14) / 24.0 * 2 * math.pi
            temp_c = round(29.5 + 6.5 * math.cos(hour_angle) + random.gauss(0, 0.35), 2)
            is_train = (ts.hour in [4, 10, 16, 22]) and (random.random() > 0.35)

            pga = freq = disp = tilt = load_kn = wind = ""
            stype = node["sensor_type"]
            if stype == "Vibration":
                base_pga = 54.0 if not is_train else random.uniform(165.0, 295.0)
                pga = round(max(12.0, base_pga + random.gauss(0, 14.0)), 2)
                stiffness_drop = -2.1 if node["span"] == 14 else 0.0
                freq = round(24.8 - 0.04 * (temp_c - 28.0) + stiffness_drop + random.gauss(0, 0.35), 4)
            elif stype == "Displacement":
                disp = round(14.2 + 0.45 * (temp_c - 28.0) + (1.8 if is_train else 0.0) + random.gauss(0, 0.25), 2)
            elif stype == "Tilt":
                tilt = round(0.012 + 0.0015 * (temp_c - 28.0) + random.gauss(0, 0.002), 4)
            elif stype == "Load Cell":
                load_kn = round(68.5 + (38.0 if is_train else 0.0) + 0.25 * (temp_c - 28.0) + random.gauss(0, 2.4), 2)
            elif stype == "Weather":
                wind = round(max(0.5, 6.2 + 3.1 * math.sin(hour_angle) + random.gauss(0, 1.4)), 2)

            writer.writerow({
                "timestamp": ts.strftime("%Y-%m-%d %H:%M:%S"),
                "node_id": node["node_id"],
                "span": node["span"],
                "pga_max_axis": pga,
                "frequency_hz": freq,
                "displacement_mm": disp,
                "tilt_deg": tilt,
                "load_kn": load_kn,
                "wind_speed_ms": wind,
                "temperature_c": temp_c,
                "train_event_flag": 1 if is_train else 0,
            })

# 3. ALARMS LOG (5-Level Mercuro Severity Hierarchy)
alarms = [
    {"alarm_id": "ALM-901", "timestamp": "2026-11-25 15:00:00", "node_id": "ACC-S01-D1", "span": 1, "severity": "CRITICAL", "rule_triggered": "Heartbeat Timeout (>24h Offline)", "metric_value": 192.0, "threshold": 24.0, "status": "Open"},
    {"alarm_id": "ALM-902", "timestamp": "2026-11-25 15:00:00", "node_id": "ACC-S01-H2", "span": 1, "severity": "CRITICAL", "rule_triggered": "Heartbeat Timeout (>24h Offline)", "metric_value": 192.0, "threshold": 24.0, "status": "Open"},
    {"alarm_id": "ALM-903", "timestamp": "2026-12-02 03:00:00", "node_id": "ACC-S02-D2", "span": 2, "severity": "INFO", "rule_triggered": "Packet Latency > 12h (LoRa Retry)", "metric_value": 36.0, "threshold": 12.0, "status": "Acknowledged"},
    {"alarm_id": "ALM-904", "timestamp": "2026-12-03 10:00:00", "node_id": "ACC-S02-H1", "span": 2, "severity": "MEDIUM", "rule_triggered": "PGA Dynamic Peak > 250 mg", "metric_value": 284.6, "threshold": 250.0, "status": "Resolved"},
    {"alarm_id": "ALM-905", "timestamp": "2026-12-03 14:00:00", "node_id": "ARB-S14-1", "span": 14, "severity": "HIGH", "rule_triggered": "Modal Frequency Drift (-2.1 Hz vs Baseline)", "metric_value": 22.4, "threshold": 23.5, "status": "Open"},
    {"alarm_id": "ALM-906", "timestamp": "2026-12-03 14:30:00", "node_id": "LC-S14-2", "span": 14, "severity": "LOW", "rule_triggered": "Cable Axial Load Surge > 105 kN", "metric_value": 109.4, "threshold": 105.0, "status": "Acknowledged"},
]

with open("Alarms_Log.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=alarms[0].keys())
    writer.writeheader()
    writer.writerows(alarms)

print(f"SUCCESS: Created {len(nodes)}-sensor Nodes_Metadata.csv, Sensor_Telemetry.csv, and Alarms_Log.csv")
