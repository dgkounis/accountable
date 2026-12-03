// Shared sample data and helpers for the Accountable mockups.
// Today is fixed so every mockup shows the same picture.
const TODAY = "2026-12-03";

const STAGES = [
  { key: "new", label: "New", prob: 10, color: "#CDD8DB", text: "#073B4C", open: true },
  { key: "qualified", label: "Qualified", prob: 20, color: "#118AB2", text: "#FFFFFF", open: true },
  { key: "proposal", label: "Proposal", prob: 40, color: "#FFC145", text: "#073B4C", open: true },
  { key: "negotiation", label: "Negotiation", prob: 60, color: "#F78C6B", text: "#073B4C", open: true },
  { key: "won", label: "Won", prob: 100, color: "#06D6A0", text: "#073B4C", open: false },
  { key: "lost", label: "Lost", prob: 0, color: "#A8BAC0", text: "#073B4C", open: false },
];

// [name, organization, main contact, stage, value, probability, close date]
const DEALS = [
  ["Booking engine upgrade", "Saltmarsh Hotels", "Marta Ellison", "new", 18000, 10, "2027-02-26"],
  ["Data platform migration", "Corvid Financial", "Daniel Okafor", "new", 42000, 10, "2027-03-31"],
  ["Kiosk software trial", "Pennant Foods", "Leo Brandt", "new", 9500, 10, "2027-01-29"],
  ["Network monitoring rollout", "Tidewater Energy", "Sana Qureshi", "new", 65000, 10, "2027-03-15"],
  ["Reporting workshop", "Westbrook College", "Hannah Moreau", "new", 24000, 10, "2027-02-12"],
  ["Claims automation pilot", "Quillfeather Insurance", "Rafael Duarte", "qualified", 36000, 20, "2027-01-22"],
  ["Warehouse analytics", "Halvorsen Freight", "Tomas Berg", "qualified", 88000, 20, "2027-02-05"],
  ["Staff scheduling app", "Arbor Dental Group", "Grace Lin", "qualified", 15000, 20, "2026-11-20"],
  ["Supplier portal", "Ironleaf Manufacturing", "Kwame Mensah", "qualified", 52000, 20, "2027-01-15"],
  ["Student CRM setup", "Westbrook College", "Priya Shah", "qualified", 120000, 20, "2027-04-30"],
  ["Ad performance dashboard", "Kestrel Media", "Chloe Dubois", "qualified", 28000, 20, "2026-12-18"],
  ["Patient portal redesign", "Bramble Health", "Amara Nwosu", "proposal", 74000, 40, "2026-12-22"],
  ["POS integration", "Lumen Retail Co.", "Jonas Weber", "proposal", 46000, 40, "2026-11-27"],
  ["Fleet tracking rollout", "Halvorsen Freight", "Tomas Berg", "proposal", 130000, 40, "2027-01-08"],
  ["Menu planning tool", "Pennant Foods", "Leo Brandt", "proposal", 22000, 40, "2026-12-11"],
  ["Energy usage dashboard", "Tidewater Energy", "Sana Qureshi", "proposal", 58000, 40, "2027-01-20"],
  ["Compliance reporting suite", "Corvid Financial", "Daniel Okafor", "negotiation", 96000, 60, "2026-12-15"],
  ["Guest wifi analytics", "Saltmarsh Hotels", "Marta Ellison", "negotiation", 41000, 60, "2026-11-30"],
  ["ERP connector build", "Ironleaf Manufacturing", "Kwame Mensah", "negotiation", 150000, 60, "2026-12-31"],
  ["Loyalty app refresh", "Lumen Retail Co.", "Jonas Weber", "negotiation", 33000, 60, "2026-11-18"],
  ["Content archive migration", "Kestrel Media", "Chloe Dubois", "won", 50000, 100, "2026-09-18"],
  ["Telehealth scheduling", "Bramble Health", "Amara Nwosu", "won", 62000, 100, "2026-10-14"],
  ["Quality tracking system", "Ironleaf Manufacturing", "Kwame Mensah", "won", 85000, 100, "2026-11-10"],
  ["Intranet refresh", "Quillfeather Insurance", "Rafael Duarte", "won", 24000, 100, "2026-12-01"],
  ["Inventory forecasting", "Pennant Foods", "Leo Brandt", "lost", 80000, 0, "2026-10-22"],
  ["Alumni portal", "Westbrook College", "Priya Shah", "lost", 25000, 0, "2026-11-05"],
].map(([name, org, contact, stage, value, prob, close], i) => ({
  id: i + 1, name, org, contact, stage, value, prob, close,
  late: STAGES.find((s) => s.key === stage).open && close < TODAY,
}));

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const REVENUE_WON = [38000, 12000, 96000, 0, 54000, 121000, 45000, 28000, 140000, 62000, 85000, 24000];
const DEALS_WON = [1, 1, 2, 0, 1, 2, 1, 1, 2, 1, 1, 1];

const openDeals = DEALS.filter((d) => STAGES.find((s) => s.key === d.stage).open);
const OPEN_VALUE = openDeals.reduce((t, d) => t + d.value, 0);
const EXPECTED = openDeals.reduce((t, d) => t + (d.value * d.prob) / 100, 0);

const KPIS = {
  openValue: OPEN_VALUE,
  openCount: openDeals.length,
  expected: EXPECTED,
  revenueWon: REVENUE_WON.reduce((a, b) => a + b, 0),
  revenueWonChange: 18,
  dealsWon: DEALS_WON.reduce((a, b) => a + b, 0),
  winRate: 70,
  winRateChange: 6,
};

// Value reaching each stage (furthest stage reached), with deal counts.
const FUNNEL = [
  { key: "new", value: 2104500, count: 40 },
  { key: "qualified", value: 1934000, count: 34 },
  { key: "proposal", value: 1540000, count: 26 },
  { key: "negotiation", value: 1105000, count: 19 },
  { key: "won", value: 705000, count: 14 },
];

// [type, description, deal or contact, kind, due date]
const FOLLOW_UPS = [
  ["email", "Share case study", "Chloe Dubois", "contact", "2026-11-24"],
  ["call", "Chase signed order form", "Guest wifi analytics", "deal", "2026-11-26"],
  ["call", "Confirm workshop dates", "Hannah Moreau", "contact", "2026-11-28"],
  ["email", "Send revised pricing", "POS integration", "deal", "2026-11-30"],
  ["call", "Check budget sign-off with finance", "Grace Lin", "contact", "2026-12-01"],
  ["note", "Prepare renewal options", "Loyalty app refresh", "deal", "2026-12-02"],
  ["call", "Walk through the proposal", "Patient portal redesign", "deal", "2026-12-03"],
  ["email", "Send security questionnaire", "Compliance reporting suite", "deal", "2026-12-04"],
  ["call", "Intro call with IT lead", "Rafael Duarte", "contact", "2026-12-07"],
  ["note", "Draft statement of work", "ERP connector build", "deal", "2026-12-08"],
  ["email", "Follow up on demo", "Sana Qureshi", "contact", "2026-12-09"],
  ["call", "Agree pilot scope", "Claims automation pilot", "deal", "2026-12-10"],
].map(([type, text, target, kind, due]) => ({ type, text, target, kind, due, overdue: due < TODAY }));

// [type, text, record, when]
const RECENT = [
  ["stage", "Moved from Proposal to Negotiation", "Compliance reporting suite", "2 h ago"],
  ["call", "Talked through rollout timeline", "Fleet tracking rollout", "3 h ago"],
  ["email", "Sent proposal, second version", "Patient portal redesign", "5 h ago"],
  ["note", "Budget confirmed for Q1", "Kwame Mensah", "Yesterday"],
  ["stage", "Moved from New to Qualified", "Ad performance dashboard", "Yesterday"],
  ["call", "Demo with the operations team", "Energy usage dashboard", "Yesterday"],
  ["stage", "Moved from Negotiation to Won", "Intranet refresh", "2 days ago"],
  ["email", "Shared pricing options", "Rafael Duarte", "2 days ago"],
  ["stage", "Moved from Qualified to Proposal", "Menu planning tool", "3 days ago"],
  ["note", "Prefers monthly billing", "Data platform migration", "3 days ago"],
].map(([type, text, record, when]) => ({ type, text, record, when }));

// ---------- Formatting ----------
const usd = (n) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }).format(n);
const usdShort = (n) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n}`;
const fmtDate = (iso) => {
  const [y, m, d] = iso.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}${iso.slice(0, 4) === TODAY.slice(0, 4) ? "" : " " + y}`;
};
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const dueLabel = (iso) => {
  const n = daysBetween(TODAY, iso);
  if (n < -1) return `${-n} days overdue`;
  if (n === -1) return "1 day overdue";
  if (n === 0) return "Due today";
  if (n === 1) return "Due tomorrow";
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][new Date(iso + "T00:00:00").getDay()];
  return `Due ${wd} ${fmtDate(iso)}`;
};
const initials = (name) => name.split(" ").map((p) => p[0]).slice(0, 2).join("");
const stage = (key) => STAGES.find((s) => s.key === key);
const dealsIn = (key) => DEALS.filter((d) => d.stage === key);
const sum = (arr, f) => arr.reduce((t, x) => t + f(x), 0);

// ---------- Icons (Lucide paths, 24px grid) ----------
const ICONS = {
  dashboard: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>',
  pipeline: '<rect x="3" y="3" width="5" height="18" rx="1"/><rect x="10" y="3" width="5" height="12" rx="1"/><rect x="17" y="3" width="4" height="8" rx="1"/>',
  deals: '<circle cx="12" cy="12" r="9"/><path d="M15 9.5c-.5-1-1.6-1.5-3-1.5-1.7 0-3 .9-3 2s1.3 1.7 3 2 3 .9 3 2-1.3 2-3 2c-1.4 0-2.5-.5-3-1.5M12 6v2M12 16v2"/>',
  contacts: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/>',
  organizations: '<path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4"/>',
  note: '<path d="M15.5 3H5a2 2 0 0 0-2 2v14c0 1.1.9 2 2 2h14a2 2 0 0 0 2-2V8.5L15.5 3Z"/><path d="M15 3v6h6"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  stage: '<path d="M5 12h14M12 5l7 7-7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  more: '<circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  alert: '<circle cx="12" cy="12" r="10"/><path d="M12 8v4M12 16h.01"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  filter: '<path d="M22 3H2l8 9.46V19l4 2v-8.54L22 3z"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
};
const icon = (name, size = 18, extra = "") =>
  `<svg class="icon ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// ---------- Charts (inline SVG, brand ink for text) ----------
const INK = "#073B4C";
const niceMax = (v) => {
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / p;
  return [1, 1.2, 1.6, 2, 2.4, 3, 4, 5, 6, 8, 10].find((s) => m <= s) * p;
};
const roundTop = (x, y, w, h, r) => {
  if (h <= 0) return "";
  r = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
};

function lineChart(el, { labels, values, color, height = 240, fmt = usdShort, tipFmt = usd, extra = [], fill = true, band = false, left = 48 }) {
  const W = el.clientWidth, H = height, L = left, R = band ? 8 : 16, T = 16, B = 28;
  if (W < 100) return;
  const max = niceMax(Math.max(...values) * 1.08);
  const x = band ? (i) => L + ((W - L - R) / values.length) * (i + 0.5) : (i) => L + (i * (W - L - R)) / (values.length - 1);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const pts = values.map((v, i) => `${x(i)},${y(v)}`).join(" L");
  const gid = "g" + Math.random().toString(36).slice(2, 7);
  el.innerHTML = `<svg width="${W}" height="${H}" role="img">
    <defs><linearGradient id="${gid}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
    ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${INK}" stroke-opacity=".08"/>
      <text x="${L - 10}" y="${y(t) + 4}" text-anchor="end" class="axis">${fmt(t)}</text>`).join("")}
    ${labels.map((l, i) => `<text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="axis">${l}</text>`).join("")}
    ${fill ? `<path d="M${pts} L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)}Z" fill="url(#${gid})"/>` : ""}
    <path d="M${pts}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
    ${values.map((v, i) => `<g><circle cx="${x(i)}" cy="${y(v)}" r="12" fill="transparent"><title>${labels[i]}: ${tipFmt(v)}${extra[i] ? ", " + extra[i] : ""}</title></circle>
      <circle cx="${x(i)}" cy="${y(v)}" r="4.5" fill="${color}" stroke="#fff" stroke-width="2" pointer-events="none"/></g>`).join("")}
  </svg>`;
}

function barChart(el, { labels, values, colors, height = 240, fmt = (v) => v, tipFmt = (v) => v, maxOverride, left = 32 }) {
  const W = el.clientWidth, H = height, L = left, R = 8, T = 16, B = 28;
  if (W < 100) return;
  const max = maxOverride || Math.max(...values) + 1;
  const band = (W - L - R) / values.length, bw = Math.min(28, band * 0.56);
  const y = (v) => T + (1 - v / max) * (H - T - B);
  const ticks = Array.from({ length: max + 1 }, (_, i) => i);
  el.innerHTML = `<svg width="${W}" height="${H}" role="img">
    ${ticks.map((t) => `<line x1="${L}" x2="${W - R}" y1="${y(t)}" y2="${y(t)}" stroke="${INK}" stroke-opacity=".08"/>
      <text x="${L - 10}" y="${y(t) + 4}" text-anchor="end" class="axis">${fmt(t)}</text>`).join("")}
    ${values.map((v, i) => {
      const cx = L + band * i + band / 2;
      const c = typeof colors === "function" ? colors(i) : colors;
      return `<g><rect x="${cx - band / 2}" y="${T}" width="${band}" height="${H - T - B}" fill="transparent"><title>${labels[i]}: ${tipFmt(v)}</title></rect>
        <path d="${roundTop(cx - bw / 2, y(v), bw, y(0) - y(v), 4)}" fill="${c}" pointer-events="none"/>
        <text x="${cx}" y="${H - 8}" text-anchor="middle" class="axis">${labels[i]}</text></g>`;
    }).join("")}
  </svg>`;
}

function sparkline(el, values, color) {
  const W = el.clientWidth, H = el.clientHeight || 36;
  if (W < 20) return;
  const max = Math.max(...values);
  const x = (i) => 2 + (i * (W - 4)) / (values.length - 1);
  const y = (v) => H - 3 - (v / max) * (H - 6);
  el.innerHTML = `<svg width="${W}" height="${H}" aria-hidden="true"><path d="M${values.map((v, i) => `${x(i)},${y(v)}`).join(" L")}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

// Switch between the dashboard and the pipeline with #dashboard / #pipeline.
function route(render) {
  const go = () => render((location.hash || "#dashboard").slice(1));
  window.addEventListener("hashchange", go);
  window.addEventListener("resize", go);
  document.fonts.ready.then(go);
}
