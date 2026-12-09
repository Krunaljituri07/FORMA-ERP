export type ThemeMode = "dark" | "light";
export type DensityMode = "roomy" | "compact";

export type RouteId =
  | "dashboard"
  | "analytics"
  | "leads"
  | "pipeline"
  | "customers"
  | "invoices"
  | "sales-orders"
  | "inventory"
  | "employees"
  | "approvals"
  | "calendar"
  | "chat"
  | "settings";

export interface MonthlyMetric {
  month: string;
  revenue: number;
  expenses: number;
}

export interface NavItem {
  id: RouteId;
  label: string;
  icon: string;
  module: string;
  badgeKey?: string;
}

export interface NavGroup {
  id: string;
  label: string;
  icon: string;
  items: NavItem[];
}

export interface RoleConfig {
  id: string;
  name: string;
  restricted: string[];
}

export interface ChatMessage {
  user: string;
  time: string;
  text: string;
  self: boolean;
}

export interface AuditEvent {
  time: string;
  actor: string;
  action: string;
  tone: "accent" | "success" | "warning" | "danger" | "info";
}

export interface NotificationItem {
  id: string;
  title: string;
  desc: string;
  time: string;
  read: boolean;
  route: RouteId;
}

export interface Lead {
  id: string;
  name: string;
  company: string;
  email: string;
  source: string;
  value: number;
  status: string;
}

export interface Customer {
  id: string;
  name: string;
  city: string;
  tier: string;
  ltv: number;
  health: number;
  contact: string;
  email: string;
  status: string;
  notes: string[];
}

export interface SalesOrder {
  id: string;
  customer: string;
  item: string;
  qty: number;
  total: number;
  status: string;
  date: string;
}

export interface Invoice {
  id: string;
  customer: string;
  date: string;
  due: string;
  total: number;
  paid: number;
  status: string;
}

export interface Deal {
  id: string;
  title: string;
  owner: string;
  value: number;
  stage: string;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  warehouse: string;
  stock: number;
  reorder: number;
  unitCost: number;
}

export interface Employee {
  id: string;
  name: string;
  role: string;
  dept: string;
  salary: number;
  status: string;
}

export interface ApprovalItem {
  id: string;
  title: string;
  requester: string;
  dept: string;
  amount: number;
  step: number;
  status: string;
}

export interface UserProfile {
  name: string;
  email: string;
  title: string;
  department: string;
}

export interface ErpState {
  route: RouteId;
  loadingRoute: boolean;
  themeMode: ThemeMode;
  density: DensityMode;
  narrow: boolean;
  roleId: string;
  roleMenuOpen: boolean;
  profile: UserProfile;
  range: string;
  invSearch: string;
  invStatus: string;
  leadSearch: string;
  targetMargin: number;
  openAcc: number;
  calYear: number;
  calMonth: number;
  calDay: number;
  calEvents: Record<string, string>;
  custTierFilter: string;
  heatmapCell: { row: number; col: number };
  calcAov: number;
  calcOrders: number;
  calcCogs: number;
  calcOverhead: number;
  selectedRegion: number;
  activeChannel: string;
  chatMessages: Record<string, ChatMessage[]>;
  auditFeed: AuditEvent[];
  notifications: NotificationItem[];
  leads: Lead[];
  customers: Customer[];
  salesOrders: SalesOrder[];
  invoices: Invoice[];
  deals: Deal[];
  products: Product[];
  employees: Employee[];
  approvals: ApprovalItem[];
}

export interface FormaEngineConfig {
  MONTHLY: MonthlyMetric[];
  NAV_GROUPS: NavGroup[];
  ROLES: RoleConfig[];
  createInitialState: () => ErpState;
}
