/* Clove Mercuro SHM & Universal Dataset Analyzer */

const EMBEDDED_NODES = [
  { node_id: "VM-177627", channel_id: "ls-177627hw-pga-1", sensor_type: "Vibration", span: 1, pier_dist_m: 12.4, level: "Arch Crown", gateway: "Gateway-1", firmware: "3.15", status: "Critical", x_coord: 140, y_coord: 210, last_seen_offset_hrs: 192 },
  { node_id: "VM-177628", channel_id: "ls-177628hw-pga-1", sensor_type: "Vibration", span: 1, pier_dist_m: 48.5, level: "Deck 0.50L", gateway: "Gateway-1", firmware: "3.15", status: "Critical", x_coord: 185, y_coord: 340, last_seen_offset_hrs: 192 },
  { node_id: "VM-177541", channel_id: "ls-177541hw-pga-1", sensor_type: "Vibration", span: 2, pier_dist_m: 48.8, level: "Hanger 12", gateway: "Gateway-2", firmware: "3.15", status: "Active", x_coord: 330, y_coord: 270, last_seen_offset_hrs: 0 },
  { node_id: "VM-177765", channel_id: "ls-177765hw-pga-1", sensor_type: "Vibration", span: 2, pier_dist_m: 72.0, level: "Hanger 18", gateway: "Gateway-2", firmware: "3.15", status: "Active", x_coord: 390, y_coord: 270, last_seen_offset_hrs: 0 },
  { node_id: "VM-177789", channel_id: "ls-177789hw-pga-1", sensor_type: "Vibration", span: 2, pier_dist_m: 85.2, level: "Deck 0.75L", gateway: "Gateway-2", firmware: "3.15", status: "Inactive", x_coord: 430, y_coord: 340, last_seen_offset_hrs: 36 },
  { node_id: "VM-177793", channel_id: "ls-177793hw-pga-1", sensor_type: "Vibration", span: 5, pier_dist_m: 49.0, level: "Arch Crown", gateway: "Gateway-3 (Span 10 Repeater)", firmware: "3.15", status: "Active", x_coord: 610, y_coord: 195, last_seen_offset_hrs: 0 },
  { node_id: "VM-177607", channel_id: "ls-177607hw-pga-1", sensor_type: "Vibration", span: 14, pier_dist_m: 48.7, level: "Arch Crown", gateway: "Gateway-5 (Span 20 Main)", firmware: "3.15", status: "Active", x_coord: 1150, y_coord: 195, last_seen_offset_hrs: 0 },
  { node_id: "DS-199115", channel_id: "ls-199115vw-disp-1", sensor_type: "Displacement", span: 2, pier_dist_m: 0.3, level: "Expansion Joint P2", gateway: "Gateway-2", firmware: "3.14", status: "Active", x_coord: 255, y_coord: 340, last_seen_offset_hrs: 0 },
  { node_id: "DS-199210", channel_id: "ls-199210vw-disp-2", sensor_type: "Displacement", span: 20, pier_dist_m: 24.3, level: "Bearing P20", gateway: "Gateway-5 (Span 20 Main)", firmware: "3.14", status: "Active", x_coord: 1520, y_coord: 352, last_seen_offset_hrs: 0 },
  { node_id: "TL-188201", channel_id: "ls-188201hw-tlt-1", sensor_type: "Tilt", span: 8, pier_dist_m: 0.0, level: "Pier Cap P8", gateway: "Gateway-3 (Span 10 Repeater)", firmware: "3.12", status: "Active", x_coord: 820, y_coord: 410, last_seen_offset_hrs: 0 },
  { node_id: "TL-188209", channel_id: "ls-188209hw-tlt-1", sensor_type: "Tilt", span: 25, pier_dist_m: 97.5, level: "Pier Cap P25", gateway: "Gateway-5 (Span 20 Main)", firmware: "3.12", status: "Active", x_coord: 1790, y_coord: 410, last_seen_offset_hrs: 0 },
  { node_id: "LC-204101", channel_id: "adc-204101-load-1", sensor_type: "Load Cell", span: 2, pier_dist_m: 32.0, level: "Hanger Cable C4", gateway: "Bridge Things IoT (4G)", firmware: "2.08", status: "Active", x_coord: 295, y_coord: 292, last_seen_offset_hrs: 0 },
  { node_id: "LC-204108", channel_id: "adc-204108-load-2", sensor_type: "Load Cell", span: 14, pier_dist_m: 64.5, level: "Hanger Cable C16", gateway: "Bridge Things IoT (4G)", firmware: "2.08", status: "Active", x_coord: 1180, y_coord: 285, last_seen_offset_hrs: 0 },
  { node_id: "WS-500101", channel_id: "maximet-500-env-1", sensor_type: "Weather", span: 10, pier_dist_m: 48.0, level: "Deck Weather Pole", gateway: "Gateway-3 (Span 10 Repeater)", firmware: "4.02", status: "Active", x_coord: 960, y_coord: 318, last_seen_offset_hrs: 0 }
];

const EMBEDDED_ALARMS = [
  { alarm_id: "ALM-901", timestamp: "2026-11-25 15:00:00", node_id: "VM-177627", span: 1, severity: "CRITICAL", rule_triggered: "Heartbeat Timeout (>24h Offline)", metric_value: 192.0, threshold: 24.0, status: "Open" },
  { alarm_id: "ALM-902", timestamp: "2026-11-25 15:00:00", node_id: "VM-177628", span: 1, severity: "CRITICAL", rule_triggered: "Heartbeat Timeout (>24h Offline)", metric_value: 192.0, threshold: 24.0, status: "Open" },
  { alarm_id: "ALM-903", timestamp: "2026-12-02 03:00:00", node_id: "VM-177789", span: 2, severity: "INFO", rule_triggered: "Packet Latency > 12h (LoRa Retry)", metric_value: 36.0, threshold: 12.0, status: "Acknowledged" },
  { alarm_id: "ALM-904", timestamp: "2026-12-03 10:00:00", node_id: "VM-177541", span: 2, severity: "MEDIUM", rule_triggered: "PGA Dynamic Peak > 250 mg", metric_value: 284.6, threshold: 250.0, status: "Resolved" },
  { alarm_id: "ALM-905", timestamp: "2026-12-03 14:00:00", node_id: "VM-177607", span: 14, severity: "HIGH", rule_triggered: "Modal Frequency Drift (-2.1 Hz vs Baseline)", metric_value: 22.4, threshold: 23.5, status: "Open" },
  { alarm_id: "ALM-906", timestamp: "2026-12-03 14:30:00", node_id: "LC-204108", span: 14, severity: "LOW", rule_triggered: "Cable Axial Load Surge > 105 kN", metric_value: 109.4, threshold: 105.0, status: "Acknowledged" }
];

const state = {
  nodes: [],
  telemetry: [],
  alarms: [],
  datasets: {}, // name -> { rows, columns, profiles }
  activeDatasetName: "",
  selectedNodeId: null,
  selectedSpan: null,
  selectedSensorType: "all",
  searchQuery: "",
  metric: "pga_max_axis",
  windowHours: "all",
  liveTimer: null,
  mode: "shm", // "shm" | "generic"
  projectTitle: "Godavari Arch Bridge (Br. No. 248)"
};

/* ---------- CSV & JSON Parsing ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let val = "";
  let inQuotes = false;
  const s = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"' && s[i + 1] === '"') {
        val += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        val += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(val.trim());
      val = "";
    } else if (ch === "\n") {
      row.push(val.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = [];
      val = "";
    } else {
      val += ch;
    }
  }
  if (val.length || row.length) {
    row.push(val.trim());
    if (row.some((c) => c !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => h.trim());
  return rows.slice(1).map((cols) => {
    const obj = {};
    headers.forEach((h, idx) => {
      const raw = cols[idx] ?? "";
      if (raw === "") {
        obj[h] = "";
      } else if (!Number.isNaN(Number(raw)) && raw !== "") {
        obj[h] = Number(raw);
      } else {
        obj[h] = raw;
      }
    });
    return obj;
  });
}

function normalizeKey(k) {
  return String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function detectTableRole(fileName, rows) {
  if (!rows.length) return "generic";
  const keys = new Set(Object.keys(rows[0]).map(normalizeKey));
  const lowerName = fileName.toLowerCase();
  if (lowerName.includes("nodes") || (keys.has("nodeid") && keys.has("xcoord") && keys.has("ycoord"))) {
    return "nodes";
  }
  if (lowerName.includes("alarm") || (keys.has("alarmid") && keys.has("ruletriggered"))) {
    return "alarms";
  }
  if (lowerName.includes("telemetry") || (keys.has("timestamp") && (keys.has("pgamaxaxis") || keys.has("frequencyhz") || keys.has("temperaturec")))) {
    return "telemetry";
  }
  return "generic";
}

/* ---------- Statistics & Regression Helpers ---------- */
function stats(nums) {
  if (!nums.length) return { count: 0, min: NaN, max: NaN, mean: NaN, median: NaN, std: NaN, q1: NaN, q3: NaN, outliers: 0 };
  const sorted = [...nums].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const mean = sorted.reduce((a, b) => a + b, 0) / count;
  const median = count % 2 ? sorted[(count - 1) / 2] : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
  const variance = sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count;
  const std = Math.sqrt(variance);
  const q1 = sorted[Math.floor((count - 1) * 0.25)];
  const q3 = sorted[Math.floor((count - 1) * 0.75)];
  const iqr = q3 - q1;
  const low = q1 - 1.5 * iqr;
  const high = q3 + 1.5 * iqr;
  const outliers = sorted.filter((v) => v < low || v > high).length;
  return { count, min, max, mean, median, std, q1, q3, outliers };
}

function linearRegression(points) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0, r: 0 };
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (const p of points) {
    sx += p.x;
    sy += p.y;
    sxx += p.x * p.x;
    syy += p.y * p.y;
    sxy += p.x * p.y;
  }
  const denom = n * sxx - sx * sx;
  if (denom === 0) return { slope: 0, intercept: sy / n, r2: 0, r: 0 };
  const slope = (n * sxy - sx * sy) / denom;
  const intercept = (sy - slope * sx) / n;
  const rDen = Math.sqrt((n * sxx - sx * sx) * (n * syy - sy * sy));
  const r = rDen === 0 ? 0 : (n * sxy - sx * sy) / rDen;
  return { slope, intercept, r2: r * r, r };
}

function profileDataset(rows) {
  if (!rows.length) return { columns: [], profiles: [], correlations: [] };
  const columns = Object.keys(rows[0]);
  const profiles = columns.map((col) => {
    const vals = rows.map((r) => r[col]).filter((v) => v !== "" && v !== null && v !== undefined);
    const nums = vals.filter((v) => typeof v === "number" && !Number.isNaN(v));
    const isNumeric = vals.length > 0 && nums.length / vals.length >= 0.8;
    const isDate = !isNumeric && vals.length > 0 && vals.slice(0, 15).every((v) => {
      const s = String(v).trim();
      return /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) && !Number.isNaN(Date.parse(s));
    });
    const type = isNumeric ? "numeric" : isDate ? "datetime" : "categorical";
    const missingPct = ((rows.length - vals.length) / rows.length) * 100;
    const unique = new Set(vals.map(String)).size;
    if (isNumeric) {
      const st = stats(nums);
      return { col, type, nonNull: vals.length, missingPct, unique, ...st };
    }
    const freq = new Map();
    vals.forEach((v) => freq.set(String(v), (freq.get(String(v)) || 0) + 1));
    let topVal = "—";
    let topCount = 0;
    freq.forEach((c, k) => { if (c > topCount) { topCount = c; topVal = k; } });
    return { col, type, nonNull: vals.length, missingPct, unique, topVal, outliers: 0 };
  });

  const numCols = profiles.filter((p) => p.type === "numeric" && p.unique > 1).map((p) => p.col);
  const correlations = [];
  for (let i = 0; i < numCols.length; i++) {
    for (let j = i + 1; j < numCols.length; j++) {
      const a = numCols[i];
      const b = numCols[j];
      const pts = [];
      for (const r of rows) {
        if (typeof r[a] === "number" && typeof r[b] === "number") pts.push({ x: r[a], y: r[b] });
      }
      if (pts.length >= 3) {
        const reg = linearRegression(pts);
        correlations.push({ a, b, r: reg.r, absR: Math.abs(reg.r) });
      }
    }
  }
  correlations.sort((x, y) => y.absR - x.absR);
  return { columns, profiles, correlations };
}

function fmt(val, digits = 2) {
  if (val === null || val === undefined || Number.isNaN(val)) return "—";
  return Number(val).toFixed(digits);
}

function statusBadge(status) {
  const s = String(status || "").toLowerCase();
  if (s === "active" || s === "resolved") return `<span class="badge badge-green">${status}</span>`;
  if (s === "inactive" || s === "warning" || s === "medium" || s === "acknowledged") return `<span class="badge badge-amber">${status}</span>`;
  if (s === "critical" || s === "high" || s === "open") return `<span class="badge badge-red">${status}</span>`;
  if (s === "low" || s === "info") return `<span class="badge badge-blue">${status}</span>`;
  return `<span class="badge badge-gray">${status || "—"}</span>`;
}

function pinColor(status) {
  const s = String(status || "").toLowerCase();
  if (s === "active") return "#22c55e";
  if (s === "inactive") return "#f59e0b";
  if (s === "critical") return "#ef4444";
  return "#38bdf8";
}

/* ---------- Filtered SHM Views ---------- */
function getFilteredNodes() {
  return state.nodes.filter((n) => {
    if (state.selectedNodeId && n.node_id !== state.selectedNodeId) return false;
    if (state.selectedSpan !== null && Number(n.span) !== Number(state.selectedSpan)) return false;
    if (state.selectedSensorType !== "all" && n.sensor_type !== state.selectedSensorType) return false;
    return true;
  });
}

function getFilteredTelemetry() {
  const allowedIds = new Set(getFilteredNodes().map((n) => n.node_id));
  let rows = state.telemetry.filter((t) => (!state.nodes.length || allowedIds.has(t.node_id)));
  if (state.windowHours !== "all" && rows.length) {
    const hrs = Number(state.windowHours);
    const maxTs = rows.reduce((m, r) => Math.max(m, Date.parse(r.timestamp) || 0), 0);
    const cutoff = maxTs - hrs * 3600 * 1000;
    rows = rows.filter((r) => (Date.parse(r.timestamp) || 0) >= cutoff);
  }
  return rows;
}

function getFilteredAlarms() {
  const allowedIds = new Set(getFilteredNodes().map((n) => n.node_id));
  return state.alarms.filter((a) => (!state.nodes.length || allowedIds.has(a.node_id)));
}

function renderPipelineStrip() {
  const el = document.getElementById("pipelineStrip");
  const gateways = new Set(state.nodes.map((n) => n.gateway).filter(Boolean)).size;
  const types = [...new Set(state.nodes.map((n) => n.sensor_type).filter(Boolean))];
  const openAlarms = state.alarms.filter((a) => String(a.status).toLowerCase() === "open").length;
  const isLive = Boolean(state.liveTimer);
  const liveLabel = isLive ? "Streaming (3s)" : "Standby";
  const streamCls = isLive ? "pipe-node pipe-streaming" : "pipe-node";

  el.innerHTML = `
    <div class="${streamCls}">
      <div class="pipe-stage">1. Field Sensors (LoRa)</div>
      <div class="pipe-title">${state.nodes.length} Multi-Type Nodes</div>
      <div class="pipe-detail">${types.join(" • ") || "Multi-sensor"}</div>
    </div>
    <div class="${streamCls}">
      <div class="pipe-stage">2. Edge Gateways (4G/MQTT)</div>
      <div class="pipe-title">${gateways} Gateways + Repeater</div>
      <div class="pipe-detail">LoRa collection &amp; local packet buffer</div>
    </div>
    <div class="${streamCls}">
      <div class="pipe-stage">3. AWS Cloud Platform</div>
      <div class="pipe-title">${state.telemetry.length.toLocaleString()} Time-Series Rows</div>
      <div class="pipe-detail">Encrypted MQTT → AWS time-series DB</div>
    </div>
    <div class="${streamCls}">
      <div class="pipe-stage">4. Mercuro 24/7 Monitor</div>
      <div class="pipe-title">${openAlarms} Open Alerts • ${liveLabel}</div>
      <div class="pipe-detail">Continuous thresholding &amp; reporting</div>
    </div>
  `;
}

/* ---------- Rendering: Overview & Twin ---------- */
function renderKPIs() {
  const el = document.getElementById("kpiGrid");
  const nodes = getFilteredNodes();
  const tel = getFilteredTelemetry();
  const alarms = getFilteredAlarms();

  const activeCount = nodes.filter((n) => String(n.status).toLowerCase() === "active").length;
  const critCount = nodes.filter((n) => String(n.status).toLowerCase() === "critical").length;
  const openAlarms = alarms.filter((a) => String(a.status).toLowerCase() === "open").length;

  const pgaVals = tel.map((r) => r.pga_max_axis).filter((v) => typeof v === "number");
  const freqVals = tel.filter((r) => typeof r.frequency_hz === "number" && r.frequency_hz < 100).map((r) => r.frequency_hz);
  const tempVals = tel.map((r) => r.temperature_c).filter((v) => typeof v === "number");

  const pgaSt = stats(pgaVals);
  const freqSt = stats(freqVals);
  const tempSt = stats(tempVals);

  el.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Active / Critical Nodes</div>
      <div class="kpi-value">${activeCount} <span style="font-size:1rem;color:#9ca3af">/ ${nodes.length}</span></div>
      <div class="kpi-meta">${critCount} critical • ${openAlarms} open alarms</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Mean Dynamic PGA</div>
      <div class="kpi-value">${fmt(pgaSt.mean, 1)} <span style="font-size:0.95rem;color:#9ca3af">mg</span></div>
      <div class="kpi-meta">Range: ${fmt(pgaSt.min, 1)} – ${fmt(pgaSt.max, 1)} mg</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Modal Frequency (1st Mode)</div>
      <div class="kpi-value">${fmt(freqSt.mean, 2)} <span style="font-size:0.95rem;color:#9ca3af">Hz</span></div>
      <div class="kpi-meta">Range: ${fmt(freqSt.min, 2)} – ${fmt(freqSt.max, 2)} Hz</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Ambient Temperature</div>
      <div class="kpi-value">${fmt(tempSt.mean, 1)} <span style="font-size:0.95rem;color:#9ca3af">°C</span></div>
      <div class="kpi-meta">${tel.length.toLocaleString()} telemetry samples</div>
    </div>
  `;
}

function renderDigitalTwin() {
  const svg = document.getElementById("twinSvg");
  const tooltip = document.getElementById("twinTooltip");
  const clearBtn = document.getElementById("clearNodeFilterBtn");
  const badge = document.getElementById("activeFilterBadge");

  if (state.selectedNodeId || state.selectedSpan !== null || state.selectedSensorType !== "all") {
    clearBtn.classList.remove("hidden");
    badge.classList.remove("hidden");
    const parts = [];
    if (state.selectedNodeId) parts.push(`Node ${state.selectedNodeId}`);
    if (state.selectedSpan !== null) parts.push(`Span ${state.selectedSpan}`);
    if (state.selectedSensorType !== "all") parts.push(state.selectedSensorType);
    badge.textContent = `Filtered: ${parts.join(" • ")}`;
  } else {
    clearBtn.classList.add("hidden");
    badge.classList.add("hidden");
  }

  svg.innerHTML = "";
  const ns = "http://www.w3.org/2000/svg";

  state.nodes.forEach((n) => {
    const x = Number(n.x_coord);
    const y = Number(n.y_coord);
    if (Number.isNaN(x) || Number.isNaN(y)) return;

    const isSelected = (state.selectedNodeId === n.node_id)
      || (state.selectedSpan !== null && Number(n.span) === Number(state.selectedSpan))
      || (state.selectedSensorType !== "all" && n.sensor_type === state.selectedSensorType);
    const dimmed = (state.selectedNodeId || state.selectedSpan !== null || state.selectedSensorType !== "all") && !isSelected;

    const g = document.createElementNS(ns, "g");
    g.setAttribute("class", "sensor-pin");
    g.style.opacity = dimmed ? "0.3" : "1";

    if (String(n.status).toLowerCase() !== "inactive" || isSelected) {
      const halo = document.createElementNS(ns, "circle");
      halo.setAttribute("cx", x);
      halo.setAttribute("cy", y);
      halo.setAttribute("r", isSelected ? "22" : "16");
      halo.setAttribute("class", "pulse-ring");
      halo.setAttribute("fill", isSelected ? "rgba(139,92,246,0.45)" : String(n.status).toLowerCase() === "critical" ? "rgba(239,68,68,0.45)" : "rgba(34,197,94,0.35)");
      g.appendChild(halo);
    }

    const c = document.createElementNS(ns, "circle");
    c.setAttribute("cx", x);
    c.setAttribute("cy", y);
    c.setAttribute("r", "11");
    c.setAttribute("fill", pinColor(n.status));
    c.setAttribute("stroke", "#13111a");
    c.setAttribute("stroke-width", "3");
    g.appendChild(c);

    const belowIds = new Set(["VM-177765", "DS-199115", "LC-204101", "LC-204108"]);
    const lbl = document.createElementNS(ns, "text");
    lbl.setAttribute("x", x);
    lbl.setAttribute("y", belowIds.has(n.node_id) ? y + 26 : y - 18);
    lbl.setAttribute("text-anchor", "middle");
    lbl.setAttribute("fill", "#e5e7eb");
    lbl.setAttribute("font-size", "16");
    lbl.setAttribute("font-weight", "600");
    lbl.textContent = n.node_id;
    g.appendChild(lbl);

    g.addEventListener("mouseenter", (evt) => {
      const stageRect = document.getElementById("twinStage").getBoundingClientRect();
      tooltip.innerHTML = `
        <strong>${n.node_id}</strong> (${n.status})<br/>
        Type: ${n.sensor_type}<br/>
        Span ${n.span} • ${n.level}<br/>
        Gateway: ${n.gateway} (FW ${n.firmware})
      `;
      tooltip.classList.remove("hidden");
      const left = Math.min(stageRect.width - 210, Math.max(8, evt.clientX - stageRect.left + 12));
      const top = Math.min(stageRect.height - 95, Math.max(8, evt.clientY - stageRect.top - 10));
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    });

    g.addEventListener("mouseleave", () => tooltip.classList.add("hidden"));
    g.addEventListener("click", () => {
      state.selectedSpan = null;
      state.selectedNodeId = state.selectedNodeId === n.node_id ? null : n.node_id;
      refreshAll();
    });

    svg.appendChild(g);
  });
}

function renderSpanStrip() {
  const strip = document.getElementById("spanStrip");
  strip.innerHTML = "";
  for (let s = 1; s <= 28; s++) {
    const spanNodes = state.nodes.filter((n) => Number(n.span) === s);
    const cell = document.createElement("button");
    cell.type = "button";
    cell.className = "span-cell";
    cell.textContent = `S${s}`;
    if (spanNodes.some((n) => String(n.status).toLowerCase() === "critical")) cell.classList.add("has-critical");
    else if (spanNodes.some((n) => String(n.status).toLowerCase() === "inactive")) cell.classList.add("has-inactive");
    else if (spanNodes.length) cell.classList.add("has-active");
    if (state.selectedSpan === s) cell.classList.add("selected");

    cell.title = spanNodes.length ? `Span ${s}: ${spanNodes.map((n) => n.node_id).join(", ")}` : `Span ${s}: No instrumented node in subset`;
    cell.addEventListener("click", () => {
      state.selectedNodeId = null;
      state.selectedSpan = state.selectedSpan === s ? null : s;
      refreshAll();
    });
    strip.appendChild(cell);
  }
}

function renderBehaviorAndAlarms() {
  const tel = getFilteredTelemetry();
  const tbody = document.querySelector("#recentBehaviorTable tbody");
  const channels = [
    { label: "PGA Max Axis (mg)", vals: tel.map((r) => r.pga_max_axis).filter((v) => typeof v === "number") },
    { label: "Modal Frequency (Hz)", vals: tel.filter((r) => typeof r.frequency_hz === "number" && r.frequency_hz < 100).map((r) => r.frequency_hz) },
    { label: "Joint / Bearing Disp (mm)", vals: tel.map((r) => r.displacement_mm).filter((v) => typeof v === "number") },
    { label: "Pier Tilt (deg)", vals: tel.map((r) => r.tilt_deg).filter((v) => typeof v === "number") },
    { label: "Cable Axial Load (kN)", vals: tel.map((r) => r.load_kn).filter((v) => typeof v === "number") },
    { label: "Wind Speed (m/s)", vals: tel.map((r) => r.wind_speed_ms).filter((v) => typeof v === "number") },
    { label: "Temperature (°C)", vals: tel.map((r) => r.temperature_c).filter((v) => typeof v === "number") }
  ];

  tbody.innerHTML = channels
    .filter((c) => c.vals.length > 0)
    .map((c) => {
      const st = stats(c.vals);
      return `<tr>
        <td>${c.label}</td>
        <td>${fmt(st.min, 2)}</td>
        <td>${fmt(st.mean, 2)}</td>
        <td>${fmt(st.max, 2)}</td>
        <td>${st.count.toLocaleString()}</td>
      </tr>`;
    })
    .join("") || `<tr><td colspan="5">No telemetry rows for current filter.</td></tr>`;

  const alarms = getFilteredAlarms();
  document.querySelector("#overviewAlarmsTable tbody").innerHTML = alarms
    .map((a) => `<tr>
      <td>${a.alarm_id}</td>
      <td>${statusBadge(a.severity)}</td>
      <td>${a.node_id}</td>
      <td>${a.rule_triggered}</td>
      <td>${statusBadge(a.status)}</td>
    </tr>`)
    .join("") || `<tr><td colspan="5">No alarms for current filter.</td></tr>`;
}

/* ---------- Rendering: Nodes & Alarms Tab ---------- */
function renderNodesAndAlarmsTab() {
  const q = state.searchQuery.toLowerCase();
  const lastSeenByNode = new Map();
  state.telemetry.forEach((r) => {
    const prev = lastSeenByNode.get(r.node_id);
    if (!prev || r.timestamp > prev) lastSeenByNode.set(r.node_id, r.timestamp);
  });

  const nodes = getFilteredNodes().filter((n) => {
    if (!q) return true;
    return [n.node_id, n.gateway, n.level, n.sensor_type, n.status].some((v) => String(v || "").toLowerCase().includes(q));
  });

  document.querySelector("#nodeHealthTable tbody").innerHTML = nodes
    .map((n) => `<tr>
      <td><strong>${n.node_id}</strong></td>
      <td>${n.sensor_type}</td>
      <td>Span ${n.span}</td>
      <td>${n.level}</td>
      <td>${n.pier_dist_m}</td>
      <td>${n.gateway}</td>
      <td>${n.firmware}</td>
      <td>${statusBadge(n.status)}</td>
      <td>${lastSeenByNode.get(n.node_id) || "—"}</td>
    </tr>`)
    .join("");

  document.querySelector("#fullAlarmsTable tbody").innerHTML = getFilteredAlarms()
    .map((a) => `<tr>
      <td><strong>${a.alarm_id}</strong></td>
      <td>${a.timestamp}</td>
      <td>${a.node_id}</td>
      <td>Span ${a.span}</td>
      <td>${statusBadge(a.severity)}</td>
      <td>${a.rule_triggered}</td>
      <td>${a.metric_value}</td>
      <td>${a.threshold}</td>
      <td>${statusBadge(a.status)}</td>
    </tr>`)
    .join("");
}

/* ---------- Canvas Charts ---------- */
function drawTrendChart() {
  const canvas = document.getElementById("trendCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const tel = getFilteredTelemetry();
  const field = state.metric;
  const byTs = new Map();
  tel.forEach((r) => {
    const v = r[field];
    if (typeof v !== "number" || Number.isNaN(v)) return;
    if (field === "frequency_hz" && v > 100) return;
    if (!byTs.has(r.timestamp)) byTs.set(r.timestamp, []);
    byTs.get(r.timestamp).push(v);
  });

  const pts = [...byTs.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([ts, arr]) => ({ ts, val: arr.reduce((x, y) => x + y, 0) / arr.length }));

  if (pts.length < 2) {
    ctx.fillStyle = "#9ca3af";
    ctx.font = "14px Segoe UI";
    ctx.fillText("Not enough numeric points for selected metric/filter.", 30, 60);
    return;
  }

  const pad = { l: 58, r: 20, t: 20, b: 36 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const vals = pts.map((p) => p.val);
  const minV = Math.min(...vals);
  const maxV = Math.max(...vals);
  const spanV = maxV - minV || 1;

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "11px Segoe UI";
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (plotH * i) / 4;
    const v = maxV - (spanV * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(W - pad.r, y);
    ctx.stroke();
    ctx.fillText(fmt(v, 2), 8, y + 4);
  }

  ctx.beginPath();
  pts.forEach((p, idx) => {
    const x = pad.l + (idx / (pts.length - 1)) * plotW;
    const y = pad.t + (1 - (p.val - minV) / spanV) * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.strokeStyle = "#8b5cf6";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.lineTo(pad.l + plotW, pad.t + plotH);
  ctx.lineTo(pad.l, pad.t + plotH);
  ctx.closePath();
  ctx.fillStyle = "rgba(139, 92, 246, 0.22)";
  ctx.fill();

  ctx.fillStyle = "#9ca3af";
  ctx.fillText(pts[0].ts.slice(0, 16), pad.l, H - 10);
  ctx.fillText(pts[pts.length - 1].ts.slice(0, 16), W - pad.r - 110, H - 10);
}

function drawScatter(canvasId, points, xLabel, yLabel, summaryElId) {
  const canvas = document.getElementById(canvasId);
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  if (points.length < 2) {
    ctx.fillStyle = "#9ca3af";
    ctx.font = "13px Segoe UI";
    ctx.fillText("Not enough paired numeric values.", 24, 50);
    return;
  }

  const pad = { l: 54, r: 18, t: 18, b: 36 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), spanX = maxX - minX || 1;
  const minY = Math.min(...ys), maxY = Math.max(...ys), spanY = maxY - minY || 1;

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "11px Segoe UI";
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(W - pad.r, y);
    ctx.stroke();
    ctx.fillText(fmt(maxY - (spanY * i) / 4, 2), 6, y + 4);
  }

  const spanColors = { 1: "#ef4444", 2: "#22c55e", 5: "#38bdf8", 14: "#f59e0b" };
  const step = Math.max(1, Math.floor(points.length / 700));
  for (let i = 0; i < points.length; i += step) {
    const p = points[i];
    const cx = pad.l + ((p.x - minX) / spanX) * plotW;
    const cy = pad.t + (1 - (p.y - minY) / spanY) * plotH;
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fillStyle = spanColors[p.span] || "rgba(139, 92, 246, 0.65)";
    ctx.fill();
  }

  const reg = linearRegression(points);
  const y1 = reg.slope * minX + reg.intercept;
  const y2 = reg.slope * maxX + reg.intercept;
  ctx.beginPath();
  ctx.moveTo(pad.l, pad.t + (1 - (y1 - minY) / spanY) * plotH);
  ctx.lineTo(pad.l + plotW, pad.t + (1 - (y2 - minY) / spanY) * plotH);
  ctx.strokeStyle = "#f43f5e";
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = "#9ca3af";
  ctx.fillText(`${xLabel}: ${fmt(minX, 1)} → ${fmt(maxX, 1)}`, pad.l, H - 10);
  if (summaryElId) {
    document.getElementById(summaryElId).textContent = `${xLabel} vs ${yLabel} • Slope: ${fmt(reg.slope, 4)} • R² = ${fmt(reg.r2, 3)}`;
  }
}

function drawTrainBarChart() {
  const canvas = document.getElementById("trainCanvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);

  const tel = getFilteredTelemetry().filter((r) => typeof r.pga_max_axis === "number");
  const spans = [...new Set(tel.map((r) => Number(r.span)))].sort((a, b) => a - b);
  if (!spans.length) {
    ctx.fillStyle = "#9ca3af";
    ctx.font = "13px Segoe UI";
    ctx.fillText("No vibration PGA records for current filter.", 24, 50);
    return;
  }

  const groups = spans.map((sp) => {
    const amb = tel.filter((r) => Number(r.span) === sp && Number(r.train_event_flag) === 0).map((r) => r.pga_max_axis);
    const trn = tel.filter((r) => Number(r.span) === sp && Number(r.train_event_flag) === 1).map((r) => r.pga_max_axis);
    return {
      sp,
      ambAvg: amb.length ? stats(amb).mean : 0,
      trnAvg: trn.length ? stats(trn).mean : 0
    };
  });

  const pad = { l: 50, r: 20, t: 24, b: 38 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;
  const maxY = Math.max(...groups.flatMap((g) => [g.ambAvg, g.trnAvg]), 10);

  ctx.strokeStyle = "rgba(255,255,255,0.08)";
  ctx.fillStyle = "#9ca3af";
  ctx.font = "11px Segoe UI";
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(W - pad.r, y);
    ctx.stroke();
    ctx.fillText(fmt(maxY * (1 - i / 4), 0), 8, y + 4);
  }

  const slotW = plotW / groups.length;
  const barW = Math.min(34, slotW * 0.3);
  groups.forEach((g, idx) => {
    const cx = pad.l + slotW * (idx + 0.5);
    const h1 = (g.ambAvg / maxY) * plotH;
    const h2 = (g.trnAvg / maxY) * plotH;

    ctx.fillStyle = "#64748b";
    ctx.fillRect(cx - barW - 3, pad.t + plotH - h1, barW, h1);

    ctx.fillStyle = "#8b5cf6";
    ctx.fillRect(cx + 3, pad.t + plotH - h2, barW, h2);

    ctx.fillStyle = "#e5e7eb";
    ctx.fillText(`Span ${g.sp}`, cx - 18, H - 12);
  });

  ctx.fillStyle = "#64748b";
  ctx.fillRect(W - 180, 10, 10, 10);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("Ambient", W - 164, 19);
  ctx.fillStyle = "#8b5cf6";
  ctx.fillRect(W - 100, 10, 10, 10);
  ctx.fillStyle = "#cbd5e1";
  ctx.fillText("Train Event", W - 84, 19);
}

function renderAnalyticsTab() {
  drawTrendChart();
  const vibPts = getFilteredTelemetry()
    .filter((r) => typeof r.temperature_c === "number" && typeof r.frequency_hz === "number" && r.frequency_hz < 100)
    .map((r) => ({ x: r.temperature_c, y: r.frequency_hz, span: Number(r.span) }));
  drawScatter("scatterCanvas", vibPts, "Temperature (°C)", "Frequency (Hz)", "regressionSummary");
  drawTrainBarChart();
}

/* ---------- Any-CSV Analyzer Tab ---------- */
function renderExplorerTab() {
  const select = document.getElementById("activeDatasetSelect");
  const names = Object.keys(state.datasets);
  select.innerHTML = names.map((n) => `<option value="${n}" ${n === state.activeDatasetName ? "selected" : ""}>${n}</option>`).join("");

  const ds = state.datasets[state.activeDatasetName];
  if (!ds) return;
  const { rows, profiles, correlations } = ds;

  const numCount = profiles.filter((p) => p.type === "numeric").length;
  const totalOutliers = profiles.reduce((acc, p) => acc + (p.outliers || 0), 0);
  const avgCompleteness = profiles.length ? 100 - profiles.reduce((a, p) => a + p.missingPct, 0) / profiles.length : 100;

  document.getElementById("explorerKpis").innerHTML = `
    <div class="kpi-card"><div class="kpi-label">Rows</div><div class="kpi-value">${rows.length.toLocaleString()}</div><div class="kpi-meta">${ds.columns.length} columns</div></div>
    <div class="kpi-card"><div class="kpi-label">Numeric Columns</div><div class="kpi-value">${numCount}</div><div class="kpi-meta">${profiles.length - numCount} text/date</div></div>
    <div class="kpi-card"><div class="kpi-label">Completeness</div><div class="kpi-value">${fmt(avgCompleteness, 1)}%</div><div class="kpi-meta">Across all fields</div></div>
    <div class="kpi-card"><div class="kpi-label">IQR Outliers</div><div class="kpi-value">${totalOutliers.toLocaleString()}</div><div class="kpi-meta">1.5×IQR rule</div></div>
  `;

  document.querySelector("#columnProfileTable tbody").innerHTML = profiles
    .map((p) => `<tr>
      <td><strong>${p.col}</strong></td>
      <td>${statusBadge(p.type)}</td>
      <td>${p.nonNull.toLocaleString()}</td>
      <td>${fmt(p.missingPct, 1)}%</td>
      <td>${p.unique.toLocaleString()}</td>
      <td>${p.type === "numeric" ? fmt(p.min, 2) : "—"}</td>
      <td>${p.type === "numeric" ? fmt(p.mean, 2) : p.topVal}</td>
      <td>${p.type === "numeric" ? fmt(p.max, 2) : "—"}</td>
      <td>${p.outliers || 0}</td>
    </tr>`)
    .join("");

  document.querySelector("#correlationTable tbody").innerHTML = correlations.slice(0, 10)
    .map((c) => {
      const strength = c.absR > 0.7 ? "Strong" : c.absR > 0.4 ? "Moderate" : "Weak";
      return `<tr><td>${c.a}</td><td>${c.b}</td><td>${fmt(c.r, 3)}</td><td>${statusBadge(strength)}</td></tr>`;
    })
    .join("") || `<tr><td colspan="4">Need at least 2 numeric columns with variance.</td></tr>`;

  const numCols = profiles.filter((p) => p.type === "numeric").map((p) => p.col);
  const xSel = document.getElementById("customXSelect");
  const ySel = document.getElementById("customYSelect");
  if (numCols.length >= 2) {
    if (!numCols.includes(xSel.value)) xSel.innerHTML = numCols.map((c, i) => `<option value="${c}" ${i === 0 ? "selected" : ""}>${c}</option>`).join("");
    if (!numCols.includes(ySel.value)) ySel.innerHTML = numCols.map((c, i) => `<option value="${c}" ${i === 1 ? "selected" : ""}>${c}</option>`).join("");
    const xCol = xSel.value || numCols[0];
    const yCol = ySel.value || numCols[1];
    const pts = rows.filter((r) => typeof r[xCol] === "number" && typeof r[yCol] === "number").map((r) => ({ x: r[xCol], y: r[yCol] }));
    drawScatter("customScatterCanvas", pts, xCol, yCol, "customScatterSub");
  }
}

/* ---------- Automated Engineering Report ---------- */
function renderReport() {
  const sheet = document.getElementById("reportSheet");
  const nowStr = new Date().toLocaleString();
  const ds = state.datasets[state.activeDatasetName];
  const nodes = getFilteredNodes();
  const tel = getFilteredTelemetry();
  const alarms = getFilteredAlarms();

  const span14Freq = stats(tel.filter((r) => Number(r.span) === 14 && typeof r.frequency_hz === "number").map((r) => r.frequency_hz));
  const otherFreq = stats(tel.filter((r) => Number(r.span) !== 14 && typeof r.frequency_hz === "number" && r.frequency_hz < 100).map((r) => r.frequency_hz));
  const pgaTrain = stats(tel.filter((r) => Number(r.train_event_flag) === 1 && typeof r.pga_max_axis === "number").map((r) => r.pga_max_axis));
  const pgaAmb = stats(tel.filter((r) => Number(r.train_event_flag) === 0 && typeof r.pga_max_axis === "number").map((r) => r.pga_max_axis));

  const shmSection = state.nodes.length ? `
    <div class="report-kpis">
      <div class="report-kpi-box"><div class="lbl">Monitored Nodes</div><div class="val">${nodes.length}</div></div>
      <div class="report-kpi-box"><div class="lbl">Critical / Offline</div><div class="val">${nodes.filter((n) => String(n.status).toLowerCase() === "critical").length}</div></div>
      <div class="report-kpi-box"><div class="lbl">Open Alarms</div><div class="val">${alarms.filter((a) => String(a.status).toLowerCase() === "open").length}</div></div>
      <div class="report-kpi-box"><div class="lbl">Telemetry Samples</div><div class="val">${tel.length.toLocaleString()}</div></div>
    </div>

    <h3>1. Key Structural &amp; Hardware Findings</h3>
    <div class="report-callout">
      <strong>Modal Frequency Drift (Span 14):</strong> Mean resonant frequency on Span 14 is <strong>${fmt(span14Freq.mean, 2)} Hz</strong> vs. <strong>${fmt(otherFreq.mean, 2)} Hz</strong> on baseline spans (${fmt(span14Freq.mean - otherFreq.mean, 2)} Hz shift), indicating stiffness degradation independent of diurnal temperature.<br/>
      <strong>Dynamic Train Loading:</strong> Train events average <strong>${fmt(pgaTrain.mean, 1)} mg</strong> PGA (peak ${fmt(pgaTrain.max, 1)} mg) compared to <strong>${fmt(pgaAmb.mean, 1)} mg</strong> ambient baseline.
    </div>

    <h3>2. Active Alarms &amp; Recommended Actions</h3>
    <table class="report-table">
      <thead><tr><th>Alarm ID</th><th>Node</th><th>Span</th><th>Severity</th><th>Rule Triggered</th><th>Metric / Threshold</th><th>Status</th></tr></thead>
      <tbody>
        ${alarms.map((a) => `<tr><td>${a.alarm_id}</td><td>${a.node_id}</td><td>${a.span}</td><td>${a.severity}</td><td>${a.rule_triggered}</td><td>${a.metric_value} / ${a.threshold}</td><td>${a.status}</td></tr>`).join("")}
      </tbody>
    </table>
  ` : "";

  const profileSection = ds ? `
    <h3>${state.nodes.length ? "3." : "1."} Dataset Statistical Profile — ${state.activeDatasetName} (${ds.rows.length.toLocaleString()} rows)</h3>
    <table class="report-table">
      <thead><tr><th>Column</th><th>Type</th><th>Non-Null</th><th>Missing %</th><th>Min</th><th>Mean / Top</th><th>Max</th><th>Outliers</th></tr></thead>
      <tbody>
        ${ds.profiles.map((p) => `<tr>
          <td>${p.col}</td><td>${p.type}</td><td>${p.nonNull}</td><td>${fmt(p.missingPct, 1)}%</td>
          <td>${p.type === "numeric" ? fmt(p.min, 2) : "—"}</td>
          <td>${p.type === "numeric" ? fmt(p.mean, 2) : p.topVal}</td>
          <td>${p.type === "numeric" ? fmt(p.max, 2) : "—"}</td>
          <td>${p.outliers || 0}</td>
        </tr>`).join("")}
      </tbody>
    </table>
  ` : "";

  sheet.innerHTML = `
    <div class="report-header">
      <div>
        <h1 style="margin:0;font-size:1.45rem;">Clove Mercuro — Automated Engineering &amp; Dataset Report</h1>
        <p style="margin:4px 0 0;color:#4b5563;">Project: ${state.projectTitle} • Generated: ${nowStr}</p>
      </div>
      <div style="text-align:right;font-size:0.82rem;color:#4b5563;">
        <strong>Platform:</strong> Web SHM &amp; Analytics<br/>
        <strong>Datasets Loaded:</strong> ${Object.keys(state.datasets).length}
      </div>
    </div>
    ${shmSection}
    ${profileSection}
  `;
}

/* ---------- Data Loading & File Upload ---------- */
function registerDataset(name, rows) {
  const { columns, profiles, correlations } = profileDataset(rows);
  state.datasets[name] = { rows, columns, profiles, correlations };
  state.activeDatasetName = name;
}

function generateFallbackTelemetry() {
  const rows = [];
  const end = new Date("2026-12-03T15:00:00Z").getTime();
  for (const n of EMBEDDED_NODES) {
    const cutoff = end - n.last_seen_offset_hrs * 3600 * 1000;
    for (let h = 240; h >= 0; h--) {
      const ts = end - h * 3600 * 1000;
      if (ts > cutoff) continue;
      const d = new Date(ts);
      const temp = Number((29.5 + 6.0 * Math.cos(((d.getUTCHours() - 14) / 24) * 2 * Math.PI)).toFixed(2));
      const isTrain = [4, 10, 16, 22].includes(d.getUTCHours()) && (h % 3 !== 0);
      const stype = n.sensor_type;
      const pga = stype === "Vibration" ? Number((isTrain ? 215 + (h % 45) : 52 + (h % 14)).toFixed(2)) : "";
      const freq = stype === "Vibration" ? Number((24.8 - 0.04 * (temp - 28) + (n.span === 14 ? -2.1 : 0)).toFixed(3)) : "";
      const disp = stype === "Displacement" ? Number((14.2 + 0.45 * (temp - 28) + (isTrain ? 1.8 : 0)).toFixed(2)) : "";
      const tilt = stype === "Tilt" ? Number((0.012 + 0.0015 * (temp - 28)).toFixed(4)) : "";
      const load_kn = stype === "Load Cell" ? Number((68.5 + (isTrain ? 38.0 : 0) + 0.25 * (temp - 28)).toFixed(2)) : "";
      const wind = stype === "Weather" ? Number((6.2 + 2.8 * Math.sin(((d.getUTCHours() - 14) / 24) * 2 * Math.PI)).toFixed(2)) : "";
      rows.push({
        timestamp: d.toISOString().slice(0, 19).replace("T", " "),
        node_id: n.node_id,
        span: n.span,
        pga_max_axis: pga,
        frequency_hz: freq,
        displacement_mm: disp,
        tilt_deg: tilt,
        load_kn: load_kn,
        wind_speed_ms: wind,
        temperature_c: temp,
        train_event_flag: isTrain ? 1 : 0
      });
    }
  }
  return rows;
}

async function loadDefaultDemo() {
  state.selectedNodeId = null;
  state.selectedSpan = null;
  state.datasets = {};
  state.projectTitle = "Godavari Arch Bridge (Br. No. 248)";

  try {
    const [nRes, tRes, aRes] = await Promise.all([
      fetch("Nodes_Metadata.csv"),
      fetch("Sensor_Telemetry.csv"),
      fetch("Alarms_Log.csv")
    ]);
    if (!nRes.ok || !tRes.ok || !aRes.ok) throw new Error("Fetch failed");
    state.nodes = parseCSV(await nRes.text());
    state.telemetry = parseCSV(await tRes.text());
    state.alarms = parseCSV(await aRes.text());
    document.getElementById("datasetStatusText").textContent = "Godavari BHMS CSVs Loaded";
  } catch {
    state.nodes = EMBEDDED_NODES;
    state.telemetry = generateFallbackTelemetry();
    state.alarms = EMBEDDED_ALARMS;
    document.getElementById("datasetStatusText").textContent = "Godavari BHMS Demo Loaded";
  }

  registerDataset("Nodes_Metadata.csv", state.nodes);
  registerDataset("Alarms_Log.csv", state.alarms);
  registerDataset("Sensor_Telemetry.csv", state.telemetry);
  refreshAll();
}

async function handleUploadedFiles(fileList) {
  const files = [...fileList];
  if (!files.length) return;

  let loadedGeneric = false;
  for (const f of files) {
    const text = await f.text();
    let rows = [];
    if (f.name.toLowerCase().endsWith(".json")) {
      const parsed = JSON.parse(text);
      rows = Array.isArray(parsed) ? parsed : (parsed.data || parsed.rows || [parsed]);
    } else {
      rows = parseCSV(text);
    }
    if (!rows.length) continue;

    registerDataset(f.name, rows);
    const role = detectTableRole(f.name, rows);
    if (role === "nodes") state.nodes = rows;
    else if (role === "telemetry") state.telemetry = rows;
    else if (role === "alarms") state.alarms = rows;
    else loadedGeneric = true;
  }

  state.selectedNodeId = null;
  state.selectedSpan = null;
  document.getElementById("datasetStatusText").textContent = `${files.length} file(s) analyzed`;
  if (loadedGeneric) {
    state.projectTitle = state.activeDatasetName;
    document.getElementById("projectSubtitle").textContent = `Custom Project Dataset • ${state.activeDatasetName}`;
    switchTab("explorer");
  }
  refreshAll();
}

function switchTab(tabName) {
  document.querySelectorAll(".tab-btn").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
}

function refreshAll() {
  renderPipelineStrip();
  renderKPIs();
  renderDigitalTwin();
  renderSpanStrip();
  renderBehaviorAndAlarms();
  renderNodesAndAlarmsTab();
  renderAnalyticsTab();
  renderExplorerTab();
  renderReport();
}

/* ---------- Export Helpers ---------- */
function downloadBlob(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/* ---------- Event Listeners ---------- */
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => switchTab(btn.dataset.tab));
});

document.getElementById("fileInput").addEventListener("change", (e) => handleUploadedFiles(e.target.files));
document.getElementById("resetDemoBtn").addEventListener("click", loadDefaultDemo);
document.getElementById("clearNodeFilterBtn").addEventListener("click", () => {
  state.selectedNodeId = null;
  state.selectedSpan = null;
  state.selectedSensorType = "all";
  document.getElementById("sensorTypeSelect").value = "all";
  refreshAll();
});

document.getElementById("sensorTypeSelect").addEventListener("change", (e) => {
  state.selectedSensorType = e.target.value;
  if (state.selectedSensorType === "Displacement") state.metric = "displacement_mm";
  else if (state.selectedSensorType === "Tilt") state.metric = "tilt_deg";
  else if (state.selectedSensorType === "Load Cell") state.metric = "load_kn";
  else if (state.selectedSensorType === "Weather") state.metric = "wind_speed_ms";
  else if (state.selectedSensorType === "Vibration") state.metric = "pga_max_axis";
  document.getElementById("metricSelect").value = state.metric;
  refreshAll();
});

document.getElementById("liveStreamBtn").addEventListener("click", (e) => {
  const pillDot = document.querySelector("#datasetStatusPill .dot");
  if (state.liveTimer) {
    clearInterval(state.liveTimer);
    state.liveTimer = null;
    e.target.textContent = "Live Monitor: OFF";
    e.target.classList.remove("btn-primary");
    e.target.classList.add("btn-ghost");
    if (pillDot) pillDot.classList.remove("dot-live");
    renderPipelineStrip();
    return;
  }
  e.target.textContent = "Live Monitor: ON";
  e.target.classList.remove("btn-ghost");
  e.target.classList.add("btn-primary");
  if (pillDot) pillDot.classList.add("dot-live");
  state.liveTimer = setInterval(() => {
    const activeNodes = state.nodes.filter((n) => String(n.status).toLowerCase() === "active");
    if (!activeNodes.length) return;
    const nowTs = new Date().toISOString().slice(0, 19).replace("T", " ");
    activeNodes.forEach((n) => {
      const temp = Number((29 + (Math.random() - 0.5) * 4).toFixed(2));
      const stype = n.sensor_type;
      state.telemetry.push({
        timestamp: nowTs,
        node_id: n.node_id,
        span: n.span,
        pga_max_axis: stype === "Vibration" ? Number((48 + Math.random() * 22).toFixed(2)) : "",
        frequency_hz: stype === "Vibration" ? Number((24.8 - 0.04 * (temp - 28) + (Number(n.span) === 14 ? -2.1 : 0)).toFixed(3)) : "",
        displacement_mm: stype === "Displacement" ? Number((14.2 + 0.45 * (temp - 28) + (Math.random() - 0.5) * 0.4).toFixed(2)) : "",
        tilt_deg: stype === "Tilt" ? Number((0.012 + (Math.random() - 0.5) * 0.004).toFixed(4)) : "",
        load_kn: stype === "Load Cell" ? Number((68.5 + Math.random() * 6).toFixed(2)) : "",
        wind_speed_ms: stype === "Weather" ? Number((5.8 + Math.random() * 3.5).toFixed(2)) : "",
        temperature_c: temp,
        train_event_flag: 0
      });
    });
    document.getElementById("datasetStatusText").textContent = `Live AWS/Mercuro Sync • ${nowTs.slice(11)}`;
    refreshAll();
  }, 3000);
  renderPipelineStrip();
});

document.getElementById("fetchApiBtn").addEventListener("click", async () => {
  const url = document.getElementById("apiUrlInput").value.trim();
  if (!url) return;
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    const rows = url.toLowerCase().endsWith(".csv") || !text.trim().startsWith("[") && !text.trim().startsWith("{")
      ? parseCSV(text)
      : (() => { const d = JSON.parse(text); return Array.isArray(d) ? d : (d.data || d.rows || [d]); })();
    if (!rows.length) throw new Error("Empty dataset");
    const name = url.split("/").pop() || "cloud_api_data.json";
    registerDataset(name, rows);
    const role = detectTableRole(name, rows);
    if (role === "nodes") state.nodes = rows;
    else if (role === "telemetry") state.telemetry = rows;
    else if (role === "alarms") state.alarms = rows;
    else switchTab("explorer");
    document.getElementById("datasetStatusText").textContent = `Cloud API Loaded (${rows.length} rows)`;
    refreshAll();
  } catch (err) {
    document.getElementById("datasetStatusText").textContent = `API Error: ${err.message}`;
  }
});

document.getElementById("nodeSearchInput").addEventListener("input", (e) => {
  state.searchQuery = e.target.value;
  renderNodesAndAlarmsTab();
});

document.getElementById("metricSelect").addEventListener("change", (e) => {
  state.metric = e.target.value;
  drawTrendChart();
});

document.getElementById("windowSelect").addEventListener("change", (e) => {
  state.windowHours = e.target.value;
  refreshAll();
});

document.getElementById("activeDatasetSelect").addEventListener("change", (e) => {
  state.activeDatasetName = e.target.value;
  renderExplorerTab();
  renderReport();
});

document.getElementById("customXSelect").addEventListener("change", renderExplorerTab);
document.getElementById("customYSelect").addEventListener("change", renderExplorerTab);

const triggerPrint = () => {
  switchTab("report");
  setTimeout(() => window.print(), 100);
};
document.getElementById("printReportBtn").addEventListener("click", triggerPrint);
document.getElementById("printReportBtn2").addEventListener("click", triggerPrint);

document.getElementById("downloadHtmlReportBtn").addEventListener("click", () => {
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Clove Mercuro Report</title></head><body style="font-family:Segoe UI,sans-serif;max-width:960px;margin:24px auto;">${document.getElementById("reportSheet").innerHTML}</body></html>`;
  downloadBlob("clove_mercuro_report.html", html, "text/html");
});

document.getElementById("downloadCsvSummaryBtn").addEventListener("click", () => {
  const ds = state.datasets[state.activeDatasetName];
  if (!ds) return;
  const header = "column,type,non_null,missing_pct,unique,min,mean_or_top,max,outliers\n";
  const body = ds.profiles.map((p) => `"${p.col}",${p.type},${p.nonNull},${fmt(p.missingPct, 2)},${p.unique},${p.type === "numeric" ? fmt(p.min, 4) : ""},${p.type === "numeric" ? fmt(p.mean, 4) : `"${p.topVal}"`},${p.type === "numeric" ? fmt(p.max, 4) : ""},${p.outliers || 0}`).join("\n");
  downloadBlob("dataset_summary_profile.csv", header + body, "text/csv");
});

const dropZone = document.getElementById("dropZone");
["dragenter", "dragover"].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.add("drag-over"); });
});
["dragleave", "drop"].forEach((ev) => {
  dropZone.addEventListener(ev, (e) => { e.preventDefault(); dropZone.classList.remove("drag-over"); });
});
dropZone.addEventListener("drop", (e) => handleUploadedFiles(e.dataTransfer.files));

loadDefaultDemo();
