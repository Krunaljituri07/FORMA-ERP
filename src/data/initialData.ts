import type {
  ErpState,
  MonthlyMetric,
  NavGroup,
  RoleConfig,
} from "../types/erp";

export const MONTHLY: MonthlyMetric[] = [
  { month: "Jul", revenue: 78400, expenses: 46200 },
  { month: "Aug", revenue: 91200, expenses: 51800 },
  { month: "Sep", revenue: 104600, expenses: 54100 },
  { month: "Oct", revenue: 98900, expenses: 58300 },
  { month: "Nov", revenue: 126400, expenses: 63900 },
  { month: "Dec", revenue: 141800, expenses: 68750 }
];

export const NAV_GROUPS: NavGroup[] = [
  {
    id: "overview", label: "Overview", icon: "layout-dashboard",
    items: [
      { id: "dashboard", label: "Executive Dashboard", icon: "layout-grid", module: "dashboard" },
      { id: "analytics", label: "Analytics & Margin", icon: "bar-chart-3", module: "dashboard" }
    ]
  },
  {
    id: "crm", label: "CRM & Sales", icon: "users",
    items: [
      { id: "leads", label: "Leads & Intake", icon: "user-plus", module: "crm", badgeKey: "leads" },
      { id: "pipeline", label: "Sales Pipeline", icon: "kanban", module: "crm", badgeKey: "deals" },
      { id: "customers", label: "Customers", icon: "building-2", module: "crm" }
    ]
  },
  {
    id: "finance", label: "Finance", icon: "landmark",
    items: [
      { id: "invoices", label: "Invoices & AR", icon: "receipt", module: "finance", badgeKey: "overdue" },
      { id: "sales-orders", label: "Sales Orders", icon: "shopping-bag", module: "finance", badgeKey: "orders" }
    ]
  },
  {
    id: "supply", label: "Supply Chain", icon: "package",
    items: [{ id: "inventory", label: "Inventory & Stock", icon: "boxes", module: "supply", badgeKey: "lowStock" }]
  },
  {
    id: "people", label: "People", icon: "briefcase",
    items: [{ id: "employees", label: "Employees & Payroll", icon: "users", module: "people" }]
  },
  {
    id: "workspace", label: "Workspace", icon: "folder-kanban",
    items: [
      { id: "approvals", label: "Approvals & Workflows", icon: "check-circle-2", module: "workflows", badgeKey: "approvals" },
      { id: "calendar", label: "Calendar", icon: "calendar", module: "workspace" },
      { id: "chat", label: "Team Chat", icon: "message-square", module: "workspace", badgeKey: "chat" }
    ]
  },
  {
    id: "admin", label: "Admin", icon: "shield-check",
    items: [{ id: "settings", label: "Profile & Settings", icon: "user-cog", module: "admin" }]
  }
];

export const ROLES: RoleConfig[] = [
  { id: "admin", name: "Super Admin", restricted: [] },
  { id: "sales", name: "Sales Manager", restricted: ["admin"] },
  { id: "finance", name: "Finance Controller", restricted: ["crm"] },
  { id: "viewer", name: "Read-Only Auditor", restricted: [] }
];

export function createInitialState(): ErpState {
  const now = new Date();
  const initYear = now.getFullYear();
  const initMonth = now.getMonth();
  const initDay = now.getDate();
  const pad2 = (n: number) => String(n).padStart(2, "0");
  const calKey = (y: number, m: number, d: number) => `${y}-${pad2(m + 1)}-${pad2(d)}`;
  return {
  route: "dashboard",
  loadingRoute: false,
  themeMode: (() => { try { const t = localStorage.getItem("forma_ardena_theme"); return t === "dark" ? "dark" : "light"; } catch { return "light"; } })(),
  density: (() => { try { const d = localStorage.getItem("forma_ardena_density"); return d === "compact" ? "compact" : "roomy"; } catch { return "roomy"; } })(),
  narrow: false,
  roleId: "admin",
  roleMenuOpen: false,
  profile: {
    name: "Aarav Mehta",
    email: "aarav@bidorbis.io",
    title: "Super Admin",
    department: "Executive Operations"
  },
  range: "YTD",
  invSearch: "",
  invStatus: "All",
  leadSearch: "",
  targetMargin: 28,
  openAcc: 0,
  calYear: initYear,
  calMonth: initMonth,
  calDay: initDay,
  calEvents: {
    [calKey(initYear, initMonth, 4)]: "Invoice Batch Close · Finance",
    [calKey(initYear, initMonth, 7)]: "Q4 Ops Review · 14:00",
    [calKey(initYear, initMonth, 12)]: "Meridian Site Audit · Ahmedabad",
    [calKey(initYear, initMonth, 18)]: "Monthly Payroll Run",
    [calKey(initYear, initMonth, 24)]: "Inventory Cycle Count"
  },
  custTierFilter: "All",
  heatmapCell: { row: 0, col: 10 },
  calcAov: 4200,
  calcOrders: 48,
  calcCogs: 38,
  calcOverhead: 42000,
  selectedRegion: 0,
  activeChannel: "ops-desk",
  chatMessages: {
    "ops-desk": [
      { user: "Priya Nair", time: "Yesterday · 4:12 PM", text: "Ahmedabad Hub PLC stock dropped to 4 units. Can we fast-track PO-8841?", self: false },
      { user: "Aarav Mehta", time: "Today · 9:40 AM", text: "Approved manager review—Finance check is next in the stepper.", self: true },
      { user: "Diya Kapoor", time: "Today · 10:05 AM", text: "Confirmed vendor can dispatch 20 units within 48 hours of PO release.", self: false }
    ],
    "sales-deals": [
      { user: "Rohan Shah", time: "Today · 10:22 AM", text: "Kestrel Warehouse IoT proposal (₹92k) is ready for final pricing sign-off.", self: false }
    ],
    "finance-ar": [
      { user: "Kabir Malhotra", time: "Today · 11:02 AM", text: "Reminder sent to Kestrel Manufacturing for INV-2026-0412 (₹34,200).", self: false }
    ]
  },
  auditFeed: [
    { time: "10m ago", actor: "Priya Nair", action: "Advanced Meridian Multi-Site ERP to Negotiation", tone: "accent" },
    { time: "42m ago", actor: "Aarav Mehta", action: "Approved Mumbai Hub Forklift Lease (₹11,200)", tone: "success" },
    { time: "2h ago", actor: "System", action: "Flagged SKU-101 below reorder point (4 / 12)", tone: "warning" },
    { time: "5h ago", actor: "Kabir Malhotra", action: "Reconciled payment ₹89,400 from Vertex BioLabs", tone: "success" }
  ],
  notifications: [
    { id: "n1", title: "Invoice INV-2026-0412 overdue", desc: "Kestrel Manufacturing · ₹34,200 past Net-30", time: "14m ago", read: false, route: "invoices" },
    { id: "n2", title: "PO-8841 awaits approval", desc: "Procurement request from Priya Nair (₹18,500)", time: "1h ago", read: false, route: "approvals" },
    { id: "n3", title: "Low stock: Industrial PLC Unit", desc: "Ahmedabad Hub has 4 units (reorder point: 12)", time: "3h ago", read: false, route: "inventory" }
  ],
  leads: [
    { id: "LD-401", name: "Vikram Desai", company: "Solaris Robotics", email: "vikram@solaris.io", source: "Inbound Web", value: 74000, status: "Qualified" },
    { id: "LD-402", name: "Elena Vance", company: "Nordic ColdChain", email: "elena@nordiccc.eu", source: "Partner Referral", value: 118000, status: "New" },
    { id: "LD-403", name: "Marcus Chen", company: "Pacific Foundry", email: "m.chen@pacfoundry.com", source: "Trade Expo", value: 52000, status: "Contacted" },
    { id: "LD-404", name: "Ananya Rao", company: "Deccan Pharma", email: "ananya@deccanrx.in", source: "Inbound Web", value: 96000, status: "Qualified" }
  ],
  customers: [
    { id: "CUS-01", name: "Meridian Logistics", city: "Ahmedabad", tier: "Enterprise", ltv: 248000, health: 94, contact: "Rhea Kulkarni", email: "rhea@meridian.io", status: "Active", notes: ["Renewed annual SLA for 3 hubs."] },
    { id: "CUS-02", name: "Kestrel Manufacturing", city: "Pune", tier: "Enterprise", ltv: 184500, health: 62, contact: "Siddharth Rao", email: "s.rao@kestrel.in", status: "At Risk", notes: ["Invoice INV-2026-0412 overdue; follow-up scheduled."] },
    { id: "CUS-03", name: "Vertex BioLabs", city: "Bengaluru", tier: "Growth", ltv: 142000, health: 91, contact: "Dr. Nisha Menon", email: "nisha@vertexbio.com", status: "Active", notes: ["Evaluating Q1 compliance module expansion."] },
    { id: "CUS-04", name: "Solis Retail Group", city: "Mumbai", tier: "Growth", ltv: 98400, health: 84, contact: "Arjun Kapoor", email: "arjun@solisretail.in", status: "Active", notes: ["POS rollout kickoff planned for Jan."] }
  ],
  salesOrders: [
    { id: "SO-2026-881", customer: "Meridian Logistics", item: "Industrial PLC Controller", qty: 15, total: 12600, status: "Confirmed", date: "2026-12-05" },
    { id: "SO-2026-882", customer: "Vertex BioLabs", item: "Servo Drive Module 4kW", qty: 8, total: 8960, status: "Fulfilled", date: "2026-12-03" },
    { id: "SO-2026-883", customer: "Solis Retail Group", item: "Thermal Barcode Scanner", qty: 24, total: 5040, status: "Pending", date: "2026-12-06" }
  ],
  invoices: [
    { id: "INV-2026-0412", customer: "Kestrel Manufacturing", date: "2026-11-04", due: "2026-12-04", total: 34200, paid: 0, status: "Overdue" },
    { id: "INV-2026-0415", customer: "Meridian Logistics", date: "2026-11-12", due: "2026-12-12", total: 68500, paid: 68500, status: "Paid" },
    { id: "INV-2026-0418", customer: "Solis Retail Group", date: "2026-11-19", due: "2026-12-19", total: 42900, paid: 20000, status: "Partial" },
    { id: "INV-2026-0421", customer: "Vertex BioLabs", date: "2026-11-26", due: "2026-12-26", total: 89400, paid: 89400, status: "Paid" },
    { id: "INV-2026-0424", customer: "Northstar Energy", date: "2026-12-01", due: "2026-12-31", total: 51600, paid: 0, status: "Sent" }
  ],
  deals: [
    { id: "D-101", title: "Meridian Multi-Site ERP", owner: "Priya Nair", value: 148000, stage: "Negotiation" },
    { id: "D-102", title: "Kestrel Warehouse IoT", owner: "Rohan Shah", value: 92000, stage: "Proposal" },
    { id: "D-103", title: "Vertex Compliance Suite", owner: "Aarav Mehta", value: 115000, stage: "Closed Won" },
    { id: "D-104", title: "Solis POS Rollout", owner: "Diya Kapoor", value: 64000, stage: "Discovery" },
    { id: "D-105", title: "Northstar Fleet Ops", owner: "Priya Nair", value: 84000, stage: "Proposal" },
    { id: "D-106", title: "Apex CNC Telemetry", owner: "Rohan Shah", value: 58000, stage: "Negotiation" }
  ],
  products: [
    { id: "SKU-101", name: "Industrial PLC Controller", category: "Automation", warehouse: "Ahmedabad Hub", stock: 4, reorder: 12, unitCost: 840 },
    { id: "SKU-102", name: "Thermal Barcode Scanner", category: "Hardware", warehouse: "Mumbai Port", stock: 48, reorder: 15, unitCost: 210 },
    { id: "SKU-103", name: "Servo Drive Module 4kW", category: "Automation", warehouse: "Pune Plant", stock: 26, reorder: 10, unitCost: 1120 },
    { id: "SKU-104", name: "RFID Pallet Gateway", category: "Logistics", warehouse: "Ahmedabad Hub", stock: 7, reorder: 10, unitCost: 650 },
    { id: "SKU-105", name: "Edge Telemetry Router", category: "Networking", warehouse: "Bengaluru Tech", stock: 34, reorder: 12, unitCost: 490 }
  ],
  employees: [
    { id: "EMP-01", name: "Priya Nair", role: "VP Sales", dept: "CRM & Revenue", salary: 11800, status: "Active" },
    { id: "EMP-02", name: "Rohan Shah", role: "Lead Solutions Architect", dept: "Engineering", salary: 10400, status: "Active" },
    { id: "EMP-03", name: "Diya Kapoor", role: "Operations Director", dept: "Supply Chain", salary: 11200, status: "Active" },
    { id: "EMP-04", name: "Kabir Malhotra", role: "Finance Controller", dept: "Finance", salary: 9800, status: "On Leave" }
  ],
  approvals: [
    { id: "APR-01", title: "PO-8841 · 20x Industrial PLC Units", requester: "Priya Nair", dept: "Procurement", amount: 18500, step: 2, status: "Pending" },
    { id: "APR-02", title: "Q1 Enterprise Cloud Renewal", requester: "Rohan Shah", dept: "IT Infra", amount: 24000, step: 3, status: "Pending" },
    { id: "APR-03", title: "Mumbai Hub Forklift Lease", requester: "Diya Kapoor", dept: "Operations", amount: 11200, step: 4, status: "Approved" }
  ]
  };
}
