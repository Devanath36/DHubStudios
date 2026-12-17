import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  BarChart3,
  Bell,
  Building2,
  ChevronLeft,
  ChevronRight,
  Database,
  FileSpreadsheet,
  FolderKanban,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  MessageSquareText,
  Receipt,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  NexoraAdminAccessStatus,
  NexoraNavSection,
} from '../types';
import { FooterCopyright } from './FooterCopyright';

interface NexoraLabsWorkspaceProps {
  user: User;
  accessStatus: NexoraAdminAccessStatus;
  onBackToDHub: () => void;
  onSignOut: () => Promise<void>;
}

interface NexoraNavItem {
  id: NexoraNavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NEXORA_NAV_GROUPS: { title: string; items: NexoraNavItem[] }[] = [
  {
    title: 'Core Workspace',
    items: [
      { id: 'nexora_overview', label: 'Dashboard Overview', icon: LayoutDashboard },
      { id: 'nexora_clients', label: 'Client Management', icon: Users },
      { id: 'nexora_enquiries', label: 'Enquiry Management', icon: MessageSquareText },
      { id: 'nexora_projects', label: 'Project Management', icon: FolderKanban },
    ],
  },
  {
    title: 'Billing & Operations',
    items: [
      { id: 'nexora_quotations', label: 'Quotations', icon: FileSpreadsheet },
      { id: 'nexora_invoices', label: 'Invoices', icon: Receipt },
      { id: 'nexora_notifications', label: 'Notifications', icon: Bell },
      { id: 'nexora_reports', label: 'Reports & Analytics', icon: BarChart3 },
    ],
  },
  {
    title: 'Administration',
    items: [
      { id: 'nexora_settings', label: 'Nexora Labs Settings', icon: Settings },
      { id: 'nexora_profile', label: 'My Profile', icon: UserCog },
    ],
  },
];

const MODULE_DESCRIPTIONS: Record<
  Exclude<NexoraNavSection, 'nexora_overview' | 'nexora_settings' | 'nexora_profile'>,
  {
    title: string;
    subtitle: string;
    capabilities: string[];
    expectedColumns: string[];
  }
> = {
  nexora_clients: {
    title: 'Client Management',
    subtitle:
      'Dedicated directory for Nexora Labs client organizations, primary contacts, and account statuses.',
    capabilities: [
      'Client organization profiles synced strictly from the Nexora Labs backend',
      'Contact records and active engagement links scoped to Nexora Labs',
      'Read/write actions gated by server-side administrator verification',
    ],
    expectedColumns: ['Client Name', 'Primary Contact', 'Status', 'Active Engagements'],
  },
  nexora_enquiries: {
    title: 'Enquiry Management',
    subtitle:
      'Incoming business enquiries, project scoping leads, and consultation requests submitted on Nexora Labs.',
    capabilities: [
      'Real-time enquiry inbox backed exclusively by Nexora Labs database records',
      'Enquiry qualification and status workflow',
      'Zero shared writes with DHub Studios personal project tables',
    ],
    expectedColumns: ['Sender / Lead', 'Subject', 'Submitted Date', 'Workflow Status'],
  },
  nexora_projects: {
    title: 'Project Management',
    subtitle:
      'Client delivery projects managed inside Nexora Labs — kept separate from your DHub Studios projects.',
    capabilities: [
      'Independent Nexora Labs client delivery tracking',
      'Milestone and deliverable visibility per client account',
      'Isolated from DHub Studios Firestore project records',
    ],
    expectedColumns: ['Project', 'Client', 'Delivery Stage', 'Target Timeline'],
  },
  nexora_quotations: {
    title: 'Quotations',
    subtitle:
      'Client estimates, scope proposals, and quotation approvals governed by the Nexora Labs backend.',
    capabilities: [
      'Quotation ledger populated only from verified Nexora Labs records',
      'Approval and validity tracking without fabricated totals',
      'Server-authorized access before reading financial records',
    ],
    expectedColumns: ['Quote Reference', 'Client', 'Issue Date', 'Approval Status'],
  },
  nexora_invoices: {
    title: 'Invoices',
    subtitle:
      'Nexora Labs billing statements, payment status tracking, and invoice history.',
    capabilities: [
      'Live billing records fetched securely via Nexora Labs APIs in Phase 3',
      'Strict zero-fabrication policy — no sample financial values displayed',
      'Audit-safe read/write separation from DHub Studios',
    ],
    expectedColumns: ['Invoice ID', 'Client', 'Billing Period', 'Payment Status'],
  },
  nexora_notifications: {
    title: 'Notifications',
    subtitle:
      'Operational alerts for Nexora Labs client enquiries, quotation approvals, and invoice events.',
    capabilities: [
      'Scoped Nexora Labs administrative notification stream',
      'Separated from DHub Studios project deadline alerts',
    ],
    expectedColumns: ['Alert Type', 'Event Summary', 'Timestamp', 'State'],
  },
  nexora_reports: {
    title: 'Reports & Analytics',
    subtitle:
      'Nexora Labs client pipeline, enquiry conversion, and billing analytics derived strictly from live backend records.',
    capabilities: [
      'Metrics remain disconnected until Nexora Labs backend integration is approved',
      'Zero placeholder charts with invented revenue or client numbers',
    ],
    expectedColumns: ['Report Metric', 'Source Collection', 'Period', 'Value'],
  },
};

export const NexoraLabsWorkspace: React.FC<NexoraLabsWorkspaceProps> = ({
  user,
  accessStatus,
  onBackToDHub,
  onSignOut,
}) => {
  const [activeSection, setActiveSection] =
    useState<NexoraNavSection>('nexora_overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSelectSection = (section: NexoraNavSection) => {
    setActiveSection(section);
    setMobileMenuOpen(false);
  };

  const renderPhase1Banner = () => (
    <div className="bg-slate-900 text-slate-100 border border-slate-800 rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
          <Lock className="w-4 h-4" />
        </div>
        <div>
          <p className="text-sm font-semibold text-white">
            Phase 1 Isolated Interface — Live Backend Not Yet Connected
          </p>
          <p className="text-xs text-slate-300 mt-1 max-w-2xl">
            This Nexora Labs workspace is running independently inside DHub Studios with server-verified admin authorization. No live Nexora Labs database calls or fabricated business records are active yet.
          </p>
        </div>
      </div>
      <span className="text-[11px] font-mono uppercase tracking-wider px-2.5 py-1 rounded-md bg-cyan-500/15 text-cyan-300 border border-cyan-400/30 shrink-0 self-start md:self-center">
        Isolated · Phase 1
      </span>
    </div>
  );

  const renderMainView = () => {
    if (activeSection === 'nexora_overview') {
      const moduleCards: {
        id: NexoraNavSection;
        label: string;
        icon: React.ComponentType<{ className?: string }>;
        hint: string;
      }[] = [
        {
          id: 'nexora_clients',
          label: 'Clients',
          icon: Users,
          hint: 'Awaiting Nexora Labs backend',
        },
        {
          id: 'nexora_enquiries',
          label: 'Enquiries',
          icon: MessageSquareText,
          hint: 'Awaiting Nexora Labs backend',
        },
        {
          id: 'nexora_projects',
          label: 'Client Projects',
          icon: FolderKanban,
          hint: 'Awaiting Nexora Labs backend',
        },
        {
          id: 'nexora_quotations',
          label: 'Quotations',
          icon: FileSpreadsheet,
          hint: 'Awaiting Nexora Labs backend',
        },
        {
          id: 'nexora_invoices',
          label: 'Invoices',
          icon: Receipt,
          hint: 'Awaiting Nexora Labs backend',
        },
        {
          id: 'nexora_reports',
          label: 'Analytics',
          icon: BarChart3,
          hint: 'Awaiting Nexora Labs backend',
        },
      ];

      return (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                Nexora Labs — Dashboard Overview
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Dedicated administrative control surface for Nexora Labs, isolated from your DHub Studios database.
              </p>
            </div>
            <button
              type="button"
              onClick={onBackToDHub}
              className="inline-flex items-center gap-1.5 px-3.5 min-h-[40px] text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to DHub Studios
            </button>
          </div>

          {renderPhase1Banner()}

          {/* Unconnected Placeholder KPI Grid (No Fake Figures) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {moduleCards.map((card) => {
              const Icon = card.icon;
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleSelectSection(card.id)}
                  className="text-left bg-white border border-slate-200 hover:border-cyan-500/60 rounded-xl p-5 shadow-xs transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-600 uppercase tracking-wider">
                      {card.label}
                    </span>
                    <Icon className="w-4 h-4 text-cyan-700" />
                  </div>
                  <p className="mt-3 text-xl font-bold font-mono text-slate-400">
                    —
                  </p>
                  <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
                </button>
              );
            })}
          </div>

          {/* Isolation & Safeguard Status */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-cyan-700" />
              <h2 className="text-base font-semibold text-slate-900">
                Architecture &amp; Isolation Checklist
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">
                  Separate Database Boundary
                </p>
                <p className="text-slate-600 mt-1">
                  DHub Studios Firestore data remains untouched. Nexora Labs retains its own independent database and backend endpoints.
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">
                  Server-Verified Admin Gate
                </p>
                <p className="text-slate-600 mt-1">
                  Verified administrator session: <span className="font-mono">{accessStatus.adminEmail}</span>. Standard DHub users cannot open this workspace.
                </p>
              </div>
            </div>
          </section>
        </div>
      );
    }

    if (activeSection === 'nexora_settings') {
      return (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Nexora Labs Settings
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Workspace integration readiness and connection safeguards for Nexora Labs.
            </p>
          </div>

          {renderPhase1Banner()}

          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Connection Readiness (Phase 3 Pending Approval)
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500 font-medium">Connection State</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  {accessStatus.connectionConfigured
                    ? 'Connected via Server API Proxy'
                    : 'Not Connected (Phase 1 Dashboard Only)'}
                </dd>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500 font-medium">Database Isolation</dt>
                <dd className="mt-1 font-semibold text-emerald-700">
                  Enforced — Separate Backend Required
                </dd>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500 font-medium">Authorized Admin</dt>
                <dd className="mt-1 font-mono text-slate-900">
                  {accessStatus.adminEmail}
                </dd>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500 font-medium">Deployment Guard</dt>
                <dd className="mt-1 font-semibold text-slate-900">
                  Development Environment Only
                </dd>
              </div>
            </dl>
          </section>
        </div>
      );
    }

    if (activeSection === 'nexora_profile') {
      return (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              My Profile — Nexora Labs Admin
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Authenticated administrator identity verified across DHub Studios and Nexora Labs Admin Access.
            </p>
          </div>

          <section className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-slate-900 text-cyan-300 flex items-center justify-center font-bold text-base shrink-0">
                {(user.displayName || user.email || 'A').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="text-base font-bold text-slate-900 truncate">
                  {user.displayName || 'Primary Administrator'}
                </p>
                <p className="text-xs text-slate-500 truncate">{user.email}</p>
              </div>
            </div>

            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-slate-200 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500">Admin UID</dt>
                <dd className="mt-1 font-mono text-slate-900 truncate">
                  {accessStatus.adminUid}
                </dd>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <dt className="text-slate-500">Verification Status</dt>
                <dd className="mt-1 font-semibold text-emerald-700 inline-flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Server-Verified Primary Admin
                </dd>
              </div>
            </dl>
          </section>
        </div>
      );
    }

    const spec = MODULE_DESCRIPTIONS[activeSection];

    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            {spec.title}
          </h1>
          <p className="text-sm text-slate-600 mt-1">{spec.subtitle}</p>
        </div>

        {renderPhase1Banner()}

        {/* Unconnected Structured Placeholder Surface */}
        <section className="bg-white border border-slate-200 rounded-xl shadow-xs overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2 bg-slate-50/70">
            <h2 className="text-sm font-semibold text-slate-900">
              {spec.title} — Live Records
            </h2>
            <span className="text-xs font-mono text-slate-500">
              0 records (Backend not connected)
            </span>
          </div>

          <div className="overflow-x-auto border-b border-slate-200">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider bg-slate-50">
                  {spec.expectedColumns.map((col) => (
                    <th key={col} className="py-3 px-5">
                      {col}
                    </th>
                  ))}
                </tr>
              </thead>
            </table>
          </div>

          <div className="p-8 sm:p-10 text-center space-y-3">
            <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">
              {spec.title} Placeholder (Phase 1)
            </p>
            <p className="text-xs text-slate-600 max-w-lg mx-auto">
              Live Nexora Labs API integration is intentionally paused until Phase 2 inspection and Phase 3 connection approval. No synthetic records are displayed here.
            </p>
            <ul className="max-w-md mx-auto pt-2 text-left space-y-1.5 text-xs text-slate-600">
              {spec.capabilities.map((cap) => (
                <li key={cap} className="flex items-start gap-2">
                  <span className="text-cyan-600 font-bold">·</span>
                  <span>{cap}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </div>
    );
  };

  const renderSidebarBody = (collapsed: boolean) => (
    <div className="flex flex-col h-full bg-slate-950 text-slate-100 border-r border-slate-800">
      {/* Nexora Labs Brand Header */}
      <div
        className={`h-14 border-b border-slate-800 flex items-center shrink-0 ${
          collapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        {!collapsed && (
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 flex items-center justify-center shrink-0">
              <Building2 className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold tracking-wide text-white truncate">
                NEXORA LABS
              </p>
              <p className="text-[11px] text-cyan-300/90 truncate">
                Admin Workspace
              </p>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
        >
          {collapsed ? (
            <ChevronRight className="w-4 h-4" />
          ) : (
            <ChevronLeft className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Back to DHub Studios Button */}
      <div className="p-2.5 border-b border-slate-800 shrink-0">
        <button
          type="button"
          onClick={onBackToDHub}
          title="Back to DHub Studios Dashboard"
          className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 transition-colors cursor-pointer ${
            collapsed ? 'justify-center' : ''
          }`}
        >
          <ArrowLeft className="w-4 h-4 shrink-0" />
          {!collapsed && (
            <span className="truncate">Back to DHub Studios</span>
          )}
        </button>
      </div>

      {/* Nexora Navigation */}
      <nav
        aria-label="Nexora Labs admin navigation"
        className="flex-1 overflow-y-auto p-2.5 space-y-5"
      >
        {NEXORA_NAV_GROUPS.map((group) => (
          <div key={group.title} className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                {group.title}
              </p>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    onClick={() => handleSelectSection(item.id)}
                    className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg transition-colors cursor-pointer ${
                      collapsed ? 'justify-center' : ''
                    } ${
                      isActive
                        ? 'bg-cyan-500/15 text-cyan-300 font-semibold'
                        : 'text-slate-300 hover:bg-slate-900 hover:text-white font-medium'
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-cyan-300' : 'text-slate-400'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Admin Footer */}
      <div className="p-3 border-t border-slate-800 flex items-center justify-between gap-2 shrink-0">
        {!collapsed && (
          <button
            type="button"
            onClick={() => handleSelectSection('nexora_profile')}
            className="flex-1 min-w-0 text-left px-2 py-1 rounded-lg hover:bg-slate-900 transition-colors cursor-pointer"
          >
            <p className="text-xs font-semibold text-white truncate">
              {user.displayName || 'Nexora Admin'}
            </p>
            <p className="text-[11px] text-cyan-300 truncate">
              Verified Admin
            </p>
          </button>
        )}
        <button
          type="button"
          onClick={() => void onSignOut()}
          title="Logout"
          aria-label="Logout"
          className="p-2 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer shrink-0 mx-auto"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 flex">
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-64'
        }`}
      >
        {renderSidebarBody(sidebarCollapsed)}
      </aside>

      {/* Main Nexora Workspace Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open Nexora Labs menu"
              className="lg:hidden min-w-[40px] min-h-[40px] inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-cyan-700 shrink-0" />
              <span className="text-sm font-bold text-slate-900 truncate">
                Nexora Labs Admin Workspace
              </span>
              <span className="hidden sm:inline text-xs font-mono text-slate-400">
                / Isolated Mode
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onBackToDHub}
            className="inline-flex items-center gap-1.5 px-3 min-h-[36px] text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">DHub Studios</span>
            <span className="sm:hidden">DHub</span>
          </button>
        </header>

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto">
          {renderMainView()}
        </main>

        <FooterCopyright variant="workspace" />
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex bg-slate-950/60 backdrop-blur-[1px]"
          role="dialog"
          aria-modal="true"
          aria-label="Nexora Labs mobile navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-72 max-w-[85vw] h-full flex flex-col bg-slate-950"
          >
            <div className="flex items-center justify-end p-2 border-b border-slate-800">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close Nexora Labs menu"
                className="p-2 text-slate-400 hover:text-white rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">{renderSidebarBody(false)}</div>
          </div>
        </div>
      )}
    </div>
  );
};
