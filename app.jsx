/* Clove Mercuro SHM & Universal Dataset Analyzer — React 18 + Tailwind + Framer Motion + Apache ECharts */
const { useState, useEffect, useMemo, useRef, useCallback } = React;
const { motion, AnimatePresence, MotionConfig } = window.Motion;

const EASE_OUT = [0.16, 1, 0.3, 1];
const TABS = [
  { id: "overview", label: "Overview & Digital Twin" },
  { id: "nodes", label: "Nodes & Alarms" },
  { id: "analytics", label: "Data & Deep-Dive" },
  { id: "explorer", label: "Any-CSV Analyzer" },
  { id: "report", label: "Automated Report" },
  { id: "security", label: "Security & Firewalls" },
];

/* ---------- 3-Layer Client Firewall Rules ---------- */
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const MAX_ROWS_CAP = 100000;
const SHM_BOUNDS = {
  pga_max_axis: [0, 2000],
  frequency_hz: [0.1, 1000],
  displacement_mm: [-100, 100],
  tilt_deg: [-90, 90],
  load_kn: [0, 150],
  wind_speed_ms: [0, 60],
  temperature_c: [-40, 80],
};

function sanitizeInputRows(rows) {
  let sanitizedCells = 0;
  const blockedKeys = new Set(["__proto__", "constructor", "prototype"]);
  const cleaned = rows.slice(0, MAX_ROWS_CAP).map((row) => {
    const out = {};
    Object.keys(row).forEach((k) => {
      if (blockedKeys.has(k)) { sanitizedCells++; return; }
      const v = row[k];
      if (typeof v === "string") {
        const next = v.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "").replace(/javascript:/gi, "").replace(/on\w+\s*=/gi, "");
        if (next !== v) sanitizedCells++;
        out[k] = next;
      } else {
        out[k] = v;
      }
    });
    return out;
  });
  return { cleaned, sanitizedCells, truncated: rows.length > MAX_ROWS_CAP };
}

function csvSafeCell(val) {
  const s = String(val ?? "");
  return /^[=+\-@]/.test(s) ? `'${s}` : s;
}

function validateCloudApiUrl(rawUrl, allowlist) {
  let u;
  try { u = new URL(rawUrl); } catch { return { ok: false, reason: "Invalid URL syntax" }; }
  const host = u.hostname.toLowerCase();
  const isLocal = host === "localhost" || host === "127.0.0.1";
  if (u.protocol !== "https:" && !(isLocal && u.protocol === "http:")) {
    return { ok: false, reason: "Blocked non-HTTPS protocol" };
  }
  if (/^(169\.254\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) {
    return { ok: false, reason: "Blocked private/metadata IP range (SSRF guard)" };
  }
  const allowed = allowlist.some((d) => host === d || host.endsWith(`.${d}`));
  if (!allowed) {
    return { ok: false, reason: `Host "${host}" not in Trusted API Allowlist` };
  }
  return { ok: true, host };
}

function quarantineTelemetryRows(rows) {
  const valid = [];
  const quarantined = [];
  rows.forEach((r) => {
    let badField = null;
    for (const [k, [minV, maxV]] of Object.entries(SHM_BOUNDS)) {
      const v = r[k];
      if (typeof v === "number" && !Number.isNaN(v) && (v < minV || v > maxV)) {
        badField = `${k}=${v} (valid ${minV}..${maxV})`;
        break;
      }
    }
    if (badField) quarantined.push({ node_id: r.node_id || "—", timestamp: r.timestamp || "—", reason: badField });
    else valid.push(r);
  });
  return { valid, quarantined };
}

/* ---------- Firewall 4: Rate-Limit & Replay Guard ---------- */
const RATE_WINDOW_MS = 60000;
const MAX_REQUESTS_PER_MIN = 10;

function deduplicateReplayRows(rows, seenKeysSet) {
  const unique = [];
  let replayCount = 0;
  rows.forEach((r) => {
    const sig = `${r.node_id || ""}|${r.timestamp || ""}`;
    if (r.node_id && r.timestamp && seenKeysSet.has(sig)) {
      replayCount++;
    } else {
      if (r.node_id && r.timestamp) seenKeysSet.add(sig);
      unique.push(r);
    }
  });
  return { unique, replayCount };
}

/* ---------- Firewall 5: Schema Signature & SHA-256 Integrity ---------- */
function validateSchemaRows(rows, role) {
  if (!rows.length) return { ok: false, reason: "Empty payload" };
  const cols = Object.keys(rows[0]);
  if (cols.length > 100) return { ok: false, reason: `Excessive column count (${cols.length} > 100)` };
  if (role === "telemetry") {
    const invalidIds = rows.filter((r) => !/^[A-Za-z0-9_-]{3,32}$/.test(String(r.node_id || ""))).length;
    if (invalidIds > 0) return { ok: false, reason: `${invalidIds} row(s) failed node_id schema signature` };
  }
  return { ok: true, cols: cols.length };
}

async function computeSha256Hex(text) {
  if (!window.crypto || !window.crypto.subtle) return "unavailable";
  const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("").slice(0, 16) + "…";
}

const CHANNELS = [
  { key: "pga_max_axis", label: "Peak Ground Acceleration (mg)", unit: "mg" },
  { key: "frequency_hz", label: "Modal Frequency (Hz)", unit: "Hz" },
  { key: "displacement_mm", label: "Joint / Bearing Displacement (mm)", unit: "mm" },
  { key: "tilt_deg", label: "Pier Tilt (deg)", unit: "°" },
  { key: "load_kn", label: "Cable Axial Load (kN)", unit: "kN" },
  { key: "wind_speed_ms", label: "Wind Speed (m/s)", unit: "m/s" },
  { key: "temperature_c", label: "Temperature (°C)", unit: "°C" },
];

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
  { node_id: "WS-500101", channel_id: "maximet-500-env-1", sensor_type: "Weather", span: 10, pier_dist_m: 48.0, level: "Deck Weather Pole", gateway: "Gateway-3 (Span 10 Repeater)", firmware: "4.02", status: "Active", x_coord: 960, y_coord: 318, last_seen_offset_hrs: 0 },
];

const EMBEDDED_ALARMS = [
  { alarm_id: "ALM-901", timestamp: "2026-11-25 15:00:00", node_id: "VM-177627", span: 1, severity: "CRITICAL", rule_triggered: "Heartbeat Timeout (>24h Offline)", metric_value: 192.0, threshold: 24.0, status: "Open" },
  { alarm_id: "ALM-902", timestamp: "2026-11-25 15:00:00", node_id: "VM-177628", span: 1, severity: "CRITICAL", rule_triggered: "Heartbeat Timeout (>24h Offline)", metric_value: 192.0, threshold: 24.0, status: "Open" },
  { alarm_id: "ALM-903", timestamp: "2026-12-02 03:00:00", node_id: "VM-177789", span: 2, severity: "INFO", rule_triggered: "Packet Latency > 12h (LoRa Retry)", metric_value: 36.0, threshold: 12.0, status: "Acknowledged" },
  { alarm_id: "ALM-904", timestamp: "2026-12-03 10:00:00", node_id: "VM-177541", span: 2, severity: "MEDIUM", rule_triggered: "PGA Dynamic Peak > 250 mg", metric_value: 284.6, threshold: 250.0, status: "Resolved" },
  { alarm_id: "ALM-905", timestamp: "2026-12-03 14:00:00", node_id: "VM-177607", span: 14, severity: "HIGH", rule_triggered: "Modal Frequency Drift (-2.1 Hz vs Baseline)", metric_value: 22.4, threshold: 23.5, status: "Open" },
  { alarm_id: "ALM-906", timestamp: "2026-12-03 14:30:00", node_id: "LC-204108", span: 14, severity: "LOW", rule_triggered: "Cable Axial Load Surge > 105 kN", metric_value: 109.4, threshold: 105.0, status: "Acknowledged" },
];

/* ---------- Utilities ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [];
  let val = "";
  let inQuotes = false;
  const s = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inQuotes) {
      if (ch === '"' && s[i + 1] === '"') { val += '"'; i++; }
      else if (ch === '"') inQuotes = false;
      else val += ch;
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(val.trim()); val = "";
    } else if (ch === "\n") {
      row.push(val.trim());
      if (row.some((c) => c !== "")) rows.push(row);
      row = []; val = "";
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
      obj[h] = raw === "" ? "" : (!Number.isNaN(Number(raw)) ? Number(raw) : raw);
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
  const lower = fileName.toLowerCase();
  if (lower.includes("nodes") || (keys.has("nodeid") && keys.has("xcoord") && keys.has("ycoord"))) return "nodes";
  if (lower.includes("alarm") || (keys.has("alarmid") && keys.has("ruletriggered"))) return "alarms";
  if (lower.includes("telemetry") || (keys.has("timestamp") && (keys.has("pgamaxaxis") || keys.has("frequencyhz") || keys.has("loadkn")))) return "telemetry";
  return "generic";
}

function stats(nums) {
  if (!nums.length) return { count: 0, min: NaN, max: NaN, mean: NaN, median: NaN, std: NaN, outliers: 0 };
  const sorted = [...nums].sort((a, b) => a - b);
  const count = sorted.length;
  const min = sorted[0];
  const max = sorted[count - 1];
  const mean = sorted.reduce((a, b) => a + b, 0) / count;
  const median = count % 2 ? sorted[(count - 1) / 2] : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
  const std = Math.sqrt(sorted.reduce((acc, v) => acc + (v - mean) ** 2, 0) / count);
  const q1 = sorted[Math.floor((count - 1) * 0.25)];
  const q3 = sorted[Math.floor((count - 1) * 0.75)];
  const iqr = q3 - q1;
  const outliers = sorted.filter((v) => v < q1 - 1.5 * iqr || v > q3 + 1.5 * iqr).length;
  return { count, min, max, mean, median, std, outliers };
}

function linearRegression(points) {
  const n = points.length;
  if (n < 2) return { slope: 0, intercept: 0, r2: 0, r: 0 };
  let sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
  for (const p of points) {
    sx += p.x; sy += p.y; sxx += p.x * p.x; syy += p.y * p.y; sxy += p.x * p.y;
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
      const str = String(v).trim();
      return /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(str) && !Number.isNaN(Date.parse(str));
    });
    const type = isNumeric ? "numeric" : isDate ? "datetime" : "categorical";
    const missingPct = ((rows.length - vals.length) / rows.length) * 100;
    const unique = new Set(vals.map(String)).size;
    if (isNumeric) return { col, type, nonNull: vals.length, missingPct, unique, ...stats(nums) };
    const freq = new Map();
    vals.forEach((v) => freq.set(String(v), (freq.get(String(v)) || 0) + 1));
    let topVal = "—", topCount = 0;
    freq.forEach((c, k) => { if (c > topCount) { topCount = c; topVal = k; } });
    return { col, type, nonNull: vals.length, missingPct, unique, topVal, outliers: 0 };
  });

  const numCols = profiles.filter((p) => p.type === "numeric" && p.unique > 1).map((p) => p.col);
  const correlations = [];
  for (let i = 0; i < numCols.length; i++) {
    for (let j = i + 1; j < numCols.length; j++) {
      const a = numCols[i], b = numCols[j];
      const pts = [];
      for (const r of rows) if (typeof r[a] === "number" && typeof r[b] === "number") pts.push({ x: r[a], y: r[b] });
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

function generateFallbackTelemetry() {
  const rows = [];
  const end = new Date("2026-12-03T15:00:00Z").getTime();
  for (const n of EMBEDDED_NODES) {
    const cutoff = end - n.last_seen_offset_hrs * 3600 * 1000;
    for (let h = 240; h >= 0; h--) {
      const ts = end - h * 3600 * 1000;
      if (ts > cutoff) continue;
      const d = new Date(ts);
      const ang = ((d.getUTCHours() - 14) / 24) * 2 * Math.PI;
      const temp = Number((29.5 + 6.0 * Math.cos(ang)).toFixed(2));
      const isTrain = [4, 10, 16, 22].includes(d.getUTCHours()) && h % 3 !== 0;
      const stype = n.sensor_type;
      rows.push({
        timestamp: d.toISOString().slice(0, 19).replace("T", " "),
        node_id: n.node_id,
        span: n.span,
        pga_max_axis: stype === "Vibration" ? Number((isTrain ? 215 + (h % 45) : 52 + (h % 14)).toFixed(2)) : "",
        frequency_hz: stype === "Vibration" ? Number((24.8 - 0.04 * (temp - 28) + (n.span === 14 ? -2.1 : 0)).toFixed(3)) : "",
        displacement_mm: stype === "Displacement" ? Number((14.2 + 0.45 * (temp - 28) + (isTrain ? 1.8 : 0)).toFixed(2)) : "",
        tilt_deg: stype === "Tilt" ? Number((0.012 + 0.0015 * (temp - 28)).toFixed(4)) : "",
        load_kn: stype === "Load Cell" ? Number((68.5 + (isTrain ? 38.0 : 0) + 0.25 * (temp - 28)).toFixed(2)) : "",
        wind_speed_ms: stype === "Weather" ? Number((6.2 + 2.8 * Math.sin(ang)).toFixed(2)) : "",
        temperature_c: temp,
        train_event_flag: isTrain ? 1 : 0,
      });
    }
  }
  return rows;
}

/* ---------- Reusable UI Components ---------- */
function Badge({ label }) {
  const s = String(label || "").toLowerCase();
  const cls =
    s === "active" || s === "resolved" ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/30"
    : s === "inactive" || s === "medium" || s === "acknowledged" || s === "warning" ? "bg-amber-500/20 text-amber-300 border-amber-500/30"
    : s === "critical" || s === "high" || s === "open" ? "bg-rose-500/20 text-rose-300 border-rose-500/30"
    : s === "low" || s === "info" ? "bg-sky-500/20 text-sky-300 border-sky-500/30"
    : "bg-slate-500/20 text-slate-300 border-slate-500/30";
  return <span className={`inline-block rounded-full border px-2 py-0.5 text-[11px] font-semibold ${cls}`}>{label || "—"}</span>;
}

function AnimatedNumber({ value, decimals = 1 }) {
  const [display, setDisplay] = useState(0);
  const prevRef = useRef(0);

  useEffect(() => {
    if (Number.isNaN(value) || value === null || value === undefined) return;
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) {
      setDisplay(value);
      prevRef.current = value;
      return;
    }
    const start = prevRef.current;
    const diff = value - start;
    const duration = 240;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now) => {
      const p = Math.min(1, (now - t0) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(start + diff * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
      else prevRef.current = value;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  if (Number.isNaN(value) || value === null || value === undefined) return <span>—</span>;
  return <span>{Number(display).toFixed(decimals)}</span>;
}

function EChartBox({ option, height = 300 }) {
  const ref = useRef(null);
  const chartRef = useRef(null);

  useEffect(() => {
    if (!ref.current || !window.echarts) return;
    const chart = window.echarts.init(ref.current, null, { renderer: "canvas" });
    chartRef.current = chart;
    const ro = new ResizeObserver(() => chart.resize());
    ro.observe(ref.current);
    return () => {
      ro.disconnect();
      chart.dispose();
    };
  }, []);

  useEffect(() => {
    if (chartRef.current && option) {
      chartRef.current.setOption(option, true);
    }
  }, [option]);

  return <div ref={ref} style={{ width: "100%", height: `${height}px` }} />;
}

/* ---------- 3D WebGL Godavari Bridge + Express Train (Three.js) ---------- */
function Bridge3DView({ nodes, trainActive, onSelectNode }) {
  const mountRef = useRef(null);
  const trainActiveRef = useRef(trainActive);
  const followTrainRef = useRef(false);
  const onSelectNodeRef = useRef(onSelectNode);
  const trainPosXRef = useRef(-36);
  const [followTrain, setFollowTrain] = useState(false);
  const cameraRef = useRef(null);
  const controlsRef = useRef(null);
  const hudRef = useRef(null);

  useEffect(() => { trainActiveRef.current = trainActive; }, [trainActive]);
  useEffect(() => { followTrainRef.current = followTrain; }, [followTrain]);
  useEffect(() => { onSelectNodeRef.current = onSelectNode; }, [onSelectNode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container || !window.THREE) return;
    const THREE = window.THREE;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0c0a09);
    scene.fog = new THREE.FogExp2(0x0c0a09, 0.0024);

    const width = container.clientWidth || 1000;
    const height = container.clientHeight || 380;
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.5, 1000);
    cameraRef.current = camera;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const camState = { theta: -0.45, phi: 1.18, radius: 105, tx: 0, ty: 6, dragging: false, lx: 0, ly: 0 };
    controlsRef.current = camState;
    const syncCamera = () => {
      const sinP = Math.sin(camState.phi);
      camera.position.set(
        camState.tx + camState.radius * sinP * Math.sin(camState.theta),
        camState.ty + camState.radius * Math.cos(camState.phi),
        camState.radius * sinP * Math.cos(camState.theta)
      );
      camera.lookAt(camState.tx, camState.ty, 0);
    };
    syncCamera();

    const dom = renderer.domElement;
    const onDown = (e) => { camState.dragging = true; camState.lx = e.clientX; camState.ly = e.clientY; };
    const onMove = (e) => {
      if (!camState.dragging) return;
      camState.theta -= (e.clientX - camState.lx) * 0.007;
      camState.phi = Math.max(0.25, Math.min(Math.PI / 2 - 0.04, camState.phi - (e.clientY - camState.ly) * 0.006));
      camState.lx = e.clientX; camState.ly = e.clientY;
    };
    const onUp = () => { camState.dragging = false; };
    const onWheel = (e) => { e.preventDefault(); camState.radius = Math.max(24, Math.min(240, camState.radius + e.deltaY * 0.08)); };
    dom.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    dom.addEventListener("wheel", onWheel, { passive: false });

    // Lighting
    scene.add(new THREE.HemisphereLight(0xfdba74, 0x1c1917, 0.75));
    const dirLight = new THREE.DirectionalLight(0xfff7ed, 1.15);
    dirLight.position.set(60, 90, 50);
    scene.add(dirLight);
    const rimLight = new THREE.DirectionalLight(0xf97316, 0.55);
    rimLight.position.set(-80, 40, -50);
    scene.add(rimLight);

    // River Godavari Water
    const water = new THREE.Mesh(
      new THREE.PlaneGeometry(460, 260),
      new THREE.MeshStandardMaterial({ color: 0x0b2a36, roughness: 0.28, metalness: 0.45 })
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = -4.5;
    scene.add(water);

    // Kovvur & Rajahmundry Banks
    const bankMat = new THREE.MeshStandardMaterial({ color: 0x2b221a, roughness: 0.9 });
    const leftBank = new THREE.Mesh(new THREE.BoxGeometry(55, 8, 220), bankMat);
    leftBank.position.set(-195, -2.5, 0);
    scene.add(leftBank);
    const rightBank = new THREE.Mesh(new THREE.BoxGeometry(55, 8, 220), bankMat);
    rightBank.position.set(195, -2.5, 0);
    scene.add(rightBank);

    // Godavari Mid-River Island (Spans 11-16)
    const islandSand = new THREE.Mesh(
      new THREE.CylinderGeometry(24, 30, 5.2, 32),
      new THREE.MeshStandardMaterial({ color: 0x574631, roughness: 0.95 })
    );
    islandSand.scale.set(1.2, 1, 2.2);
    islandSand.position.set(-14, -3.5, 0);
    scene.add(islandSand);
    const islandGreen = new THREE.Mesh(
      new THREE.CylinderGeometry(17, 21, 5.6, 28),
      new THREE.MeshStandardMaterial({ color: 0x224a32, roughness: 0.9 })
    );
    islandGreen.scale.set(1.15, 1, 1.9);
    islandGreen.position.set(-14, -3.2, 0);
    scene.add(islandGreen);

    // 28 Bowstring Arch Spans
    const spanLen = 12;
    const totalLen = 28 * spanLen;
    const startX = -totalLen / 2;
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x38302b, roughness: 0.7 });
    const pierMat = new THREE.MeshStandardMaterial({ color: 0x4b423c, roughness: 0.8 });
    const archMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0x7c2d12, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.4 });
    const hangerMat = new THREE.MeshStandardMaterial({ color: 0xfdba74, roughness: 0.4, metalness: 0.6 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.2 });

    // Continuous Deck & Steel Rails
    const deck = new THREE.Mesh(new THREE.BoxGeometry(totalLen + 16, 1.1, 4.8), deckMat);
    deck.position.set(0, 2.5, 0);
    scene.add(deck);
    [-0.75, 0.75].forEach((rz) => {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(totalLen + 16, 0.25, 0.16), railMat);
      rail.position.set(0, 3.15, rz);
      scene.add(rail);
    });

    const hangerGeo = new THREE.CylinderGeometry(0.05, 0.05, 1, 6);
    const pierGeo = new THREE.BoxGeometry(1.4, 8, 4.4);
    const capGeo = new THREE.BoxGeometry(2.1, 0.7, 5.1);

    for (let s = 0; s <= 28; s++) {
      const px = startX + s * spanLen;
      const pier = new THREE.Mesh(pierGeo, pierMat);
      pier.position.set(px, -1.8, 0);
      scene.add(pier);
      const cap = new THREE.Mesh(capGeo, pierMat);
      cap.position.set(px, 1.9, 0);
      scene.add(cap);

      if (s < 28) {
        const sx0 = px;
        const sx1 = px + spanLen;
        const midX = (sx0 + sx1) / 2;
        [-2.05, 2.05].forEach((az) => {
          const curve = new THREE.QuadraticBezierCurve3(
            new THREE.Vector3(sx0 + 0.3, 3.0, az),
            new THREE.Vector3(midX, 13.5, az),
            new THREE.Vector3(sx1 - 0.3, 3.0, az)
          );
          const archMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.22, 6, false), archMat);
          scene.add(archMesh);
        });
        for (let h = 1; h <= 6; h++) {
          const hx = sx0 + (spanLen * h) / 7;
          const t = (hx - midX) / (spanLen / 2);
          const archY = 3.0 + 5.25 * (1 - t * t);
          const hLen = Math.max(0.5, archY - 3.0);
          [-2.05, 2.05].forEach((az) => {
            const hg = new THREE.Mesh(hangerGeo, hangerMat);
            hg.scale.set(1, hLen, 1);
            hg.position.set(hx, 3.0 + hLen / 2, az);
            scene.add(hg);
          });
        }
      }
    }

    // 265 3D Sensor Pins
    const pinGeo = new THREE.SphereGeometry(0.28, 10, 10);
    const matActive = new THREE.MeshBasicMaterial({ color: 0x22c55e });
    const matInactive = new THREE.MeshBasicMaterial({ color: 0xf59e0b });
    const matCritical = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    const sensorMeshes = [];

    nodes.forEach((n) => {
      const wx = ((Number(n.x_coord) - 60) / 1800) * totalLen + startX;
      const lvl = String(n.level || "");
      const wy = lvl.includes("Arch") ? 7.6 : lvl.includes("Hanger") ? 5.2 : lvl.includes("Pier") ? 2.0 : 3.4;
      const wz = lvl.includes("3C") || lvl.includes("4D") || lvl.includes("5C") || lvl.includes("2B") ? -2.05 : lvl.includes("Hanger") || lvl.includes("Arch") ? 2.05 : 0;
      const st = String(n.status || "").toLowerCase();
      const mat = st === "active" ? matActive : st === "inactive" ? matInactive : matCritical;
      const mesh = new THREE.Mesh(pinGeo, mat);
      mesh.position.set(wx, wy, wz);
      mesh.userData = { node: n };
      scene.add(mesh);
      sensorMeshes.push(mesh);
    });

    // Detailed 3D Indian Railways Express Train (WDP-4/WAP-7 Loco + 5 Coaches + Headlight + Load Glow)
    const trainGroup = new THREE.Group();
    const locoBodyMat = new THREE.MeshStandardMaterial({ color: 0xf97316, metalness: 0.45, roughness: 0.3 });
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.5, roughness: 0.25 });
    const coachMat = new THREE.MeshStandardMaterial({ color: 0xea580c, metalness: 0.35, roughness: 0.35 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.6, roughness: 0.3 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.3 });

    // Locomotive
    const loco = new THREE.Group();
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.35, 2.0), locoBodyMat);
    chassis.position.set(0, 1.05, 0);
    loco.add(chassis);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.05, 1.9), cabMat);
    nose.position.set(3.9, 0.9, 0);
    loco.add(nose);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 1.85), roofMat);
    roof.position.set(0, 1.82, 0);
    loco.add(roof);
    const windShield = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.45, 1.5), new THREE.MeshBasicMaterial({ color: 0xbae6fd }));
    windShield.position.set(3.62, 1.35, 0);
    loco.add(windShield);
    // Headlight & Beam Cone
    const beam = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 12, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );
    beam.rotation.z = Math.PI / 2;
    beam.position.set(10.5, 1.0, 0);
    loco.add(beam);
    // Bogie wheels
    [-2.4, -1.4, 1.4, 2.4].forEach((wx) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 2.15, 12), wheelMat);
      w.rotation.x = Math.PI / 2;
      w.position.set(wx, 0.34, 0);
      loco.add(w);
    });
    loco.position.set(18, 3.2, 0);
    trainGroup.add(loco);

    // 5 Articulated Coaches
    for (let c = 0; c < 5; c++) {
      const coach = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.3, 1.95), coachMat);
      body.position.set(0, 1.02, 0);
      coach.add(body);
      const cRoof = new THREE.Mesh(new THREE.BoxGeometry(6.3, 0.2, 1.85), roofMat);
      cRoof.position.set(0, 1.75, 0);
      coach.add(cRoof);
      const winStrip = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.35, 1.98), cabMat);
      winStrip.position.set(0, 1.2, 0);
      coach.add(winStrip);
      [-2.1, 2.1].forEach((wx) => {
        const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.1, 10), wheelMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(wx, 0.32, 0);
        coach.add(w);
      });
      coach.position.set(10.6 - c * 6.9, 3.2, 0);
      trainGroup.add(coach);
    }

    // Dynamic Load Glow Ring under Train
    const loadRing = new THREE.Mesh(
      new THREE.RingGeometry(2.5, 14, 32),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.3, side: THREE.DoubleSide })
    );
    loadRing.rotation.x = -Math.PI / 2;
    loadRing.position.set(4, 3.22, 0);
    trainGroup.add(loadRing);

    trainGroup.position.x = trainPosXRef.current;
    scene.add(trainGroup);

    // Click picking for 3D sensors
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onClick = (evt) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((evt.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((evt.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(sensorMeshes);
      if (hits.length && onSelectNodeRef.current) onSelectNodeRef.current(hits[0].object.userData.node);
    };
    renderer.domElement.addEventListener("click", onClick);

    const onResize = () => {
      if (!container) return;
      const w = container.clientWidth || 1000;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", onResize);

    let last = performance.now();
    let ticks = 0;
    const tick3D = () => {
      ticks++;
      const now = performance.now();
      const dt = Math.max(0.016, Math.min(0.05, (now - last) / 1000));
      last = now;
      if (trainActiveRef.current) {
        trainGroup.visible = true;
        trainGroup.position.x += dt * 28;
        if (trainGroup.position.x > -startX + 35) trainGroup.position.x = startX - 35;
        trainPosXRef.current = trainGroup.position.x;
        loadRing.material.opacity = 0.22 + 0.14 * Math.sin(now * 0.008);
        if (followTrainRef.current) {
          camState.tx += ((trainGroup.position.x + 8) - camState.tx) * 0.12;
          camState.radius += (42 - camState.radius) * 0.08;
        }
        if (hudRef.current) {
          const spanIdx = Math.max(1, Math.min(28, Math.floor((trainGroup.position.x + 18 - startX) / spanLen) + 1));
          hudRef.current.textContent = `• Train Span ${spanIdx}/28 (x=${trainGroup.position.x.toFixed(1)})`;
        }
      } else {
        trainGroup.visible = false;
        if (hudRef.current) hudRef.current.textContent = "";
      }
      syncCamera();
      renderer.render(scene, camera);
    };
    tick3D();
    const timer3D = setInterval(tick3D, 33);

    return () => {
      clearInterval(timer3D);
      window.removeEventListener("resize", onResize);
      dom.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      dom.removeEventListener("wheel", onWheel);
      renderer.domElement.removeEventListener("click", onClick);
      renderer.dispose();
    };
  }, [nodes]);

  const resetCamera = () => {
    setFollowTrain(false);
    if (controlsRef.current) {
      controlsRef.current.theta = -0.45;
      controlsRef.current.phi = 1.18;
      controlsRef.current.radius = 105;
      controlsRef.current.tx = 0;
      controlsRef.current.ty = 6;
    }
  };



  return (
    <div className="relative h-[400px] w-full overflow-hidden rounded-lg border border-[#3d312a] bg-[#0c0a09]">
      <div ref={mountRef} className="h-full w-full" />
      <div className="absolute left-3 top-3 flex flex-wrap items-center gap-2 rounded-lg border border-[#3d312a] bg-[#120f0e]/85 px-3 py-1.5 text-[11px] text-gray-200 backdrop-blur">
        <span className="font-semibold text-orange-400">3D WebGL Twin ({nodes.length} Sensors)</span>
        <span ref={hudRef} className="font-semibold text-emerald-300" />
        <span className="text-gray-400">• Drag to Orbit • Scroll to Zoom • Click any 3D pin</span>
      </div>
      <div className="absolute right-3 top-3 flex gap-2">
        <button
          type="button"
          onClick={() => setFollowTrain((v) => !v)}
          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${followTrain ? "border-orange-400 bg-orange-500 text-white" : "border-[#3d312a] bg-[#120f0e]/85 text-gray-200 hover:border-orange-500"}`}
        >
          {followTrain ? "Follow Train: ON" : "Follow Train: OFF"}
        </button>
        <button type="button" onClick={resetCamera} className="rounded-lg border border-[#3d312a] bg-[#120f0e]/85 px-2.5 py-1 text-[11px] font-semibold text-gray-200 backdrop-blur hover:border-orange-500">
          Reset Camera
        </button>
      </div>
    </div>
  );
}

/* ---------- Login Credentials (SHA-256 Digests) ---------- */
const AUTH_ACCOUNTS = [
  {
    id: "clove-engineer",
    role: "Lead SHM Engineer",
    hash: "31a2b46c8e8f13cf365f3b04137c6c102c4fd9465c5078b8a87419b444a61624",
  },
  {
    id: "scr-admin",
    role: "SCR Bridge Engineering",
    hash: "ba69b85c02a88ff84617945d159cca4e9eb6f965746824acb6fbc5539bee3c51",
  },
];

const CUSTOM_ACCOUNTS_KEY = "cm_custom_accounts";
const LOGIN_LOCKOUT_KEY = "cm_login_lockout";
const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_SECONDS = 30;

function getStoredCustomAccounts() {
  try {
    const raw = localStorage.getItem(CUSTOM_ACCOUNTS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter((a) => a && a.id && a.hash) : [];
  } catch {
    return [];
  }
}

function saveStoredCustomAccounts(list) {
  try {
    localStorage.setItem(CUSTOM_ACCOUNTS_KEY, JSON.stringify(list));
  } catch {}
}

function readLockoutState() {
  try {
    const raw = sessionStorage.getItem(LOGIN_LOCKOUT_KEY);
    return raw ? JSON.parse(raw) : { fails: 0, lockUntil: 0 };
  } catch {
    return { fails: 0, lockUntil: 0 };
  }
}

function writeLockoutState(state) {
  try {
    sessionStorage.setItem(LOGIN_LOCKOUT_KEY, JSON.stringify(state));
  } catch {}
}

async function sha256FullHex(text) {
  const buf = await window.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function LoginGate({ onLogin }) {
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [lockState, setLockState] = useState(() => readLockoutState());
  const [nowMs, setNowMs] = useState(() => Date.now());

  const lockRemaining = Math.max(0, Math.ceil((lockState.lockUntil - nowMs) / 1000));

  useEffect(() => {
    if (lockRemaining <= 0) return;
    const id = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(id);
  }, [lockRemaining]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    const currentNow = Date.now();
    if (lockState.lockUntil > currentNow) {
      setNowMs(currentNow);
      setError(`Too many failed attempts. Sign-in locked for ${Math.ceil((lockState.lockUntil - currentNow) / 1000)}s.`);
      return;
    }

    const idTrim = loginId.trim();
    if (!idTrim || !password) {
      setError("Please enter both Login ID and Password.");
      return;
    }
    setBusy(true);
    try {
      const digest = await sha256FullHex(`${idTrim}:${password}`);
      const allAccounts = [...getStoredCustomAccounts(), ...AUTH_ACCOUNTS];
      const match = allAccounts.find((a) => a.id === idTrim && a.hash === digest);
      if (!match) {
        const prevFails = lockState.lockUntil && lockState.lockUntil <= currentNow ? 0 : lockState.fails;
        const nextFails = prevFails + 1;
        if (nextFails >= MAX_LOGIN_ATTEMPTS) {
          const until = currentNow + LOCKOUT_SECONDS * 1000;
          const nextLock = { fails: nextFails, lockUntil: until };
          setLockState(nextLock);
          writeLockoutState(nextLock);
          setNowMs(currentNow);
          setError(`Account access locked for ${LOCKOUT_SECONDS}s after ${MAX_LOGIN_ATTEMPTS} failed attempts.`);
          onLogin(null, `Brute-force lockout (${LOCKOUT_SECONDS}s) triggered for "${idTrim}"`);
        } else {
          const nextLock = { fails: nextFails, lockUntil: 0 };
          setLockState(nextLock);
          writeLockoutState(nextLock);
          setError(`Invalid Login ID or Password (${MAX_LOGIN_ATTEMPTS - nextFails} attempts remaining).`);
          onLogin(null, `Failed login attempt ${nextFails}/${MAX_LOGIN_ATTEMPTS} for "${idTrim}"`);
        }
        setBusy(false);
        return;
      }
      const cleanLock = { fails: 0, lockUntil: 0 };
      setLockState(cleanLock);
      writeLockoutState(cleanLock);
      const userObj = { id: match.id, role: match.role, signedInAt: new Date().toLocaleTimeString() };
      sessionStorage.setItem("cm_auth_user", JSON.stringify(userObj));
      onLogin(userObj);
    } catch {
      setError("WebCrypto authentication unavailable in this context.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#120f0e] px-4 py-8 text-gray-100">
      <div className="pointer-events-none absolute -left-32 -top-32 h-96 w-96 rounded-full bg-orange-500/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 h-96 w-96 rounded-full bg-amber-500/10 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASE_OUT }}
        className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-2xl border border-[#3d312a] bg-[#1c1715] shadow-2xl shadow-black/70 lg:grid-cols-12"
      >
        {/* Left Generic BHMS Visual Panel */}
        <div className="flex flex-col justify-between border-b border-[#3d312a] bg-gradient-to-br from-[#1f1916] via-[#171311] to-[#120f0e] p-7 lg:col-span-7 lg:border-b-0 lg:border-r lg:p-9">
          <div>
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 text-base font-bold text-white shadow-lg shadow-orange-900/40">
                CM
              </div>
              <div>
                <div className="text-xs font-semibold uppercase tracking-widest text-orange-400">Clove Mercuro</div>
                <h1 className="text-xl font-bold text-white">Bridge Health Monitoring System</h1>
              </div>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-gray-300">
              Real-time structural health monitoring during live train transit. Sign in to load your active bridge project, inspect dynamic sensor responses, and review structural diagnostics.
            </p>

            {/* Generic BHMS Animated Bridge & Train Transit Visual */}
            <div className="mt-6 overflow-hidden rounded-xl border border-[#3d312a] bg-[#120f0e] p-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-gray-400">
                <span className="font-semibold text-orange-300">Live Structural Load &amp; Health Monitor</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-400">
                  <i className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  BHMS Ready
                </span>
              </div>
              <svg viewBox="0 0 640 165" className="h-36 w-full">
                <defs>
                  <linearGradient id="bhmsWater" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#1e293b" stopOpacity="0.6" />
                    <stop offset="100%" stopColor="#0f172a" stopOpacity="0.9" />
                  </linearGradient>
                  <linearGradient id="trainGlow" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#f97316" stopOpacity="0" />
                    <stop offset="50%" stopColor="#fb923c" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Water band */}
                <rect x="0" y="122" width="640" height="43" rx="4" fill="url(#bhmsWater)" />
                {/* Piers */}
                {[55, 225, 415, 585].map((px) => (
                  <rect key={px} x={px - 6} y="106" width="12" height="36" rx="2" fill="#44403c" />
                ))}
                {/* Bridge Deck */}
                <line x1="15" y1="106" x2="625" y2="106" stroke="#78716c" strokeWidth="5" />
                <line x1="15" y1="103" x2="625" y2="103" stroke="#f97316" strokeWidth="1.5" strokeOpacity="0.55" />

                {/* 3 Generic Bowstring Arches + Hangers + Health Pins */}
                {[
                  { x0: 55, x1: 225 },
                  { x0: 225, x1: 415 },
                  { x0: 415, x1: 585 },
                ].map((sp, idx) => {
                  const xm = (sp.x0 + sp.x1) / 2;
                  const w = sp.x1 - sp.x0;
                  return (
                    <g key={idx}>
                      <path d={`M ${sp.x0} 106 Q ${xm} 18 ${sp.x1} 106`} fill="none" stroke="#f97316" strokeWidth="3.2" />
                      {[0.2, 0.35, 0.5, 0.65, 0.8].map((f, j) => (
                        <line key={j} x1={sp.x0 + f * w} y1={64} x2={sp.x0 + f * w} y2="106" stroke="rgba(253,186,116,0.35)" strokeWidth="1.3" />
                      ))}
                      <circle cx={xm} cy="62" r="4" fill="#22c55e" />
                      <circle cx={xm} cy="62" r="9" className="pulse-ring" fill="rgba(34,197,94,0.3)" />
                    </g>
                  );
                })}

                {/* Animated Train Transit Across Deck */}
                <g>
                  <animateTransform
                    attributeName="transform"
                    type="translate"
                    from="-140 0"
                    to="680 0"
                    dur="6s"
                    repeatCount="indefinite"
                  />
                  <rect x="-15" y="92" width="145" height="18" rx="6" fill="url(#trainGlow)" />
                  <rect x="0" y="93" width="34" height="9" rx="2" fill="#f97316" stroke="#fff7ed" strokeWidth="0.8" />
                  <rect x="38" y="93" width="34" height="9" rx="2" fill="#ea580c" stroke="#fed7aa" strokeWidth="0.8" />
                  <rect x="76" y="93" width="38" height="9" rx="2" fill="#f97316" stroke="#fff7ed" strokeWidth="0.8" />
                  <path d="M 114 93 L 123 97 L 123 102 L 114 102 Z" fill="#fff7ed" />
                </g>
              </svg>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {[
                { val: "Live Transit", lbl: "Train Load Sync" },
                { val: "24×7 BHMS", lbl: "Structural Health" },
                { val: "Multi-Project", lbl: "Cloud Upload Ready" },
              ].map((m) => (
                <div key={m.val} className="rounded-lg border border-[#3d312a] bg-[#171311] px-3 py-2.5">
                  <div className="text-xs font-bold text-orange-400">{m.val}</div>
                  <div className="text-[11px] text-gray-400">{m.lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 text-[11px] text-gray-500">
            Clove Technologies • Structural Health Monitoring Platform
          </div>
        </div>

        {/* Right Sign-In Form Panel */}
        <div className="flex flex-col justify-center p-7 lg:col-span-5 lg:p-9">
          <div className="mb-6">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
              <i className="h-2 w-2 rounded-full bg-emerald-400" />
              Authorized Access Portal
            </span>
            <h2 className="mt-3 text-xl font-bold text-white">Operator Sign In</h2>
            <p className="mt-1 text-xs text-gray-400">Enter your assigned Login ID and Password to open the monitoring workspace.</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-gray-300">Login ID</label>
              <input
                type="text"
                autoComplete="username"
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter Operator Login ID"
                disabled={lockRemaining > 0}
                className="mt-1.5 w-full rounded-lg border border-[#3d312a] bg-[#120f0e] px-3 py-2.5 text-sm text-gray-100 placeholder-gray-500 transition-colors focus:border-orange-500 focus:outline-none disabled:opacity-50"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-300">Password</label>
              <div className="relative mt-1.5">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter access password"
                  disabled={lockRemaining > 0}
                  className="w-full rounded-lg border border-[#3d312a] bg-[#120f0e] px-3 py-2.5 pr-16 text-sm text-gray-100 placeholder-gray-500 transition-colors focus:border-orange-500 focus:outline-none disabled:opacity-50"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded px-2 py-0.5 text-[11px] font-semibold text-gray-400 hover:text-orange-400"
                >
                  {showPw ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            <AnimatePresence>
              {(error || lockRemaining > 0) && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18, ease: EASE_OUT }}
                  className="rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs text-rose-300"
                >
                  {lockRemaining > 0
                    ? `Sign-in temporarily locked after ${MAX_LOGIN_ATTEMPTS} failed attempts. Retry in ${lockRemaining}s.`
                    : error}
                </motion.div>
              )}
            </AnimatePresence>

            <button
              type="submit"
              disabled={busy || lockRemaining > 0}
              className="w-full rounded-lg bg-orange-600 py-2.5 text-sm font-semibold text-white shadow-lg shadow-orange-950/50 transition-colors duration-200 hover:bg-orange-500 disabled:opacity-60"
            >
              {lockRemaining > 0
                ? `Locked (${lockRemaining}s)`
                : busy
                ? "Verifying Credentials…"
                : "Sign In to BHMS →"}
            </button>
          </form>

          <div className="mt-5 rounded-lg border border-[#3d312a] bg-[#120f0e] p-3 text-[11px] text-gray-400">
            <strong className="text-orange-300">Session Security:</strong> Credentials are verified locally via SHA-256 hashing. Operator accounts can be managed inside the portal after sign-in.
          </div>
        </div>
      </motion.div>
    </div>
  );
}

function OperatorAccountManager({ onLog }) {
  const [customAccounts, setCustomAccounts] = useState(() => getStoredCustomAccounts());
  const [newId, setNewId] = useState("");
  const [newRole, setNewRole] = useState("SHM Field Engineer");
  const [newPassword, setNewPassword] = useState("");
  const [msg, setMsg] = useState("");

  const handleAddAccount = async (e) => {
    e.preventDefault();
    setMsg("");
    const idTrim = newId.trim();
    if (idTrim.length < 3) {
      setMsg("Login ID must be at least 3 characters.");
      return;
    }
    if (newPassword.length < 8) {
      setMsg("Password must be at least 8 characters.");
      return;
    }
    const hash = await sha256FullHex(`${idTrim}:${newPassword}`);
    const next = [
      ...customAccounts.filter((a) => a.id !== idTrim),
      { id: idTrim, role: newRole.trim() || "SHM Operator", hash, createdAt: new Date().toLocaleDateString() },
    ];
    setCustomAccounts(next);
    saveStoredCustomAccounts(next);
    setNewId("");
    setNewPassword("");
    setMsg(`Saved SHA-256 credentials for "${idTrim}".`);
    onLog("FW-3 Access Gate", "ALLOW", `Created/updated operator account "${idTrim}" (${newRole})`);
  };

  const handleDelete = (idToRemove) => {
    const next = customAccounts.filter((a) => a.id !== idToRemove);
    setCustomAccounts(next);
    saveStoredCustomAccounts(next);
    onLog("FW-3 Access Gate", "QUARANTINE", `Removed custom operator account "${idToRemove}"`);
  };

  return (
    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">Operator Account Management</h3>
          <p className="text-xs text-gray-400">Create or update operator login credentials (stored as SHA-256 digests in browser storage)</p>
        </div>
        {customAccounts.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setCustomAccounts([]);
              saveStoredCustomAccounts([]);
              setMsg("Cleared all custom operator accounts.");
              onLog("FW-3 Access Gate", "QUARANTINE", "Cleared all custom operator accounts");
            }}
            className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
          >
            Reset Custom Accounts
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form onSubmit={handleAddAccount} className="space-y-2.5 rounded-lg border border-[#3d312a] bg-[#120f0e] p-3">
          <div className="text-xs font-semibold text-orange-300">Add / Update Operator</div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <input
              type="text"
              value={newId}
              onChange={(e) => setNewId(e.target.value)}
              placeholder="New Login ID (e.g. bridge-ops)"
              className="rounded-lg border border-[#3d312a] bg-[#1c1715] px-2.5 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:border-orange-500 focus:outline-none"
            />
            <input
              type="text"
              value={newRole}
              onChange={(e) => setNewRole(e.target.value)}
              placeholder="Role Title"
              className="rounded-lg border border-[#3d312a] bg-[#1c1715] px-2.5 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:border-orange-500 focus:outline-none"
            />
          </div>
          <div className="flex gap-2">
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Password (min 8 characters)"
              className="flex-1 rounded-lg border border-[#3d312a] bg-[#1c1715] px-2.5 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:border-orange-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
            >
              Save Account
            </button>
          </div>
          {msg && <div className="text-[11px] text-emerald-400">{msg}</div>}
        </form>

        <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-3">
          <div className="mb-2 text-xs font-semibold text-gray-300">Active Operator Roster</div>
          <div className="space-y-1.5 text-xs">
            {AUTH_ACCOUNTS.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded border border-[#3d312a]/70 bg-[#1c1715] px-2.5 py-1.5">
                <div>
                  <span className="font-semibold text-gray-100">{a.id}</span>
                  <span className="ml-2 text-[11px] text-gray-400">{a.role}</span>
                </div>
                <span className="rounded bg-[#28211d] px-2 py-0.5 text-[10px] text-orange-300">Built-in</span>
              </div>
            ))}
            {customAccounts.map((a) => (
              <div key={a.id} className="flex items-center justify-between rounded border border-emerald-500/30 bg-[#1c1715] px-2.5 py-1.5">
                <div>
                  <span className="font-semibold text-emerald-300">{a.id}</span>
                  <span className="ml-2 text-[11px] text-gray-400">{a.role}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleDelete(a.id)}
                  className="rounded border border-rose-500/40 px-2 py-0.5 text-[10px] text-rose-300 hover:bg-rose-500/15"
                >
                  Remove
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Main App ---------- */
function App() {
  const [authUser, setAuthUser] = useState(() => {
    try {
      const raw = sessionStorage.getItem("cm_auth_user");
      return raw ? JSON.parse(raw) : null;
    } catch { return null; }
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [nodes, setNodes] = useState([]);
  const [telemetry, setTelemetry] = useState([]);
  const [alarms, setAlarms] = useState([]);
  const [datasets, setDatasets] = useState({});
  const [activeDatasetName, setActiveDatasetName] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedSpan, setSelectedSpan] = useState(null);
  const [selectedSensorType, setSelectedSensorType] = useState("all");
  const [drawerNode, setDrawerNode] = useState(null);
  const [hoveredPin, setHoveredPin] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [metric, setMetric] = useState("pga_max_axis");
  const [windowHours, setWindowHours] = useState("all");
  const [liveStreaming, setLiveStreaming] = useState(false);
  const [statusText, setStatusText] = useState("Loading dataset…");
  const [projectTitle, setProjectTitle] = useState("Godavari Arch Bridge (Br. No. 248)");
  const [apiUrl, setApiUrl] = useState("https://q04qlqcydj.execute-api.eu-north-1.amazonaws.com/telemetry");
  const [twinMode, setTwinMode] = useState("3d");
  const [zoomSpan, setZoomSpan] = useState(14);
  const [trainActive, setTrainActive] = useState(false);
  const [trainX, setTrainX] = useState(-240);
  const trainXRef = useRef(-240);
  const [cloudAutoSync, setCloudAutoSync] = useState(false);
  const [customX, setCustomX] = useState("");
  const [customY, setCustomY] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [trustedHostsText, setTrustedHostsText] = useState("amazonaws.com, clovemercuro.com, ajay7919.github.io, github.io, localhost");
  const [quarantinedRows, setQuarantinedRows] = useState([]);
  const [datasetHash, setDatasetHash] = useState("pending…");
  const rateTimestampsRef = useRef([]);
  const seenPacketSigsRef = useRef(new Set());
  const [securityLogs, setSecurityLogs] = useState([
    { ts: new Date().toLocaleTimeString(), fw: "FW-1 Input & CSP", action: "ALLOW", detail: "Strict CSP + Prototype-pollution & XSS sanitizer armed" },
    { ts: new Date().toLocaleTimeString(), fw: "FW-2 Origin Guard", action: "ALLOW", detail: "HTTPS-only + SSRF IP block + domain allowlist armed" },
    { ts: new Date().toLocaleTimeString(), fw: "FW-3 Telemetry Sanity", action: "ALLOW", detail: "Godavari 248 physical sensor bounds check armed" },
    { ts: new Date().toLocaleTimeString(), fw: "FW-4 Rate & Replay", action: "ALLOW", detail: "10 req/min burst limiter + (node_id, timestamp) replay filter armed" },
    { ts: new Date().toLocaleTimeString(), fw: "FW-5 Schema & SHA-256", action: "ALLOW", detail: "Schema signature check + SHA-256 integrity hash armed" },
  ]);

  const checkRateLimit = useCallback((sourceLabel) => {
    const now = Date.now();
    rateTimestampsRef.current = rateTimestampsRef.current.filter((t) => now - t < RATE_WINDOW_MS);
    if (rateTimestampsRef.current.length >= MAX_REQUESTS_PER_MIN) {
      addSecurityLog("FW-4 Rate & Replay", "BLOCK", `Rate limit exceeded (> ${MAX_REQUESTS_PER_MIN}/min) on ${sourceLabel}`);
      return false;
    }
    rateTimestampsRef.current.push(now);
    return true;
  }, [addSecurityLog]);

  const addSecurityLog = useCallback((fw, action, detail) => {
    setSecurityLogs((prev) => [{ ts: new Date().toLocaleTimeString(), fw, action, detail }, ...prev].slice(0, 30));
  }, []);

  const registerDataset = useCallback((name, rows) => {
    const prof = profileDataset(rows);
    setDatasets((prev) => ({ ...prev, [name]: { rows, ...prof } }));
    setActiveDatasetName(name);
  }, []);

  const loadDefaultDemo = useCallback(async () => {
    setLoading(true);
    setSelectedNodeId(null);
    setSelectedSpan(null);
    setSelectedSensorType("all");
    setDrawerNode(null);
    setProjectTitle("Godavari Arch Bridge (Br. No. 248)");
    let nRows = EMBEDDED_NODES, tRows = [], aRows = EMBEDDED_ALARMS;
    try {
      const [nRes, tRes, aRes] = await Promise.all([
        fetch("Nodes_Metadata.csv?v=265"),
        fetch("Sensor_Telemetry.csv?v=265"),
        fetch("Alarms_Log.csv?v=265"),
      ]);
      if (!nRes.ok || !tRes.ok || !aRes.ok) throw new Error("Fetch failed");
      nRows = parseCSV(await nRes.text());
      tRows = parseCSV(await tRes.text());
      aRows = parseCSV(await aRes.text());
      setStatusText("Godavari 5-Sensor BHMS Loaded");
    } catch {
      tRows = generateFallbackTelemetry();
      setStatusText("Godavari 5-Sensor Demo Loaded");
    }
    setNodes(nRows);
    setTelemetry(tRows);
    setAlarms(aRows);
    setDatasets({
      "Nodes_Metadata.csv": { rows: nRows, ...profileDataset(nRows) },
      "Alarms_Log.csv": { rows: aRows, ...profileDataset(aRows) },
      "Sensor_Telemetry.csv": { rows: tRows, ...profileDataset(tRows) },
    });
    tRows.forEach((r) => { if (r.node_id && r.timestamp) seenPacketSigsRef.current.add(`${r.node_id}|${r.timestamp}`); });
    computeSha256Hex(JSON.stringify(tRows.slice(0, 200))).then(setDatasetHash);
    setActiveDatasetName("Sensor_Telemetry.csv");
    setTimeout(() => setLoading(false), 260);
  }, []);

  useEffect(() => { loadDefaultDemo(); }, [loadDefaultDemo]);

  // Live AWS/Mercuro Cloud Polling & Train-Passage Telemetry Simulation
  useEffect(() => {
    if (!liveStreaming && !trainActive) return;
    const id = setInterval(() => {
      const nowTs = new Date().toISOString().slice(0, 19).replace("T", " ");
      setTelemetry((prev) => {
        const activeNodes = nodes.filter((n) => String(n.status).toLowerCase() === "active");
        const nextRows = activeNodes.map((n) => {
          const temp = Number((29 + (Math.random() - 0.5) * 3).toFixed(2));
          const st = n.sensor_type;
          const nearTrain = trainActive && Math.abs(Number(n.x_coord) - trainXRef.current) < 180;
          return {
            timestamp: nowTs,
            node_id: n.node_id,
            span: n.span,
            pga_max_axis: st === "Vibration" ? Number((nearTrain ? 185 + Math.random() * 80 : 48 + Math.random() * 24).toFixed(2)) : "",
            frequency_hz: st === "Vibration" ? Number((24.8 - 0.04 * (temp - 28) + (Number(n.span) === 14 ? -2.1 : 0)).toFixed(3)) : "",
            displacement_mm: st === "Displacement" ? Number((14.2 + 0.45 * (temp - 28) + (nearTrain ? 1.8 : 0) + (Math.random() - 0.5) * 0.4).toFixed(2)) : "",
            tilt_deg: st === "Tilt" ? Number((0.012 + (Math.random() - 0.5) * 0.004).toFixed(4)) : "",
            load_kn: st === "Load Cell" ? Number((68.5 + (nearTrain ? 36 : 0) + Math.random() * 6).toFixed(2)) : "",
            wind_speed_ms: st === "Weather" ? Number((5.8 + Math.random() * 3.5).toFixed(2)) : "",
            temperature_c: temp,
            train_event_flag: nearTrain ? 1 : 0,
          };
        });
        return [...prev, ...nextRows];
      });
      setStatusText(trainActive ? `Train Passage Live • ${nowTs.slice(11)}` : `Live AWS/Mercuro Sync • ${nowTs.slice(11)}`);
    }, 2500);
    return () => clearInterval(id);
  }, [liveStreaming, trainActive, nodes]);

  // Smooth 2D Train Passage Animation (only needed when viewing 2D modes; 3D mode animates directly in Three.js)
  useEffect(() => {
    if (!trainActive || twinMode === "3d") { trainXRef.current = -240; return; }
    const prefersReduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) { trainXRef.current = 960; setTrainX(960); return; }
    let raf = 0;
    let last = 0;
    let lastReactUpdate = 0;
    const step = (now) => {
      if (!last) last = now;
      const dt = Math.max(0.016, Math.min(0.05, ((now || performance.now()) - last) / 1000));
      last = now || performance.now();
      const next = trainXRef.current > 2140 ? -240 : trainXRef.current + dt * 240;
      trainXRef.current = next;
      if (now - lastReactUpdate > 50) {
        lastReactUpdate = now;
        setTrainX(next);
      }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [trainActive, twinMode]);

  // Continuous AWS Cloud Platform Polling (every 5s when Cloud Auto-Sync is ON)
  useEffect(() => {
    if (!cloudAutoSync) return;
    const poll = async () => {
      const url = apiUrl.trim();
      if (!url) return;
      const allowlist = trustedHostsText.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
      const check = validateCloudApiUrl(url, allowlist);
      if (!check.ok) {
        addSecurityLog("FW-2 Origin Guard", "BLOCK", `Cloud Auto-Sync blocked: ${check.reason}`);
        setCloudAutoSync(false);
        return;
      }
      try {
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        const d = JSON.parse(text);
        const rawRows = Array.isArray(d) ? d : (d.data || d.rows || []);
        if (!rawRows.length) return;
        const { cleaned } = sanitizeInputRows(rawRows);
        const { unique, replayCount } = deduplicateReplayRows(cleaned, seenPacketSigsRef.current);
        const { valid, quarantined } = quarantineTelemetryRows(unique);
        if (quarantined.length) {
          setQuarantinedRows((prev) => [...quarantined, ...prev].slice(0, 50));
          addSecurityLog("FW-3 Telemetry Sanity", "QUARANTINE", `Cloud Sync quarantined ${quarantined.length} packet(s)`);
        }
        if (valid.length) {
          setTelemetry((prev) => [...prev, ...valid]);
          addSecurityLog("FW-2 Origin Guard", "ALLOW", `Cloud Sync ingested ${valid.length} new packet(s) from ${check.host}`);
        }
        setStatusText(`AWS Cloud Live (${new Date().toLocaleTimeString()})${replayCount ? ` • ${replayCount} cached` : ""}`);
      } catch (err) {
        setStatusText(`AWS Sync Wait: ${err.message}`);
      }
    };
    poll();
    const id = setInterval(poll, 5000);
    return () => clearInterval(id);
  }, [cloudAutoSync, apiUrl, trustedHostsText, addSecurityLog]);

  const handleUploadedFiles = async (fileList) => {
    const files = [...fileList];
    if (!files.length) return;
    if (!checkRateLimit("File Upload")) return;
    setLoading(true);
    let loadedGeneric = false;
    let lastName = "";
    for (const f of files) {
      if (!/\.(csv|json)$/i.test(f.name)) {
        addSecurityLog("FW-1 Input & CSP", "BLOCK", `Rejected unsupported file type: ${f.name}`);
        continue;
      }
      if (f.size > MAX_FILE_BYTES) {
        addSecurityLog("FW-1 Input & CSP", "BLOCK", `Rejected oversized file (${(f.size / 1048576).toFixed(1)} MB > 10 MB): ${f.name}`);
        continue;
      }
      const text = await f.text();
      const rawRows = f.name.toLowerCase().endsWith(".json")
        ? (() => { const p = JSON.parse(text); return Array.isArray(p) ? p : (p.data || p.rows || [p]); })()
        : parseCSV(text);
      if (!rawRows.length) continue;
      const { cleaned, sanitizedCells, truncated } = sanitizeInputRows(rawRows);
      if (sanitizedCells > 0 || truncated) {
        addSecurityLog("FW-1 Input & CSP", "SANITIZE", `${f.name}: cleaned ${sanitizedCells} cell(s)${truncated ? ", capped at 100k rows" : ""}`);
      }
      const role = detectTableRole(f.name, cleaned);
      const schema = validateSchemaRows(cleaned, role);
      if (!schema.ok) {
        addSecurityLog("FW-5 Schema & SHA-256", "BLOCK", `${f.name}: ${schema.reason}`);
        continue;
      }
      const hash = await computeSha256Hex(text);
      setDatasetHash(hash);
      addSecurityLog("FW-5 Schema & SHA-256", "ALLOW", `${f.name} verified (${schema.cols} cols, SHA-256 ${hash})`);
      let finalRows = cleaned;
      if (role === "telemetry") {
        const { unique, replayCount } = deduplicateReplayRows(cleaned, seenPacketSigsRef.current);
        if (replayCount > 0) addSecurityLog("FW-4 Rate & Replay", "QUARANTINE", `Dropped ${replayCount} duplicate replay packet(s) in ${f.name}`);
        const { valid, quarantined } = quarantineTelemetryRows(unique);
        finalRows = valid;
        if (quarantined.length) {
          setQuarantinedRows((prev) => [...quarantined, ...prev].slice(0, 50));
          addSecurityLog("FW-3 Telemetry Sanity", "QUARANTINE", `Isolated ${quarantined.length} out-of-range packet(s) from ${f.name}`);
        }
        setTelemetry(valid);
      } else if (role === "nodes") setNodes(cleaned);
      else if (role === "alarms") setAlarms(cleaned);
      else loadedGeneric = true;
      registerDataset(f.name, finalRows);
      lastName = f.name;
    }
    setStatusText(`${files.length} file(s) scanned & analyzed`);
    if (loadedGeneric && lastName) {
      setProjectTitle(lastName);
      setActiveTab("explorer");
    }
    setTimeout(() => setLoading(false), 220);
  };

  const handleFetchApi = async () => {
    const url = apiUrl.trim();
    if (!url) return;
    if (!checkRateLimit("Cloud API")) {
      setStatusText("Firewall Blocked: Rate limit exceeded");
      return;
    }
    const allowlist = trustedHostsText.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    const check = validateCloudApiUrl(url, allowlist);
    if (!check.ok) {
      addSecurityLog("FW-2 Origin Guard", "BLOCK", `${url} — ${check.reason}`);
      setStatusText(`Firewall Blocked: ${check.reason}`);
      return;
    }
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const rawRows = url.toLowerCase().endsWith(".csv") || (!text.trim().startsWith("[") && !text.trim().startsWith("{"))
        ? parseCSV(text)
        : (() => { const d = JSON.parse(text); return Array.isArray(d) ? d : (d.data || d.rows || [d]); })();
      if (!rawRows.length) throw new Error("Empty dataset");
      const { cleaned } = sanitizeInputRows(rawRows);
      const name = url.split("/").pop() || "cloud_api.json";
      const role = detectTableRole(name, cleaned);
      const schema = validateSchemaRows(cleaned, role);
      if (!schema.ok) {
        addSecurityLog("FW-5 Schema & SHA-256", "BLOCK", `${name}: ${schema.reason}`);
        setStatusText(`Schema Blocked: ${schema.reason}`);
        return;
      }
      const hash = await computeSha256Hex(text);
      setDatasetHash(hash);
      let finalRows = cleaned;
      if (role === "telemetry") {
        const { unique, replayCount } = deduplicateReplayRows(cleaned, seenPacketSigsRef.current);
        if (replayCount > 0) addSecurityLog("FW-4 Rate & Replay", "QUARANTINE", `Dropped ${replayCount} duplicate replay API packet(s)`);
        const { valid, quarantined } = quarantineTelemetryRows(unique);
        finalRows = valid;
        if (quarantined.length) {
          setQuarantinedRows((prev) => [...quarantined, ...prev].slice(0, 50));
          addSecurityLog("FW-3 Telemetry Sanity", "QUARANTINE", `Isolated ${quarantined.length} out-of-range API packet(s)`);
        }
        setTelemetry(valid);
      } else if (role === "nodes") setNodes(cleaned);
      else if (role === "alarms") setAlarms(cleaned);
      else setActiveTab("explorer");
      registerDataset(name, finalRows);
      addSecurityLog("FW-2 Origin Guard", "ALLOW", `Fetched ${finalRows.length} rows from ${check.host} (SHA-256 ${hash})`);
      setStatusText(`Cloud API Loaded (${finalRows.length} rows)`);
    } catch (err) {
      addSecurityLog("FW-2 Origin Guard", "ERROR", `${url} — ${err.message}`);
      setStatusText(`API Error: ${err.message}`);
    }
  };

  /* ---------- Filtered Slices ---------- */
  const filteredNodes = useMemo(() => nodes.filter((n) => {
    if (selectedNodeId && n.node_id !== selectedNodeId) return false;
    if (selectedSpan !== null && Number(n.span) !== Number(selectedSpan)) return false;
    if (selectedSensorType !== "all" && n.sensor_type !== selectedSensorType) return false;
    return true;
  }), [nodes, selectedNodeId, selectedSpan, selectedSensorType]);

  const filteredTelemetry = useMemo(() => {
    const ids = new Set(filteredNodes.map((n) => n.node_id));
    let rows = telemetry.filter((t) => !nodes.length || ids.has(t.node_id));
    if (windowHours !== "all" && rows.length) {
      const maxTs = rows.reduce((m, r) => Math.max(m, Date.parse(r.timestamp) || 0), 0);
      const cutoff = maxTs - Number(windowHours) * 3600 * 1000;
      rows = rows.filter((r) => (Date.parse(r.timestamp) || 0) >= cutoff);
    }
    return rows;
  }, [telemetry, filteredNodes, nodes.length, windowHours]);

  const filteredAlarms = useMemo(() => {
    const ids = new Set(filteredNodes.map((n) => n.node_id));
    return alarms.filter((a) => !nodes.length || ids.has(a.node_id));
  }, [alarms, filteredNodes, nodes.length]);

  const lastSeenMap = useMemo(() => {
    const map = new Map();
    telemetry.forEach((r) => {
      const prev = map.get(r.node_id);
      if (!prev || r.timestamp > prev) map.set(r.node_id, r.timestamp);
    });
    return map;
  }, [telemetry]);

  /* ---------- ECharts Options ---------- */
  const trendOption = useMemo(() => {
    const byTs = new Map();
    filteredTelemetry.forEach((r) => {
      const v = r[metric];
      if (typeof v !== "number" || Number.isNaN(v)) return;
      if (metric === "frequency_hz" && v > 100) return;
      if (!byTs.has(r.timestamp)) byTs.set(r.timestamp, []);
      byTs.get(r.timestamp).push(v);
    });
    const pts = [...byTs.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([ts, arr]) => [ts, Number((arr.reduce((x, y) => x + y, 0) / arr.length).toFixed(3))]);
    const ch = CHANNELS.find((c) => c.key === metric) || { label: metric };
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis", backgroundColor: "#120f0e", borderColor: "#f97316", textStyle: { color: "#f3f4f6" } },
      grid: { left: 52, right: 20, top: 24, bottom: 52 },
      xAxis: { type: "category", data: pts.map((p) => p[0]), axisLabel: { color: "#9ca3af", formatter: (v) => v.slice(5, 16) }, axisLine: { lineStyle: { color: "#3d312a" } } },
      yAxis: { type: "value", name: ch.unit || "", nameTextStyle: { color: "#9ca3af" }, splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      dataZoom: [{ type: "inside" }, { type: "slider", height: 18, bottom: 6, borderColor: "#3d312a", fillerColor: "rgba(249,115,22,0.2)" }],
      series: [{
        name: ch.label,
        type: "line",
        smooth: 0.25,
        showSymbol: false,
        lineStyle: { color: "#f97316", width: 2 },
        areaStyle: { color: { type: "linear", x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: "rgba(249,115,22,0.38)" }, { offset: 1, color: "rgba(249,115,22,0.02)" }] } },
        data: pts.map((p) => p[1]),
      }],
    };
  }, [filteredTelemetry, metric]);

  const scatterOption = useMemo(() => {
    const pts = filteredTelemetry.filter((r) => typeof r.temperature_c === "number" && typeof r.frequency_hz === "number" && r.frequency_hz < 100);
    const bySpan = new Map();
    const regPts = [];
    pts.forEach((r, idx) => {
      regPts.push({ x: r.temperature_c, y: r.frequency_hz });
      if (idx % 2 !== 0) return;
      const sp = `Span ${r.span}`;
      if (!bySpan.has(sp)) bySpan.set(sp, []);
      bySpan.get(sp).push([r.temperature_c, r.frequency_hz]);
    });
    const reg = linearRegression(regPts);
    const minT = regPts.length ? Math.min(...regPts.map((p) => p.x)) : 22;
    const maxT = regPts.length ? Math.max(...regPts.map((p) => p.x)) : 37;
    const spanColors = { "Span 1": "#ef4444", "Span 2": "#22c55e", "Span 5": "#38bdf8", "Span 14": "#f59e0b" };
    const series = [...bySpan.entries()].map(([name, data]) => ({
      name,
      type: "scatter",
      symbolSize: 6,
      itemStyle: { color: spanColors[name] || "#f97316", opacity: 0.8 },
      data,
    }));
    if (regPts.length >= 2) {
      series.push({
        name: `Linear Fit (R²=${fmt(reg.r2, 3)})`,
        type: "line",
        showSymbol: false,
        lineStyle: { color: "#f43f5e", width: 2, type: "dashed" },
        data: [[minT, reg.slope * minT + reg.intercept], [maxT, reg.slope * maxT + reg.intercept]],
      });
    }
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", backgroundColor: "#120f0e", borderColor: "#f97316", textStyle: { color: "#f3f4f6" } },
      legend: { top: 0, textStyle: { color: "#cbd5e1", fontSize: 11 } },
      grid: { left: 50, right: 18, top: 36, bottom: 38 },
      xAxis: { type: "value", name: "Temp (°C)", nameLocation: "middle", nameGap: 24, splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      yAxis: { type: "value", name: "Freq (Hz)", scale: true, splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      series,
    };
  }, [filteredTelemetry]);

  const trainOption = useMemo(() => {
    const tel = filteredTelemetry.filter((r) => typeof r.pga_max_axis === "number");
    const spans = [...new Set(tel.map((r) => Number(r.span)))].sort((a, b) => a - b);
    const ambData = spans.map((sp) => Number(fmt(stats(tel.filter((r) => Number(r.span) === sp && Number(r.train_event_flag) === 0).map((r) => r.pga_max_axis)).mean, 1)) || 0);
    const trnData = spans.map((sp) => Number(fmt(stats(tel.filter((r) => Number(r.span) === sp && Number(r.train_event_flag) === 1).map((r) => r.pga_max_axis)).mean, 1)) || 0);
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "axis", backgroundColor: "#120f0e", borderColor: "#f97316", textStyle: { color: "#f3f4f6" } },
      legend: { top: 0, textStyle: { color: "#cbd5e1", fontSize: 11 } },
      grid: { left: 48, right: 18, top: 36, bottom: 32 },
      xAxis: { type: "category", data: spans.map((s) => `Span ${s}`), axisLabel: { color: "#cbd5e1" }, axisLine: { lineStyle: { color: "#3d312a" } } },
      yAxis: { type: "value", name: "Avg PGA (mg)", splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      series: [
        { name: "Ambient", type: "bar", itemStyle: { color: "#64748b", borderRadius: [4, 4, 0, 0] }, data: ambData },
        { name: "Train Event", type: "bar", itemStyle: { color: "#f97316", borderRadius: [4, 4, 0, 0] }, data: trnData },
      ],
    };
  }, [filteredTelemetry]);

  const activeDs = datasets[activeDatasetName];
  const numericCols = useMemo(() => (activeDs ? activeDs.profiles.filter((p) => p.type === "numeric").map((p) => p.col) : []), [activeDs]);
  const xCol = numericCols.includes(customX) ? customX : (numericCols[0] || "");
  const yCol = numericCols.includes(customY) ? customY : (numericCols[1] || numericCols[0] || "");

  const customScatterOption = useMemo(() => {
    if (!activeDs || !xCol || !yCol) return {};
    const pts = activeDs.rows.filter((r) => typeof r[xCol] === "number" && typeof r[yCol] === "number").slice(0, 800).map((r) => [r[xCol], r[yCol]]);
    return {
      backgroundColor: "transparent",
      tooltip: { trigger: "item", backgroundColor: "#120f0e", borderColor: "#f97316", textStyle: { color: "#f3f4f6" } },
      grid: { left: 50, right: 18, top: 20, bottom: 38 },
      xAxis: { type: "value", name: xCol, nameLocation: "middle", nameGap: 24, splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      yAxis: { type: "value", name: yCol, scale: true, splitLine: { lineStyle: { color: "rgba(255,255,255,0.06)" } }, axisLabel: { color: "#9ca3af" } },
      series: [{ type: "scatter", symbolSize: 6, itemStyle: { color: "#f97316", opacity: 0.75 }, data: pts }],
    };
  }, [activeDs, xCol, yCol]);

  /* ---------- KPI Values ---------- */
  const activeCount = filteredNodes.filter((n) => String(n.status).toLowerCase() === "active").length;
  const critCount = filteredNodes.filter((n) => String(n.status).toLowerCase() === "critical").length;
  const openAlarms = filteredAlarms.filter((a) => String(a.status).toLowerCase() === "open").length;
  const pgaSt = stats(filteredTelemetry.map((r) => r.pga_max_axis).filter((v) => typeof v === "number"));
  const freqSt = stats(filteredTelemetry.filter((r) => typeof r.frequency_hz === "number" && r.frequency_hz < 100).map((r) => r.frequency_hz));
  const tempSt = stats(filteredTelemetry.map((r) => r.temperature_c).filter((v) => typeof v === "number"));

  const onSensorTypeChange = (val) => {
    setSelectedSensorType(val);
    if (val === "Displacement") setMetric("displacement_mm");
    else if (val === "Tilt") setMetric("tilt_deg");
    else if (val === "Load Cell") setMetric("load_kn");
    else if (val === "Weather") setMetric("wind_speed_ms");
    else if (val === "Vibration") setMetric("pga_max_axis");
  };

  const clearFilters = () => {
    setSelectedNodeId(null);
    setSelectedSpan(null);
    setSelectedSensorType("all");
  };

  const downloadBlob = (filename, content, mime) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  };



  const handleSignOut = () => {
    sessionStorage.removeItem("cm_auth_user");
    addSecurityLog("FW-3 Access Gate", "ALLOW", `Signed out user ${authUser?.id || ""}`);
    setAuthUser(null);
  };

  if (!authUser) {
    return (
      <MotionConfig reducedMotion="user">
        <LoginGate
          onLogin={(user, failDetail) => {
            if (user) {
              setAuthUser(user);
              addSecurityLog("FW-3 Access Gate", "ALLOW", `Authenticated ${user.id} (${user.role})`);
            } else if (failDetail) {
              addSecurityLog("FW-3 Access Gate", "BLOCK", failDetail);
            }
          }}
        />
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-[#120f0e] text-gray-100">
        {/* Topbar */}
        <header className="no-print sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-[#3d312a] bg-[#171311]/95 px-6 py-3.5 backdrop-blur">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 font-bold tracking-wide text-white shadow-lg shadow-orange-900/30">
              CM
            </div>
            <div>
              <h1 className="text-lg font-semibold leading-tight">
                Clove Mercuro <span className="text-sm font-normal text-orange-300">BHMS &amp; Analytics</span>
              </h1>
              <p className="text-xs text-gray-400">{projectTitle} • React + ECharts Cross-Platform Dashboard</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#3d312a] bg-[#1c1715] px-3 py-1.5 text-xs text-gray-200">
              <span className={`h-2.5 w-2.5 rounded-full bg-emerald-400 ${liveStreaming ? "animate-pulse" : ""}`} />
              <span>{statusText}</span>
            </div>
            <button
              type="button"
              onClick={() => setLiveStreaming((v) => !v)}
              className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition-colors duration-200 ${liveStreaming ? "border-orange-500 bg-orange-600 text-white" : "border-[#3d312a] bg-[#1c1715] text-gray-200 hover:border-orange-500"}`}
            >
              {liveStreaming ? "Live Monitor: ON" : "Live Monitor: OFF"}
            </button>
            <label className="cursor-pointer rounded-lg border border-[#3d312a] bg-[#28211d] px-3.5 py-2 text-xs font-semibold text-gray-100 transition-colors duration-200 hover:border-orange-500">
              <span>+ Upload CSV / JSON</span>
              <input type="file" accept=".csv,.json" multiple hidden onChange={(e) => handleUploadedFiles(e.target.files)} />
            </label>
            <button type="button" onClick={loadDefaultDemo} className="rounded-lg border border-[#3d312a] px-3.5 py-2 text-xs font-semibold text-gray-300 transition-colors duration-200 hover:bg-[#28211d]">
              Reset Demo
            </button>
            <button
              type="button"
              onClick={() => { setActiveTab("report"); setTimeout(() => window.print(), 120); }}
              className="rounded-lg bg-orange-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors duration-200 hover:bg-orange-500"
            >
              Export PDF Report
            </button>
            <div className="inline-flex items-center gap-2 rounded-lg border border-[#3d312a] bg-[#1c1715] px-2.5 py-1.5 text-xs">
              <span className="font-semibold text-orange-300">{authUser.id}</span>
              <button type="button" onClick={handleSignOut} className="rounded border border-[#3d312a] px-2 py-0.5 text-[11px] text-gray-300 hover:border-orange-500 hover:text-white">
                Sign Out
              </button>
            </div>
          </div>
        </header>

        {/* Dropzone & Cloud API Bar */}
        <section
          onDragEnter={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={(e) => { e.preventDefault(); setDragOver(false); }}
          onDrop={(e) => { e.preventDefault(); setDragOver(false); handleUploadedFiles(e.dataTransfer.files); }}
          className={`no-print border-b border-dashed px-6 py-2.5 text-xs transition-colors duration-200 ${dragOver ? "border-orange-400 bg-orange-600/20" : "border-[#3d312a] bg-orange-950/15"}`}
        >
          <div className="mx-auto flex max-w-[1520px] flex-wrap items-center justify-between gap-2">
            <div className="text-gray-300">
              <strong className="text-orange-300">Sensors → Gateways → AWS → Mercuro:</strong> Drop any <code>.csv</code> / <code>.json</code> dataset here or fetch an AWS/Mercuro JSON endpoint:
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="url"
                value={apiUrl}
                onChange={(e) => setApiUrl(e.target.value)}
                placeholder="https://api.example.com/mercuro/telemetry.json"
                className="w-64 rounded-lg border border-[#3d312a] bg-[#28211d] px-2.5 py-1.5 text-xs text-gray-100 placeholder-gray-500 focus:border-orange-500 focus:outline-none"
              />
              <button type="button" onClick={handleFetchApi} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500">
                Fetch Cloud API
              </button>
              <button
                type="button"
                onClick={() => setCloudAutoSync((v) => !v)}
                className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors duration-200 ${cloudAutoSync ? "border-emerald-500 bg-emerald-600 text-white" : "border-[#3d312a] bg-[#28211d] text-gray-200 hover:border-orange-500"}`}
              >
                {cloudAutoSync ? "AWS Auto-Sync: ON (5s)" : "AWS Auto-Sync: OFF"}
              </button>
              {(selectedNodeId || selectedSpan !== null || selectedSensorType !== "all") && (
                <span className="rounded-full border border-orange-500 bg-orange-500/20 px-2.5 py-0.5 text-[11px] text-orange-200">
                  Filtered: {[selectedNodeId, selectedSpan !== null ? `Span ${selectedSpan}` : null, selectedSensorType !== "all" ? selectedSensorType : null].filter(Boolean).join(" • ")}
                </span>
              )}
            </div>
          </div>
        </section>

        {/* Framer Motion Shared layoutId Tab Bar */}
        <nav className="no-print border-b border-[#3d312a] bg-[#161210] px-6 pt-2">
          <div className="mx-auto flex max-w-[1520px] flex-wrap gap-1">
            {TABS.map((t) => {
              const isActive = activeTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTab(t.id)}
                  className={`relative px-4 py-2.5 text-sm font-semibold transition-colors duration-200 ${isActive ? "text-orange-200" : "text-gray-400 hover:text-gray-200"}`}
                >
                  {t.label}
                  {isActive && (
                    <motion.div
                      layoutId="activeTabPill"
                      transition={{ duration: 0.22, ease: EASE_OUT }}
                      className="absolute bottom-0 left-0 right-0 h-0.5 bg-orange-500"
                    />
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {/* Main Content */}
        <main className="mx-auto max-w-[1520px] px-6 py-5">
          {loading ? (
            <div className="grid gap-4 md:grid-cols-4">
              {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton-shimmer h-28 rounded-xl border border-[#3d312a]" />)}
              <div className="skeleton-shimmer col-span-full h-72 rounded-xl border border-[#3d312a]" />
            </div>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                className="space-y-5"
              >
                {/* TAB 1: OVERVIEW & DIGITAL TWIN */}
                {activeTab === "overview" && (
                  <>
                    {/* 4-Stage Pipeline Strip */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        { stage: "1. Field Sensors (LoRa)", title: `${nodes.length} Multi-Type Nodes`, sub: "Vibration • Displacement • Tilt • Load Cell • Weather" },
                        { stage: "2. Edge Gateways (4G/MQTT)", title: `${new Set(nodes.map((n) => n.gateway).filter(Boolean)).size} Gateways + Repeater`, sub: "LoRa collection & local packet buffer" },
                        { stage: "3. AWS Cloud Platform", title: `${telemetry.length.toLocaleString()} Time-Series Rows`, sub: "Encrypted MQTT → AWS time-series DB" },
                        { stage: "4. Mercuro 24/7 Monitor", title: `${openAlarms} Open Alerts • ${liveStreaming ? "Streaming (3s)" : "Standby"}`, sub: "Continuous 5-level alerting & reporting" },
                      ].map((p) => (
                        <div key={p.stage} className={`rounded-xl border bg-[#1c1715] p-3.5 transition-colors duration-200 ${liveStreaming ? "border-orange-500/60" : "border-[#3d312a]"}`}>
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-orange-300">{p.stage}</div>
                          <div className="mt-1 text-sm font-bold text-white">{p.title}</div>
                          <div className="mt-0.5 text-xs text-gray-400">{p.sub}</div>
                        </div>
                      ))}
                    </div>

                    {/* KPI Cards with smooth count-up */}
                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="text-xs uppercase tracking-wider text-gray-400">Active / Total Nodes</div>
                        <div className="mt-1.5 text-2xl font-bold text-white"><AnimatedNumber value={activeCount} decimals={0} /> <span className="text-base font-normal text-gray-400">/ {filteredNodes.length}</span></div>
                        <div className="mt-1 text-xs text-gray-300">{critCount} critical • {openAlarms} open alarms</div>
                      </div>
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="text-xs uppercase tracking-wider text-gray-400">Mean Dynamic PGA</div>
                        <div className="mt-1.5 text-2xl font-bold text-white"><AnimatedNumber value={pgaSt.mean} decimals={1} /> <span className="text-sm font-normal text-gray-400">mg</span></div>
                        <div className="mt-1 text-xs text-gray-300">Range: {fmt(pgaSt.min, 1)} – {fmt(pgaSt.max, 1)} mg</div>
                      </div>
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="text-xs uppercase tracking-wider text-gray-400">Modal Frequency (1st Mode)</div>
                        <div className="mt-1.5 text-2xl font-bold text-white"><AnimatedNumber value={freqSt.mean} decimals={2} /> <span className="text-sm font-normal text-gray-400">Hz</span></div>
                        <div className="mt-1 text-xs text-gray-300">Range: {fmt(freqSt.min, 2)} – {fmt(freqSt.max, 2)} Hz</div>
                      </div>
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="text-xs uppercase tracking-wider text-gray-400">Ambient Temperature</div>
                        <div className="mt-1.5 text-2xl font-bold text-white"><AnimatedNumber value={tempSt.mean} decimals={1} /> <span className="text-sm font-normal text-gray-400">°C</span></div>
                        <div className="mt-1 text-xs text-gray-300">{filteredTelemetry.length.toLocaleString()} telemetry samples</div>
                      </div>
                    </div>

                    {/* Bridge Digital Twin (Option 2: Full 28-Span | Span Zoom | Simulate Train) */}
                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold">Bridge Digital Twin — Interactive Span Zoom &amp; Train Simulation</h2>
                          <p className="text-xs text-gray-400">Switch between Full 28-Span Elevation and Single-Span Zoom, or animate a passing train</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <div className="inline-flex rounded-lg border border-[#3d312a] bg-[#120f0e] p-0.5">
                            <button
                              type="button"
                              onClick={() => setTwinMode("3d")}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${twinMode === "3d" ? "bg-orange-500 text-white" : "text-gray-300 hover:text-white"}`}
                            >
                              3D Bridge Twin
                            </button>
                            <button
                              type="button"
                              onClick={() => setTwinMode("full")}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${twinMode === "full" ? "bg-orange-500 text-white" : "text-gray-300 hover:text-white"}`}
                            >
                              Full 28-Span
                            </button>
                            <button
                              type="button"
                              onClick={() => setTwinMode("zoom")}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${twinMode === "zoom" ? "bg-orange-500 text-white" : "text-gray-300 hover:text-white"}`}
                            >
                              Span {zoomSpan} Zoom
                            </button>
                            <button
                              type="button"
                              onClick={() => setTwinMode("plan")}
                              className={`rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${twinMode === "plan" ? "bg-orange-500 text-white" : "text-gray-300 hover:text-white"}`}
                            >
                              2D River Plan
                            </button>
                          </div>
                          {twinMode === "zoom" && (
                            <select value={zoomSpan} onChange={(e) => setZoomSpan(Number(e.target.value))} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2 py-1 text-xs text-gray-100">
                              {Array.from({ length: 28 }, (_, i) => i + 1).map((sp) => <option key={sp} value={sp}>Span {sp}</option>)}
                            </select>
                          )}
                          <button
                            type="button"
                            onClick={() => setTrainActive((v) => !v)}
                            className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${trainActive ? "border-orange-400 bg-orange-500 text-white" : "border-[#3d312a] bg-[#28211d] text-gray-200 hover:border-orange-500"}`}
                          >
                            {trainActive ? "Stop Train" : "Simulate Train"}
                          </button>
                          <select value={selectedSensorType} onChange={(e) => onSensorTypeChange(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2.5 py-1 text-xs text-gray-100">
                            <option value="all">All 5 Sensor Types</option>
                            <option value="Vibration">Vibration (MEMS Accelerometer)</option>
                            <option value="Displacement">Displacement (VW Crackmeter)</option>
                            <option value="Tilt">Tiltmeter (Pier Cap)</option>
                            <option value="Load Cell">Load Cell (150 kN Cable)</option>
                            <option value="Weather">Weather Station (MaxiMet 500)</option>
                          </select>
                          {(selectedNodeId || selectedSpan !== null || selectedSensorType !== "all") && (
                            <button type="button" onClick={clearFilters} className="rounded-md border border-[#3d312a] px-2.5 py-1 text-xs hover:bg-[#28211d]">
                              Clear Filter
                            </button>
                          )}
                        </div>
                      </div>

                      {twinMode === "3d" ? (
                        <Bridge3DView
                          nodes={filteredNodes}
                          trainActive={trainActive}
                          onSelectNode={(n) => { setSelectedSpan(null); setSelectedNodeId(n.node_id); setDrawerNode(n); }}
                        />
                      ) : twinMode === "full" ? (
                        <div className="relative aspect-[1920/600] w-full overflow-hidden rounded-lg border border-[#3d312a] bg-[#0e0c14]">
                          <img src="godavari_bridge_bg.png?v=3" alt="Godavari Arch Bridge Elevation" className="h-full w-full object-fill" />
                          <svg viewBox="0 0 1920 600" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                            <defs>
                              <radialGradient id="trainLoadGlow" cx="50%" cy="50%" r="50%">
                                <stop offset="0%" stopColor="rgba(249,115,22,0.55)" />
                                <stop offset="100%" stopColor="rgba(249,115,22,0)" />
                              </radialGradient>
                            </defs>
                            {trainActive && (
                              <g transform={`translate(${trainX}, 314)`}>
                                <ellipse cx="110" cy="26" rx="180" ry="38" fill="url(#trainLoadGlow)" />
                                <rect x="0" y="6" width="52" height="16" rx="3" fill="#ea580c" stroke="#fed7aa" strokeWidth="1.5" />
                                <rect x="56" y="6" width="52" height="16" rx="3" fill="#f97316" stroke="#fed7aa" strokeWidth="1.5" />
                                <rect x="112" y="6" width="52" height="16" rx="3" fill="#f97316" stroke="#fed7aa" strokeWidth="1.5" />
                                <rect x="168" y="4" width="58" height="18" rx="4" fill="#fb923c" stroke="#fff7ed" strokeWidth="1.8" />
                                <polygon points="226,8 278,0 278,24 226,18" fill="rgba(253,186,116,0.35)" />
                              </g>
                            )}
                            {nodes.map((n) => {
                              const x = Number(n.x_coord), y = Number(n.y_coord);
                              if (Number.isNaN(x) || Number.isNaN(y)) return null;
                              const st = String(n.status || "").toLowerCase();
                              const nearTrain = trainActive && Math.abs(x - trainX - 110) < 160;
                              const color = nearTrain ? "#fb923c" : st === "active" ? "#22c55e" : st === "inactive" ? "#f59e0b" : "#ef4444";
                              const isSelected = selectedNodeId === n.node_id || (selectedSpan !== null && Number(n.span) === Number(selectedSpan)) || (selectedSensorType !== "all" && n.sensor_type === selectedSensorType);
                              const dimmed = (selectedNodeId || selectedSpan !== null || selectedSensorType !== "all") && !isSelected;
                              const below = ["VM-177765", "DS-199115", "LC-204101", "LC-204108"].includes(n.node_id);
                              return (
                                <g
                                  key={n.node_id}
                                  className="sensor-pin"
                                  style={{ opacity: dimmed ? 0.28 : 1 }}
                                  onMouseEnter={() => setHoveredPin(n)}
                                  onMouseLeave={() => setHoveredPin(null)}
                                  onClick={() => { setSelectedSpan(null); setSelectedNodeId(n.node_id); setDrawerNode(n); }}
                                >
                                  {(st !== "inactive" || nearTrain) && (
                                    <circle cx={x} cy={y} r={nearTrain ? 16 : isSelected ? 13 : 9} className="pulse-ring" fill={nearTrain ? "rgba(249,115,22,0.55)" : st === "critical" ? "rgba(239,68,68,0.45)" : "rgba(34,197,94,0.28)"} />
                                  )}
                                  <circle cx={x} cy={y} r={nearTrain ? 8 : 5.5} fill={color} stroke="#120f0e" strokeWidth="1.5" />
                                  {(st !== "active" || selectedNodeId === n.node_id || hoveredPin?.node_id === n.node_id) && (
                                    <text x={x} y={below ? y + 18 : y - 12} textAnchor="middle" fill="#e5e7eb" fontSize="12" fontWeight="600">{n.node_id}</text>
                                  )}
                                </g>
                              );
                            })}
                          </svg>
                          {hoveredPin && (
                            <div className="pointer-events-none absolute left-3 top-3 rounded-lg border border-orange-500 bg-[#120f0e]/95 px-3 py-2 text-xs shadow-xl">
                              <strong>{hoveredPin.node_id}</strong> ({hoveredPin.status})<br />
                              {hoveredPin.sensor_type} • Span {hoveredPin.span} • {hoveredPin.level}
                            </div>
                          )}
                        </div>
                      ) : twinMode === "zoom" ? (
                        <div className="relative aspect-[1920/600] w-full overflow-hidden rounded-lg border border-[#3d312a] bg-[#0e0c14]">
                          <svg viewBox="0 0 1200 380" className="h-full w-full">
                            <defs>
                              <linearGradient id="zoomArchGrad" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor="#ea580c" />
                                <stop offset="50%" stopColor="#fb923c" />
                                <stop offset="100%" stopColor="#ea580c" />
                              </linearGradient>
                            </defs>
                            <rect width="1200" height="380" fill="#120f0e" />
                            <text x="28" y="34" fill="#fdba74" fontSize="15" fontWeight="700">SPAN {zoomSpan} — BR. NO. 248 CLEAR SPAN 91.75 m ({[2, 14, 20].includes(zoomSpan) ? "TIER 2 ENHANCED" : "TIER 1 BASELINE"})</text>
                            <rect x="110" y="255" width="44" height="110" rx="4" fill="#29221e" stroke="#57473e" />
                            <rect x="1046" y="255" width="44" height="110" rx="4" fill="#29221e" stroke="#57473e" />
                            <text x="132" y="325" textAnchor="middle" fill="#9ca3af" fontSize="10">Tiltmeter</text>
                            <text x="1068" y="325" textAnchor="middle" fill="#9ca3af" fontSize="10">Joint / Disp</text>
                            {Array.from({ length: 12 }, (_, i) => {
                              const hx = 195 + i * 74;
                              const t = (hx - 600) / 470;
                              const hy = 72 + 178 * t * t;
                              const hLabel = i < 6 ? `${i + 1}A` : `${12 - i}B`;
                              return (
                                <g key={hx}>
                                  <line x1={hx} y1={hy} x2={hx} y2="250" stroke="rgba(249,115,22,0.45)" strokeWidth="2.5" />
                                  <text x={hx} y={hy - 12} textAnchor="middle" fill="#9ca3af" fontSize="9">{hLabel}</text>
                                </g>
                              );
                            })}
                            <path d="M 130 250 Q 600 -105 1070 250" fill="none" stroke="url(#zoomArchGrad)" strokeWidth="7" />
                            <rect x="90" y="246" width="1020" height="14" rx="3" fill="#3b302a" stroke="#fb923c" strokeWidth="1.5" />
                            <text x="345" y="278" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="600">Deck Acc @ 0.25L</text>
                            <text x="855" y="278" textAnchor="middle" fill="#fdba74" fontSize="10" fontWeight="600">Deck Acc @ 0.75L</text>
                            <text x="600" y="355" textAnchor="middle" fill="#9ca3af" fontSize="11">Hanger Acc (5A/5C) • Load Cells (3A/4B/3C/4D) • Arch-Rib Acc (2A/2B)</text>
                            {trainActive && (
                              <g transform={`translate(${(trainX / 1920) * 1050}, 228)`}>
                                <rect x="0" y="0" width="60" height="17" rx="3" fill="#ea580c" stroke="#fed7aa" />
                                <rect x="65" y="0" width="60" height="17" rx="3" fill="#f97316" stroke="#fed7aa" />
                                <rect x="130" y="0" width="65" height="17" rx="4" fill="#fb923c" stroke="#fff7ed" />
                              </g>
                            )}
                            {nodes.filter((n) => Number(n.span) === zoomSpan).map((n, idx, arr) => {
                              const px = 220 + ((idx + 0.5) / Math.max(1, arr.length)) * 760;
                              const py = n.level.includes("Crown") ? 76 : n.level.includes("Hanger") ? 165 : n.level.includes("Pier") ? 292 : 246;
                              const st = String(n.status).toLowerCase();
                              const col = st === "active" ? "#22c55e" : st === "inactive" ? "#f59e0b" : "#ef4444";
                              return (
                                <g key={n.node_id} className="sensor-pin" onClick={() => { setSelectedNodeId(n.node_id); setDrawerNode(n); }}>
                                  <circle cx={px} cy={py} r="18" className="pulse-ring" fill="rgba(249,115,22,0.4)" />
                                  <circle cx={px} cy={py} r="10" fill={col} stroke="#120f0e" strokeWidth="2.5" />
                                  <rect x={px - 58} y={py - 40} width="116" height="22" rx="5" fill="#1c1715" stroke="#f97316" />
                                  <text x={px} y={py - 25} textAnchor="middle" fill="#f3f4f6" fontSize="11" fontWeight="600">{n.node_id} • {n.sensor_type}</text>
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                      ) : (
                        <div className="relative aspect-[1920/600] w-full overflow-hidden rounded-lg border border-[#3d312a] bg-[#0b1924]">
                          <svg viewBox="0 0 1920 600" preserveAspectRatio="none" className="h-full w-full">
                            <rect width="1920" height="600" fill="#0d2b36" />
                            {/* Kovvur West Bank & Rajahmundry East Bank */}
                            <path d="M 0 0 L 140 0 Q 175 300 130 600 L 0 600 Z" fill="#2c241b" />
                            <path d="M 1920 0 L 1790 0 Q 1745 300 1805 600 L 1920 600 Z" fill="#2c241b" />
                            {/* Mid-Channel River Godavari Island (Lanka) */}
                            <ellipse cx="1095" cy="300" rx="185" ry="235" fill="#52432f" stroke="#a1825a" strokeWidth="3" />
                            <ellipse cx="1095" cy="295" rx="135" ry="175" fill="#224a32" opacity="0.85" />
                            <text x="72" y="42" fill="#d6d3d1" fontSize="16" fontWeight="700">KOVVUR BANK</text>
                            <text x="1095" y="102" textAnchor="middle" fill="#fde68a" fontSize="16" fontWeight="700">GODAVARI MID-RIVER ISLAND</text>
                            <text x="1720" y="42" fill="#d6d3d1" fontSize="16" fontWeight="700">RAJAHMUNDRY BANK</text>
                            {/* Parallel Rail-cum-Road Bridge (Br. 248/A) */}
                            <rect x="0" y="435" width="1920" height="16" fill="#374151" opacity="0.65" />
                            <text x="960" y="472" textAnchor="middle" fill="#9ca3af" fontSize="13">Br. 248/A Rail-cum-Road Bridge</text>
                            {/* Br. No. 248 3rd Godavari Arch Bridge Alignment */}
                            <rect x="0" y="284" width="1920" height="32" fill="#29221e" stroke="#f97316" strokeWidth="2.5" />
                            <line x1="0" y1="300" x2="1920" y2="300" stroke="#fdba74" strokeWidth="1.5" strokeDasharray="10 8" />
                            <text x="420" y="268" fill="#fdba74" fontSize="15" fontWeight="700">BR. NO. 248 — 3RD GODAVARI ARCH BRIDGE (28 SPANS)</text>
                            {trainActive && (
                              <g transform={`translate(${trainX}, 288)`}>
                                <ellipse cx="110" cy="12" rx="165" ry="30" fill="rgba(249,115,22,0.45)" />
                                <rect x="0" y="2" width="220" height="20" rx="4" fill="#f97316" stroke="#fff7ed" strokeWidth="2" />
                              </g>
                            )}
                            {nodes.map((n) => {
                              const x = Number(n.x_coord);
                              if (Number.isNaN(x)) return null;
                              const st = String(n.status || "").toLowerCase();
                              const col = st === "active" ? "#22c55e" : st === "inactive" ? "#f59e0b" : "#ef4444";
                              const yOffset = n.level.includes("Arch") ? 286 : n.level.includes("Pier") ? 320 : 300;
                              return (
                                <g key={n.node_id} className="sensor-pin" onClick={() => { setSelectedNodeId(n.node_id); setDrawerNode(n); }}>
                                  <circle cx={x} cy={yOffset} r="5.5" fill={col} stroke="#120f0e" strokeWidth="1.5" />
                                  {(st !== "active" || selectedNodeId === n.node_id) && (
                                    <text x={x} y={yOffset + 18} textAnchor="middle" fill="#f3f4f6" fontSize="11" fontWeight="600">{n.node_id}</text>
                                  )}
                                </g>
                              );
                            })}
                          </svg>
                        </div>
                      )}

                      {/* 28-Span Strip */}
                      <div className="mt-3">
                        <div className="mb-1.5 text-xs text-gray-400">28-Span Elevation Strip (Click span to filter):</div>
                        <div className="grid grid-cols-14 gap-1 sm:grid-cols-28" style={{ gridTemplateColumns: "repeat(28, minmax(22px, 1fr))" }}>
                          {Array.from({ length: 28 }, (_, i) => i + 1).map((sp) => {
                            const spNodes = nodes.filter((n) => Number(n.span) === sp);
                            const hasCrit = spNodes.some((n) => String(n.status).toLowerCase() === "critical");
                            const hasInact = spNodes.some((n) => String(n.status).toLowerCase() === "inactive");
                            const cls = hasCrit ? "border-rose-500/70 bg-rose-500/20 text-rose-200" : hasInact ? "border-amber-500/60 bg-amber-500/15 text-amber-200" : spNodes.length ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200" : "border-[#3d312a] bg-[#171311] text-gray-500";
                            return (
                              <button
                                key={sp}
                                type="button"
                                onClick={() => { setSelectedNodeId(null); setSelectedSpan((prev) => (prev === sp ? null : sp)); }}
                                className={`rounded border py-1 text-[11px] font-semibold transition-colors duration-150 ${cls} ${selectedSpan === sp ? "ring-2 ring-orange-500" : ""}`}
                              >
                                S{sp}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Recent Channel Behavior & Alarms */}
                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h3 className="mb-3 text-sm font-semibold">Multi-Sensor Channel Summary</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                              <tr><th className="py-2 pr-3">Channel</th><th className="py-2 pr-3">Min</th><th className="py-2 pr-3">Mean</th><th className="py-2 pr-3">Max</th><th className="py-2">Samples</th></tr>
                            </thead>
                            <tbody className="divide-y divide-[#3d312a]/70">
                              {CHANNELS.map((c) => {
                                const vals = filteredTelemetry.filter((r) => typeof r[c.key] === "number" && !(c.key === "frequency_hz" && r[c.key] > 100)).map((r) => r[c.key]);
                                if (!vals.length) return null;
                                const st = stats(vals);
                                return (
                                  <tr key={c.key} className="hover:bg-orange-500/5">
                                    <td className="py-2 pr-3 font-medium">{c.label}</td>
                                    <td className="py-2 pr-3">{fmt(st.min, 2)}</td>
                                    <td className="py-2 pr-3">{fmt(st.mean, 2)}</td>
                                    <td className="py-2 pr-3">{fmt(st.max, 2)}</td>
                                    <td className="py-2">{st.count.toLocaleString()}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h3 className="mb-3 text-sm font-semibold">5-Level Cloud Threshold Alarms</h3>
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                              <tr><th className="py-2 pr-3">ID</th><th className="py-2 pr-3">Severity</th><th className="py-2 pr-3">Node</th><th className="py-2 pr-3">Rule</th><th className="py-2">Status</th></tr>
                            </thead>
                            <tbody className="divide-y divide-[#3d312a]/70">
                              {filteredAlarms.map((a) => (
                                <tr key={a.alarm_id} className="hover:bg-orange-500/5">
                                  <td className="py-2 pr-3 font-semibold">{a.alarm_id}</td>
                                  <td className="py-2 pr-3"><Badge label={a.severity} /></td>
                                  <td className="py-2 pr-3">{a.node_id}</td>
                                  <td className="py-2 pr-3">{a.rule_triggered}</td>
                                  <td className="py-2"><Badge label={a.status} /></td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>
                  </>
                )}

                {/* TAB 2: NODES & ALARMS */}
                {activeTab === "nodes" && (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold">Node Hardware &amp; Gateway Diagnostics</h2>
                          <p className="text-xs text-gray-400">Click any row to inspect node details in the slide-over drawer</p>
                        </div>
                        <input
                          type="search"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Filter by Node ID, Type, Gateway…"
                          className="w-64 rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs text-gray-100 focus:border-orange-500 focus:outline-none"
                        />
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                            <tr><th className="py-2 pr-3">Node ID</th><th className="py-2 pr-3">Sensor Type</th><th className="py-2 pr-3">Span</th><th className="py-2 pr-3">Location</th><th className="py-2 pr-3">Gateway</th><th className="py-2 pr-3">FW</th><th className="py-2 pr-3">Status</th><th className="py-2">Last Seen</th></tr>
                          </thead>
                          <tbody className="divide-y divide-[#3d312a]/70">
                            {filteredNodes
                              .filter((n) => !searchQuery || [n.node_id, n.sensor_type, n.gateway, n.level, n.status].some((v) => String(v).toLowerCase().includes(searchQuery.toLowerCase())))
                              .map((n) => (
                                <tr key={n.node_id} onClick={() => setDrawerNode(n)} className="cursor-pointer hover:bg-orange-500/10">
                                  <td className="py-2.5 pr-3 font-semibold text-orange-300">{n.node_id}</td>
                                  <td className="py-2.5 pr-3">{n.sensor_type}</td>
                                  <td className="py-2.5 pr-3">Span {n.span}</td>
                                  <td className="py-2.5 pr-3">{n.level}</td>
                                  <td className="py-2.5 pr-3">{n.gateway}</td>
                                  <td className="py-2.5 pr-3">{n.firmware}</td>
                                  <td className="py-2.5 pr-3"><Badge label={n.status} /></td>
                                  <td className="py-2.5">{lastSeenMap.get(n.node_id) || "—"}</td>
                                </tr>
                              ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <h2 className="mb-3 text-base font-semibold">Cloud Alarms &amp; Diagnostics Log</h2>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                            <tr><th className="py-2 pr-3">Alarm ID</th><th className="py-2 pr-3">Timestamp</th><th className="py-2 pr-3">Node</th><th className="py-2 pr-3">Span</th><th className="py-2 pr-3">Severity</th><th className="py-2 pr-3">Rule</th><th className="py-2 pr-3">Metric / Limit</th><th className="py-2">Status</th></tr>
                          </thead>
                          <tbody className="divide-y divide-[#3d312a]/70">
                            {filteredAlarms.map((a) => (
                              <tr key={a.alarm_id} className="hover:bg-orange-500/5">
                                <td className="py-2.5 pr-3 font-semibold">{a.alarm_id}</td>
                                <td className="py-2.5 pr-3">{a.timestamp}</td>
                                <td className="py-2.5 pr-3">{a.node_id}</td>
                                <td className="py-2.5 pr-3">Span {a.span}</td>
                                <td className="py-2.5 pr-3"><Badge label={a.severity} /></td>
                                <td className="py-2.5 pr-3">{a.rule_triggered}</td>
                                <td className="py-2.5 pr-3">{a.metric_value} / {a.threshold}</td>
                                <td className="py-2.5"><Badge label={a.status} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 3: DATA & DEEP-DIVE (Apache ECharts) */}
                {activeTab === "analytics" && (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold">Interactive Telemetry Time-Series (Apache ECharts)</h2>
                          <p className="text-xs text-gray-400">Scroll/drag zoom enabled across all 5 BHMS sensor channels</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <select value={metric} onChange={(e) => setMetric(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2.5 py-1.5 text-xs text-gray-100">
                            {CHANNELS.map((c) => <option key={c.key} value={c.key}>{c.label}</option>)}
                          </select>
                          <select value={windowHours} onChange={(e) => setWindowHours(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2.5 py-1.5 text-xs text-gray-100">
                            <option value="all">Full History</option>
                            <option value="168">Last 7 Days</option>
                            <option value="24">Last 24 Hours</option>
                          </select>
                        </div>
                      </div>
                      <EChartBox option={trendOption} height={310} />
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h2 className="mb-1 text-base font-semibold">Thermal vs. Structural Stiffness Regression</h2>
                        <p className="mb-2 text-xs text-gray-400">Span 14 (VM-177607) drops ~2.1 Hz below the thermal regression line</p>
                        <EChartBox option={scatterOption} height={290} />
                      </div>
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h2 className="mb-1 text-base font-semibold">Train Axle-Load Event Impact</h2>
                        <p className="mb-2 text-xs text-gray-400">Ambient baseline vs. train-passage dynamic PGA (mg)</p>
                        <EChartBox option={trainOption} height={290} />
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 4: ANY-CSV ANALYZER */}
                {activeTab === "explorer" && activeDs && (
                  <div className="space-y-5">
                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold">Universal Project Dataset Profiler</h2>
                          <p className="text-xs text-gray-400">Automatic schema inference, summary stats, IQR outliers, and correlations</p>
                        </div>
                        <select value={activeDatasetName} onChange={(e) => setActiveDatasetName(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs text-gray-100">
                          {Object.keys(datasets).map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                            <tr><th className="py-2 pr-3">Column</th><th className="py-2 pr-3">Type</th><th className="py-2 pr-3">Non-Null</th><th className="py-2 pr-3">Missing %</th><th className="py-2 pr-3">Unique</th><th className="py-2 pr-3">Min</th><th className="py-2 pr-3">Mean / Top</th><th className="py-2 pr-3">Max</th><th className="py-2">Outliers</th></tr>
                          </thead>
                          <tbody className="divide-y divide-[#3d312a]/70">
                            {activeDs.profiles.map((p) => (
                              <tr key={p.col} className="hover:bg-orange-500/5">
                                <td className="py-2 pr-3 font-semibold">{p.col}</td>
                                <td className="py-2 pr-3"><Badge label={p.type} /></td>
                                <td className="py-2 pr-3">{p.nonNull.toLocaleString()}</td>
                                <td className="py-2 pr-3">{fmt(p.missingPct, 1)}%</td>
                                <td className="py-2 pr-3">{p.unique.toLocaleString()}</td>
                                <td className="py-2 pr-3">{p.type === "numeric" ? fmt(p.min, 2) : "—"}</td>
                                <td className="py-2 pr-3">{p.type === "numeric" ? fmt(p.mean, 2) : p.topVal}</td>
                                <td className="py-2 pr-3">{p.type === "numeric" ? fmt(p.max, 2) : "—"}</td>
                                <td className="py-2">{p.outliers || 0}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold">Custom Column Scatter (ECharts)</h3>
                          <div className="flex gap-2">
                            <select value={xCol} onChange={(e) => setCustomX(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2 py-1 text-xs">
                              {numericCols.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <select value={yCol} onChange={(e) => setCustomY(e.target.value)} className="rounded-lg border border-[#3d312a] bg-[#28211d] px-2 py-1 text-xs">
                              {numericCols.map((c) => <option key={c} value={c}>{c}</option>)}
                            </select>
                          </div>
                        </div>
                        <EChartBox option={customScatterOption} height={270} />
                      </div>
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h3 className="mb-3 text-sm font-semibold">Top Numeric Correlations</h3>
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                            <tr><th className="py-2 pr-3">Column A</th><th className="py-2 pr-3">Column B</th><th className="py-2 pr-3">Pearson r</th><th className="py-2">Strength</th></tr>
                          </thead>
                          <tbody className="divide-y divide-[#3d312a]/70">
                            {activeDs.correlations.slice(0, 8).map((c) => (
                              <tr key={`${c.a}-${c.b}`}>
                                <td className="py-2 pr-3">{c.a}</td>
                                <td className="py-2 pr-3">{c.b}</td>
                                <td className="py-2 pr-3">{fmt(c.r, 3)}</td>
                                <td className="py-2"><Badge label={c.absR > 0.7 ? "Strong" : c.absR > 0.4 ? "Moderate" : "Weak"} /></td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB 5: AUTOMATED REPORT */}
                {activeTab === "report" && (
                  <div className="space-y-4">
                    <div className="no-print flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold">Automated Project Analysis Report</h2>
                        <p className="text-xs text-gray-400">Generated dynamically from all connected sensors &amp; uploaded datasets</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => downloadBlob("clove_mercuro_report.html", `<!DOCTYPE html><html><body style="font-family:Segoe UI,sans-serif;max-width:960px;margin:24px auto;">${document.getElementById("printReportRoot").innerHTML}</body></html>`, "text/html")}
                          className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500"
                        >
                          Download HTML Report
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!activeDs) return;
                            const hdr = "column,type,non_null,missing_pct,unique,min,mean_or_top,max,outliers\n";
                            const rowsCsv = activeDs.profiles.map((p) => `"${p.col}",${p.type},${p.nonNull},${fmt(p.missingPct, 2)},${p.unique},${p.type === "numeric" ? fmt(p.min, 4) : ""},${p.type === "numeric" ? fmt(p.mean, 4) : `"${p.topVal}"`},${p.type === "numeric" ? fmt(p.max, 4) : ""},${p.outliers || 0}`).join("\n");
                            downloadBlob("dataset_summary_profile.csv", hdr + rowsCsv, "text/csv");
                          }}
                          className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500"
                        >
                          Export Summary CSV
                        </button>
                        <button type="button" onClick={() => window.print()} className="rounded-lg bg-orange-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-orange-500">
                          Print / Save PDF
                        </button>
                      </div>
                    </div>

                    <article id="printReportRoot" className="print-report rounded-xl bg-white p-8 text-gray-900 shadow-xl">
                      <div className="mb-5 flex flex-wrap justify-between border-b-2 border-orange-600 pb-4">
                        <div>
                          <h1 className="text-xl font-bold text-gray-900">Clove Mercuro — Automated BHMS &amp; Dataset Report</h1>
                          <p className="text-xs text-gray-600">Project: {projectTitle} • Generated: {new Date().toLocaleString()}</p>
                        </div>
                        <div className="text-right text-xs text-gray-600">
                          <div><strong>Sensors Connected:</strong> {nodes.length} (5 Types)</div>
                          <div><strong>Telemetry Samples:</strong> {filteredTelemetry.length.toLocaleString()}</div>
                        </div>
                      </div>

                      <h3 className="mb-2 text-sm font-bold text-gray-900">1. Key Structural &amp; Hardware Findings</h3>
                      <div className="mb-5 rounded border-l-4 border-orange-600 bg-orange-50 p-3 text-xs text-gray-800">
                        <div><strong>Modal Frequency Drift (Span 14):</strong> Mean frequency on Span 14 is <strong>{fmt(stats(filteredTelemetry.filter((r) => Number(r.span) === 14 && typeof r.frequency_hz === "number").map((r) => r.frequency_hz)).mean, 2)} Hz</strong> vs. <strong>{fmt(stats(filteredTelemetry.filter((r) => Number(r.span) !== 14 && typeof r.frequency_hz === "number" && r.frequency_hz < 100).map((r) => r.frequency_hz)).mean, 2)} Hz</strong> baseline.</div>
                        <div className="mt-1"><strong>Dynamic Train Loading:</strong> Train events average <strong>{fmt(stats(filteredTelemetry.filter((r) => Number(r.train_event_flag) === 1 && typeof r.pga_max_axis === "number").map((r) => r.pga_max_axis)).mean, 1)} mg</strong> PGA vs. <strong>{fmt(stats(filteredTelemetry.filter((r) => Number(r.train_event_flag) === 0 && typeof r.pga_max_axis === "number").map((r) => r.pga_max_axis)).mean, 1)} mg</strong> ambient.</div>
                      </div>

                      <h3 className="mb-2 text-sm font-bold text-gray-900">2. Active Cloud Alarms (5-Level Hierarchy)</h3>
                      <table className="mb-5 w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-gray-100"><th className="border p-1.5 text-left">ID</th><th className="border p-1.5 text-left">Node</th><th className="border p-1.5 text-left">Severity</th><th className="border p-1.5 text-left">Rule Triggered</th><th className="border p-1.5 text-left">Metric / Limit</th><th className="border p-1.5 text-left">Status</th></tr>
                        </thead>
                        <tbody>
                          {filteredAlarms.map((a) => (
                            <tr key={a.alarm_id}><td className="border p-1.5">{a.alarm_id}</td><td className="border p-1.5">{a.node_id}</td><td className="border p-1.5">{a.severity}</td><td className="border p-1.5">{a.rule_triggered}</td><td className="border p-1.5">{a.metric_value} / {a.threshold}</td><td className="border p-1.5">{a.status}</td></tr>
                          ))}
                        </tbody>
                      </table>

                      {activeDs && (
                        <>
                          <h3 className="mb-2 text-sm font-bold text-gray-900">3. Statistical Profile — {activeDatasetName}</h3>
                          <table className="w-full border-collapse text-xs">
                            <thead>
                              <tr className="bg-gray-100"><th className="border p-1.5 text-left">Column</th><th className="border p-1.5 text-left">Type</th><th className="border p-1.5 text-left">Non-Null</th><th className="border p-1.5 text-left">Min</th><th className="border p-1.5 text-left">Mean / Top</th><th className="border p-1.5 text-left">Max</th><th className="border p-1.5 text-left">Outliers</th></tr>
                            </thead>
                            <tbody>
                              {activeDs.profiles.map((p) => (
                                <tr key={p.col}><td className="border p-1.5">{p.col}</td><td className="border p-1.5">{p.type}</td><td className="border p-1.5">{p.nonNull}</td><td className="border p-1.5">{p.type === "numeric" ? fmt(p.min, 2) : "—"}</td><td className="border p-1.5">{p.type === "numeric" ? fmt(p.mean, 2) : p.topVal}</td><td className="border p-1.5">{p.type === "numeric" ? fmt(p.max, 2) : "—"}</td><td className="border p-1.5">{p.outliers || 0}</td></tr>
                              ))}
                            </tbody>
                          </table>
                        </>
                      )}
                    </article>
                  </div>
                )}

                {/* TAB 6: SECURITY & 5-FIREWALL CONSOLE */}
                {activeTab === "security" && (
                  <div className="space-y-5">
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Firewall 1 • App &amp; Data</span>
                          <Badge label="Active" />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">Input, XSS &amp; CSP Guard</h3>
                        <p className="mt-1 text-xs text-gray-400">Enforces strict Content-Security-Policy, 10 MB / 100k-row caps, prototype-pollution stripping, HTML/XSS cleaning, and CSV formula neutralization.</p>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Firewall 2 • Edge &amp; API</span>
                          <Badge label="Active" />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">Cloud API &amp; WAF Guard</h3>
                        <p className="mt-1 text-xs text-gray-400">Blocks non-HTTPS endpoints, private/SSRF IP ranges, and untrusted hosts in-app, paired with AWS WAF / Cloudflare WAF configs in <code>security/</code>.</p>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Firewall 3 • Sensor Sanity</span>
                          <Badge label="Active" />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">Packet Quarantine Guard</h3>
                        <p className="mt-1 text-xs text-gray-400">Quarantines out-of-range SHM packets (PGA, Freq, Disp, Tilt, Load, Wind, Temp), paired with Cloudflare Access / Cognito templates in <code>security/</code>.</p>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Firewall 4 • Anti-Flood</span>
                          <Badge label="Active" />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">Rate-Limit &amp; Replay Guard</h3>
                        <p className="mt-1 text-xs text-gray-400">Limits burst fetches/uploads (10 req/min) and drops duplicate <code>(node_id, timestamp)</code> replay packets before they skew charts or KPIs.</p>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4 md:col-span-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Firewall 5 • Integrity &amp; Audit</span>
                          <Badge label="Active" />
                        </div>
                        <h3 className="mt-1.5 text-base font-bold text-white">Schema Signature &amp; SHA-256 Guard</h3>
                        <p className="mt-1 text-xs text-gray-400">Validates <code>node_id</code> schema &amp; column limits (&le;100 cols) and computes a SHA-256 dataset fingerprint (<code>{datasetHash}</code>) for tamper-evident engineering reports.</p>
                      </div>
                    </div>

                    <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <h2 className="text-base font-semibold">5-Firewall Controls &amp; Live Self-Test</h2>
                          <p className="text-xs text-gray-400">Manage Trusted Cloud API domains or simulate blocked/quarantined threats across all layers</p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const res = validateCloudApiUrl("http://169.254.169.254/latest/meta-data", trustedHostsText.split(",").map((s) => s.trim().toLowerCase()));
                              addSecurityLog("FW-2 Origin Guard", "BLOCK", `Simulated SSRF probe blocked: ${res.reason}`);
                            }}
                            className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500"
                          >
                            Test FW-2 Blocked URL
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const { quarantined } = quarantineTelemetryRows([{ node_id: "VM-TEST", timestamp: new Date().toISOString().slice(0, 19).replace("T", " "), pga_max_axis: 9999 }]);
                              if (quarantined.length) {
                                setQuarantinedRows((prev) => [...quarantined, ...prev].slice(0, 50));
                                addSecurityLog("FW-3 Telemetry Sanity", "QUARANTINE", `Simulated bad packet isolated: ${quarantined[0].reason}`);
                              }
                            }}
                            className="rounded-lg bg-orange-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-400"
                          >
                            Test FW-3 Bad Packet
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const testSet = new Set(["VM-177607|2026-12-03 15:00:00"]);
                              const { replayCount } = deduplicateReplayRows([{ node_id: "VM-177607", timestamp: "2026-12-03 15:00:00" }], testSet);
                              addSecurityLog("FW-4 Rate & Replay", "QUARANTINE", `Simulated replay attack blocked: dropped ${replayCount} duplicate packet`);
                            }}
                            className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500"
                          >
                            Test FW-4 Replay
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const res = validateSchemaRows([{ node_id: "<bad id!>", pga_max_axis: 50 }], "telemetry");
                              addSecurityLog("FW-5 Schema & SHA-256", "BLOCK", `Simulated malformed schema rejected: ${res.reason} (Hash: ${datasetHash})`);
                            }}
                            className="rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-1.5 text-xs font-semibold hover:border-orange-500"
                          >
                            Test FW-5 Bad Schema
                          </button>
                        </div>
                      </div>
                      <label className="block text-xs text-gray-400">
                        Trusted Cloud API Domains (comma-separated):
                        <input
                          type="text"
                          value={trustedHostsText}
                          onChange={(e) => setTrustedHostsText(e.target.value)}
                          className="mt-1.5 w-full rounded-lg border border-[#3d312a] bg-[#28211d] px-3 py-2 text-xs text-gray-100 focus:border-orange-500 focus:outline-none"
                        />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h3 className="mb-3 text-sm font-semibold">Live Firewall Event Log ({securityLogs.length})</h3>
                        <div className="max-h-72 overflow-y-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                              <tr><th className="py-2 pr-3">Time</th><th className="py-2 pr-3">Firewall</th><th className="py-2 pr-3">Action</th><th className="py-2">Detail</th></tr>
                            </thead>
                            <tbody className="divide-y divide-[#3d312a]/70">
                              {securityLogs.map((log, i) => (
                                <tr key={i}>
                                  <td className="py-2 pr-3 text-gray-400">{log.ts}</td>
                                  <td className="py-2 pr-3 font-medium">{log.fw}</td>
                                  <td className="py-2 pr-3"><Badge label={log.action === "BLOCK" ? "CRITICAL" : log.action === "QUARANTINE" ? "MEDIUM" : "Active"} /></td>
                                  <td className="py-2 text-gray-300">{log.detail}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>

                      <div className="rounded-xl border border-[#3d312a] bg-[#1c1715] p-4">
                        <h3 className="mb-3 text-sm font-semibold">Quarantined Telemetry Packets ({quarantinedRows.length})</h3>
                        <div className="max-h-72 overflow-y-auto">
                          <table className="w-full text-left text-xs">
                            <thead className="border-b border-[#3d312a] text-gray-400 uppercase">
                              <tr><th className="py-2 pr-3">Node</th><th className="py-2 pr-3">Timestamp</th><th className="py-2">Violation</th></tr>
                            </thead>
                            <tbody className="divide-y divide-[#3d312a]/70">
                              {quarantinedRows.map((q, i) => (
                                <tr key={i}><td className="py-2 pr-3 font-semibold text-amber-300">{q.node_id}</td><td className="py-2 pr-3">{q.timestamp}</td><td className="py-2">{q.reason}</td></tr>
                              ))}
                              {quarantinedRows.length === 0 && (
                                <tr><td colSpan={3} className="py-4 text-gray-400">No out-of-range packets quarantined yet. Click &ldquo;Test FW-3 Bad Packet&rdquo; to simulate.</td></tr>
                              )}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    </div>

                    <OperatorAccountManager onLog={addSecurityLog} />
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </main>

        {/* Framer Motion AnimatePresence Slide-Over Sensor Detail Drawer (250ms, cubic-bezier(0.16, 1, 0.3, 1)) */}
        <AnimatePresence>
          {drawerNode && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
                onClick={() => setDrawerNode(null)}
                className="no-print fixed inset-0 z-40 bg-black/50 backdrop-blur-[1px]"
              />
              <motion.aside
                initial={{ x: "100%", opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: "100%", opacity: 0 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="no-print fixed bottom-0 right-0 top-0 z-50 w-full max-w-md overflow-y-auto border-l border-[#3d312a] bg-[#1c1715] p-6 shadow-2xl"
              >
                <div className="mb-4 flex items-start justify-between border-b border-[#3d312a] pb-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-orange-300">{drawerNode.sensor_type}</div>
                    <h2 className="text-xl font-bold text-white">{drawerNode.node_id}</h2>
                    <p className="text-xs text-gray-400">Span {drawerNode.span} • {drawerNode.level}</p>
                  </div>
                  <button type="button" onClick={() => setDrawerNode(null)} className="rounded-lg border border-[#3d312a] px-2.5 py-1 text-xs text-gray-300 hover:bg-[#28211d]">
                    Close
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-[#3d312a] bg-[#120f0e] p-3">
                    <span className="text-gray-400">Node Status</span>
                    <Badge label={drawerNode.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-3"><div className="text-gray-400">Gateway</div><div className="mt-1 font-semibold">{drawerNode.gateway}</div></div>
                    <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-3"><div className="text-gray-400">Firmware</div><div className="mt-1 font-semibold">{drawerNode.firmware}</div></div>
                    <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-3"><div className="text-gray-400">Pier Distance</div><div className="mt-1 font-semibold">{drawerNode.pier_dist_m} m</div></div>
                    <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-3"><div className="text-gray-400">Last Packet</div><div className="mt-1 font-semibold">{lastSeenMap.get(drawerNode.node_id) || "—"}</div></div>
                  </div>

                  <div>
                    <h3 className="mb-2 font-semibold text-gray-200">Node Alarms</h3>
                    <div className="space-y-2">
                      {alarms.filter((a) => a.node_id === drawerNode.node_id).map((a) => (
                        <div key={a.alarm_id} className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-2.5">
                          <div className="flex items-center justify-between">
                            <strong>{a.alarm_id}</strong>
                            <Badge label={a.severity} />
                          </div>
                          <div className="mt-1 text-gray-300">{a.rule_triggered}</div>
                        </div>
                      ))}
                      {alarms.filter((a) => a.node_id === drawerNode.node_id).length === 0 && (
                        <div className="rounded-lg border border-[#3d312a] bg-[#120f0e] p-2.5 text-gray-400">No active or historical alarms for this node.</div>
                      )}
                    </div>
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => { setSelectedNodeId(drawerNode.node_id); setActiveTab("analytics"); setDrawerNode(null); }}
                      className="flex-1 rounded-lg bg-orange-600 py-2 font-semibold text-white hover:bg-orange-500"
                    >
                      Inspect Telemetry Charts
                    </button>
                  </div>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);


