import csv
import math
import random
from datetime import datetime, timedelta

random.seed(42)

# 1. NODES METADATA (All 5 BHMS Sensor Types from Godavari Bridge 248 Methodology)
nodes = [
    # Triaxial MEMS Accelerometers (Vibration)
    {"node_id": "VM-177627", "channel_id": "ls-177627hw-pga-1", "sensor_type": "Vibration", "span": 1, "pier_dist_m": 12.4, "level": "Arch Crown", "gateway": "Gateway-1", "firmware": "3.15", "status": "Critical", "x_coord": 140, "y_coord": 210, "last_seen_offset_hrs": 192},
    {"node_id": "VM-177628", "channel_id": "ls-177628hw-pga-1", "sensor_type": "Vibration", "span": 1, "pier_dist_m": 48.5, "level": "Deck 0.50L", "gateway": "Gateway-1", "firmware": "3.15", "status": "Critical", "x_coord": 185, "y_coord": 340, "last_seen_offset_hrs": 192},
    {"node_id": "VM-177541", "channel_id": "ls-177541hw-pga-1", "sensor_type": "Vibration", "span": 2, "pier_dist_m": 48.8, "level": "Hanger 12", "gateway": "Gateway-2", "firmware": "3.15", "status": "Active", "x_coord": 330, "y_coord": 270, "last_seen_offset_hrs": 0},
    {"node_id": "VM-177765", "channel_id": "ls-177765hw-pga-1", "sensor_type": "Vibration", "span": 2, "pier_dist_m": 72.0, "level": "Hanger 18", "gateway": "Gateway-2", "firmware": "3.15", "status": "Active", "x_coord": 390, "y_coord": 270, "last_seen_offset_hrs": 0},
    {"node_id": "VM-177789", "channel_id": "ls-177789hw-pga-1", "sensor_type": "Vibration", "span": 2, "pier_dist_m": 85.2, "level": "Deck 0.75L", "gateway": "Gateway-2", "firmware": "3.15", "status": "Inactive", "x_coord": 430, "y_coord": 340, "last_seen_offset_hrs": 36},
    {"node_id": "VM-177793", "channel_id": "ls-177793hw-pga-1", "sensor_type": "Vibration", "span": 5, "pier_dist_m": 49.0, "level": "Arch Crown", "gateway": "Gateway-3 (Span 10 Repeater)", "firmware": "3.15", "status": "Active", "x_coord": 610, "y_coord": 195, "last_seen_offset_hrs": 0},
    {"node_id": "VM-177607", "channel_id": "ls-177607hw-pga-1", "sensor_type": "Vibration", "span": 14, "pier_dist_m": 48.7, "level": "Arch Crown", "gateway": "Gateway-5 (Span 20 Main)", "firmware": "3.15", "status": "Active", "x_coord": 1150, "y_coord": 195, "last_seen_offset_hrs": 0},

    # Vibrating Wire Displacement / Crackmeters (Expansion Joints & Bearings, 100 mm range)
    {"node_id": "DS-199115", "channel_id": "ls-199115vw-disp-1", "sensor_type": "Displacement", "span": 2, "pier_dist_m": 0.3, "level": "Expansion Joint P2", "gateway": "Gateway-2", "firmware": "3.14", "status": "Active", "x_coord": 255, "y_coord": 340, "last_seen_offset_hrs": 0},
    {"node_id": "DS-199210", "channel_id": "ls-199210vw-disp-2", "sensor_type": "Displacement", "span": 20, "pier_dist_m": 24.3, "level": "Bearing P20", "gateway": "Gateway-5 (Span 20 Main)", "firmware": "3.14", "status": "Active", "x_coord": 1520, "y_coord": 352, "last_seen_offset_hrs": 0},

    # 3-Axis MEMS Tiltmeters (Pier Cap Inclination)
    {"node_id": "TL-188201", "channel_id": "ls-188201hw-tlt-1", "sensor_type": "Tilt", "span": 8, "pier_dist_m": 0.0, "level": "Pier Cap P8", "gateway": "Gateway-3 (Span 10 Repeater)", "firmware": "3.12", "status": "Active", "x_coord": 820, "y_coord": 410, "last_seen_offset_hrs": 0},
    {"node_id": "TL-188209", "channel_id": "ls-188209hw-tlt-1", "sensor_type": "Tilt", "span": 25, "pier_dist_m": 97.5, "level": "Pier Cap P25", "gateway": "Gateway-5 (Span 20 Main)", "firmware": "3.12", "status": "Active", "x_coord": 1790, "y_coord": 410, "last_seen_offset_hrs": 0},

    # 150 kN Axial Load Cells (Wireless ADC on Hanger Cables)
    {"node_id": "LC-204101", "channel_id": "adc-204101-load-1", "sensor_type": "Load Cell", "span": 2, "pier_dist_m": 32.0, "level": "Hanger Cable C4", "gateway": "Bridge Things IoT (4G)", "firmware": "2.08", "status": "Active", "x_coord": 295, "y_coord": 292, "last_seen_offset_hrs": 0},
    {"node_id": "LC-204108", "channel_id": "adc-204108-load-2", "sensor_type": "Load Cell", "span": 14, "pier_dist_m": 64.5, "level": "Hanger Cable C16", "gateway": "Bridge Things IoT (4G)", "firmware": "2.08", "status": "Active", "x_coord": 1180, "y_coord": 285, "last_seen_offset_hrs": 0},

    # MaxiMet 500 Weather Station (Pole-mounted on Span 10)
    {"node_id": "WS-500101", "channel_id": "maximet-500-env-1", "sensor_type": "Weather", "span": 10, "pier_dist_m": 48.0, "level": "Deck Weather Pole", "gateway": "Gateway-3 (Span 10 Repeater)", "firmware": "4.02", "status": "Active", "x_coord": 960, "y_coord": 318, "last_seen_offset_hrs": 0},
]

with open("Nodes_Metadata.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=nodes[0].keys())
    writer.writeheader()
    writer.writerows(nodes)

# 2. SENSOR TELEMETRY (30 Days Hourly across all 5 sensor types)
end_time = datetime(2026, 12, 3, 15, 0)
timestamps = [end_time - timedelta(hours=i) for i in range(720)][::-1]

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
            temp_c = round(29.5 + 6.5 * math.cos(hour_angle) + random.gauss(0, 0.4), 2)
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

# 3. ALARMS LOG (5-Level Mercuro Severity Hierarchy: CRITICAL, HIGH, MEDIUM, LOW, INFO)
alarms = [
    {"alarm_id": "ALM-901", "timestamp": "2026-11-25 15:00:00", "node_id": "VM-177627", "span": 1, "severity": "CRITICAL", "rule_triggered": "Heartbeat Timeout (>24h Offline)", "metric_value": 192.0, "threshold": 24.0, "status": "Open"},
    {"alarm_id": "ALM-902", "timestamp": "2026-11-25 15:00:00", "node_id": "VM-177628", "span": 1, "severity": "CRITICAL", "rule_triggered": "Heartbeat Timeout (>24h Offline)", "metric_value": 192.0, "threshold": 24.0, "status": "Open"},
    {"alarm_id": "ALM-903", "timestamp": "2026-12-02 03:00:00", "node_id": "VM-177789", "span": 2, "severity": "INFO", "rule_triggered": "Packet Latency > 12h (LoRa Retry)", "metric_value": 36.0, "threshold": 12.0, "status": "Acknowledged"},
    {"alarm_id": "ALM-904", "timestamp": "2026-12-03 10:00:00", "node_id": "VM-177541", "span": 2, "severity": "MEDIUM", "rule_triggered": "PGA Dynamic Peak > 250 mg", "metric_value": 284.6, "threshold": 250.0, "status": "Resolved"},
    {"alarm_id": "ALM-905", "timestamp": "2026-12-03 14:00:00", "node_id": "VM-177607", "span": 14, "severity": "HIGH", "rule_triggered": "Modal Frequency Drift (-2.1 Hz vs Baseline)", "metric_value": 22.4, "threshold": 23.5, "status": "Open"},
    {"alarm_id": "ALM-906", "timestamp": "2026-12-03 14:30:00", "node_id": "LC-204108", "span": 14, "severity": "LOW", "rule_triggered": "Cable Axial Load Surge > 105 kN", "metric_value": 109.4, "threshold": 105.0, "status": "Acknowledged"},
]

with open("Alarms_Log.csv", "w", newline="") as f:
    writer = csv.DictWriter(f, fieldnames=alarms[0].keys())
    writer.writeheader()
    writer.writerows(alarms)

print("SUCCESS: Created 5-sensor Nodes_Metadata.csv, Sensor_Telemetry.csv, and Alarms_Log.csv")
