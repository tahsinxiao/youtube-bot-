"use client";

/* Dynamic YouTube thumbnails are rendered directly because their remote hosts vary by API response. */
/* eslint-disable @next/next/no-img-element */

import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  BarChart3,
  BookOpenCheck,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  CircleGauge,
  Clock3,
  CloudDownload,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  Filter,
  Globe2,
  KeyRound,
  LayoutDashboard,
  ListChecks,
  LoaderCircle,
  Menu,
  MessageSquareText,
  MoreHorizontal,
  Network,
  PanelLeftClose,
  Play,
  Plus,
  RefreshCw,
  RotateCw,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
  Video,
  WandSparkles,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import {
  analyticsSeries,
  defaultActivities,
  defaultProxies,
  defaultRotationSettings,
  defaultWorkflows,
  demoChannel,
  demoVideos,
} from "@/lib/data";
import { formatNumber, parseProxyList, pickNextProxy, relativeTime, serializeProxy } from "@/lib/proxy";
import type {
  ActivityItem,
  ChannelData,
  ProxyNode,
  ProxyProtocol,
  RotationSettings,
  VideoData,
  ViewName,
  Workflow,
} from "@/lib/types";

const NAV_ITEMS: Array<{ id: ViewName; label: string; icon: typeof LayoutDashboard }> = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "content", label: "Content", icon: Video },
  { id: "proxies", label: "Proxy network", icon: Network },
  { id: "workflows", label: "Workflows", icon: WandSparkles },
  { id: "activity", label: "Activity", icon: Activity },
];

const PAGE_META: Record<ViewName, { eyebrow: string; title: string; description: string }> = {
  overview: {
    eyebrow: "Wednesday, August 19",
    title: "Your channel, in focus.",
    description: "One calm view of performance, publishing, and infrastructure health.",
  },
  content: {
    eyebrow: "CONTENT LIBRARY",
    title: "Make every upload count.",
    description: "Review performance and publishing readiness without jumping between tabs.",
  },
  proxies: {
    eyebrow: "NETWORK CONTROL",
    title: "Reliable routes. Clear rules.",
    description: "Manage authorized proxy gateways, health policy, and rotation from one place.",
  },
  workflows: {
    eyebrow: "RESPONSIBLE AUTOMATION",
    title: "Automate the checklist, not the audience.",
    description: "Run repeatable quality and moderation workflows that keep people in control.",
  },
  activity: {
    eyebrow: "AUDIT TRAIL",
    title: "Everything that changed.",
    description: "A readable history of channel syncs, gateway checks, and workspace actions.",
  },
  settings: {
    eyebrow: "WORKSPACE",
    title: "Set your operating defaults.",
    description: "Configure data, privacy, and notification preferences for this browser.",
  },
};

const COUNTRY_OPTIONS = [
  { code: "US", name: "United States", city: "Ashburn" },
  { code: "CA", name: "Canada", city: "Toronto" },
  { code: "GB", name: "United Kingdom", city: "London" },
  { code: "DE", name: "Germany", city: "Frankfurt" },
  { code: "NL", name: "Netherlands", city: "Amsterdam" },
  { code: "SG", name: "Singapore", city: "Singapore" },
  { code: "JP", name: "Japan", city: "Tokyo" },
  { code: "AU", name: "Australia", city: "Sydney" },
];

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function safeParse<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function countryFlag(code: string) {
  return code
    .toUpperCase()
    .replace(/./g, (character) => String.fromCodePoint(127397 + character.charCodeAt(0)));
}

function initials(value: string) {
  return value
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

export function DashboardShell() {
  const [view, setView] = useState<ViewName>("overview");
  const [mobileNav, setMobileNav] = useState(false);
  const [proxies, setProxies] = useState<ProxyNode[]>(defaultProxies);
  const [rotation, setRotation] = useState<RotationSettings>(defaultRotationSettings);
  const [channel, setChannel] = useState<ChannelData>(demoChannel);
  const [videos, setVideos] = useState<VideoData[]>(demoVideos);
  const [activities, setActivities] = useState<ActivityItem[]>(defaultActivities);
  const [workflows, setWorkflows] = useState<Workflow[]>(defaultWorkflows);
  const [storageReady, setStorageReady] = useState(false);
  const [proxyDialog, setProxyDialog] = useState<ProxyNode | "new" | null>(null);
  const [importDialog, setImportDialog] = useState(false);
  const [connectDialog, setConnectDialog] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: "success" | "warning" } | null>(null);
  const [routeCursor, setRouteCursor] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      setProxies(safeParse("tubeops.proxies", defaultProxies));
      setRotation(safeParse("tubeops.rotation", defaultRotationSettings));
      setChannel(safeParse("tubeops.channel", demoChannel));
      setVideos(safeParse("tubeops.videos", demoVideos));
      setActivities(safeParse("tubeops.activities", defaultActivities));
      setWorkflows(safeParse("tubeops.workflows", defaultWorkflows));
      setStorageReady(true);
    });
    return () => window.cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    const persistable = proxies.map((proxy) => {
      const copy = { ...proxy };
      delete copy.password;
      return copy;
    });
    window.localStorage.setItem("tubeops.proxies", JSON.stringify(persistable));
    window.localStorage.setItem("tubeops.rotation", JSON.stringify(rotation));
    window.localStorage.setItem("tubeops.channel", JSON.stringify(channel));
    window.localStorage.setItem("tubeops.videos", JSON.stringify(videos));
    window.localStorage.setItem("tubeops.activities", JSON.stringify(activities.slice(0, 100)));
    window.localStorage.setItem("tubeops.workflows", JSON.stringify(workflows));
  }, [storageReady, proxies, rotation, channel, videos, activities, workflows]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function navigate(next: ViewName) {
    setView(next);
    setMobileNav(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addActivity(item: Omit<ActivityItem, "id" | "timestamp">) {
    setActivities((current) => [
      { ...item, id: uid("act"), timestamp: new Date().toISOString() },
      ...current,
    ]);
  }

  function notify(message: string, tone: "success" | "warning" = "success") {
    setToast({ message, tone });
  }

  function saveProxy(proxy: ProxyNode) {
    setProxies((current) => {
      const exists = current.some((item) => item.id === proxy.id);
      return exists ? current.map((item) => (item.id === proxy.id ? proxy : item)) : [proxy, ...current];
    });
    addActivity({
      type: "proxy",
      title: proxyDialog === "new" ? "Proxy gateway added" : "Proxy gateway updated",
      detail: `${proxy.name} · ${proxy.protocol.toUpperCase()} · ${proxy.host}:${proxy.port}`,
      tone: "success",
    });
    setProxyDialog(null);
    notify(proxyDialog === "new" ? "Gateway added to the fleet." : "Gateway settings saved.");
  }

  function removeProxy(proxy: ProxyNode) {
    if (!window.confirm(`Remove ${proxy.name} from this workspace?`)) return;
    setProxies((current) => current.filter((item) => item.id !== proxy.id));
    addActivity({
      type: "proxy",
      title: "Proxy gateway removed",
      detail: `${proxy.name} was removed from the local fleet.`,
      tone: "warning",
    });
    notify("Gateway removed.", "warning");
  }

  async function checkProxy(proxy: ProxyNode) {
    setProxies((current) => current.map((item) => (item.id === proxy.id ? { ...item, status: "checking" } : item)));
    try {
      const response = await fetch("/api/proxy-check", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ host: proxy.host, port: proxy.port, protocol: proxy.protocol }),
      });
      const result = (await response.json()) as {
        error?: string;
        reachable?: boolean | null;
        latency?: number;
        message?: string;
      };
      if (!response.ok) throw new Error(result.error || "Gateway validation failed.");

      if (result.reachable === null) {
        setProxies((current) => current.map((item) => (item.id === proxy.id ? { ...item, status: proxy.status } : item)));
        notify(result.message || "Configuration is valid; live checks are not configured.", "warning");
        return;
      }

      const nextStatus = result.reachable ? (result.latency && result.latency > 800 ? "degraded" : "healthy") : "offline";
      setProxies((current) =>
        current.map((item) =>
          item.id === proxy.id
            ? {
                ...item,
                status: nextStatus,
                latency: result.reachable ? result.latency ?? null : null,
                lastChecked: new Date().toISOString(),
              }
            : item,
        ),
      );
      addActivity({
        type: "proxy",
        title: result.reachable ? "Gateway check passed" : "Gateway check failed",
        detail: result.reachable
          ? `${proxy.name} accepted a connection in ${result.latency}ms.`
          : `${proxy.name}: ${result.message || "No connection"}`,
        tone: result.reachable ? "success" : "warning",
      });
      notify(result.reachable ? `${proxy.name} is reachable.` : `${proxy.name} could not be reached.`, result.reachable ? "success" : "warning");
    } catch (error) {
      setProxies((current) => current.map((item) => (item.id === proxy.id ? { ...item, status: proxy.status } : item)));
      notify(error instanceof Error ? error.message : "Gateway check failed.", "warning");
    }
  }

  function importProxies(items: ProxyNode[]) {
    setProxies((current) => [...items, ...current]);
    addActivity({
      type: "proxy",
      title: "Proxy list imported",
      detail: `${items.length} gateway${items.length === 1 ? "" : "s"} added in unchecked state.`,
      tone: "success",
    });
    setImportDialog(false);
    notify(`${items.length} gateway${items.length === 1 ? "" : "s"} imported.`);
  }

  function exportProxies() {
    const body = [
      "# TubeOps proxy export — credentials excluded",
      ...proxies.map((proxy) => serializeProxy(proxy, false)),
    ].join("\n");
    const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `tubeops-proxies-${new Date().toISOString().slice(0, 10)}.txt`;
    anchor.click();
    URL.revokeObjectURL(url);
    notify("Proxy list exported without credentials.");
  }

  function previewRoute() {
    const selected = pickNextProxy(proxies, rotation, routeCursor);
    setRouteCursor((current) => current + 1);
    if (!selected) {
      notify("No route currently meets this policy.", "warning");
      return;
    }
    addActivity({
      type: "proxy",
      title: "Rotation route previewed",
      detail: `${selected.name} selected by ${rotation.strategy.replace("-", " ")} policy. No request was sent.`,
      tone: "neutral",
    });
    notify(`Next route: ${selected.name} (${selected.city})`);
  }

  function runWorkflow(workflow: Workflow) {
    if (!workflow.enabled) {
      notify("Enable this workflow before running it.", "warning");
      return;
    }
    setWorkflows((current) =>
      current.map((item) => (item.id === workflow.id ? { ...item, lastRun: "Just now", status: "Ready" } : item)),
    );
    addActivity({
      type: "workflow",
      title: `${workflow.title} completed`,
      detail: "A new review checklist is ready. No audience actions were performed.",
      tone: "success",
    });
    notify(`${workflow.title} checklist is ready.`);
  }

  function toggleWorkflow(workflow: Workflow) {
    setWorkflows((current) =>
      current.map((item) =>
        item.id === workflow.id
          ? { ...item, enabled: !item.enabled, status: !item.enabled ? "Ready" : "Paused" }
          : item,
      ),
    );
  }

  function resetWorkspace() {
    if (!window.confirm("Reset all browser-local TubeOps data to the demo workspace?")) return;
    setProxies(defaultProxies);
    setRotation(defaultRotationSettings);
    setChannel(demoChannel);
    setVideos(demoVideos);
    setActivities(defaultActivities);
    setWorkflows(defaultWorkflows);
    notify("Workspace reset to demo data.", "warning");
  }

  const meta = PAGE_META[view];

  return (
    <div className="app-shell">
      <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
        <div className="sidebar-top">
          <button className="brand" onClick={() => navigate("overview")} aria-label="TubeOps home">
            <span className="brand-mark"><Play size={15} fill="currentColor" /></span>
            <span>Tube<span>Ops</span></span>
          </button>
          <button className="icon-button mobile-close" onClick={() => setMobileNav(false)} aria-label="Close navigation">
            <PanelLeftClose size={19} />
          </button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">{initials(channel.title)}</div>
          <div>
            <strong>{channel.title}</strong>
            <span>{channel.isDemo ? "Demo workspace" : channel.handle}</span>
          </div>
          <ChevronDown size={15} />
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          <span className="nav-label">WORKSPACE</span>
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => navigate(item.id)}>
                <Icon size={18} strokeWidth={1.8} />
                <span>{item.label}</span>
                {item.id === "proxies" && <small>{proxies.filter((proxy) => proxy.status === "healthy").length}</small>}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-spacer" />
        <button className={`sidebar-settings ${view === "settings" ? "active" : ""}`} onClick={() => navigate("settings")}>
          <Settings size={18} />
          Settings
        </button>
        <div className="sidebar-note">
          <div className="sidebar-note-icon"><ShieldCheck size={18} /></div>
          <strong>Built for responsible growth</strong>
          <p>Quality workflows and public analytics only. No artificial engagement.</p>
        </div>
        <div className="user-row">
          <div className="user-avatar">TO</div>
          <div><strong>Workspace owner</strong><span>Browser-local mode</span></div>
          <MoreHorizontal size={18} />
        </div>
      </aside>

      {mobileNav && <button className="mobile-scrim" onClick={() => setMobileNav(false)} aria-label="Close navigation" />}

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button menu-button" onClick={() => setMobileNav(true)} aria-label="Open navigation">
            <Menu size={21} />
          </button>
          <div className="topbar-status">
            <span className="live-dot" />
            <span>{channel.isDemo ? "Demo data" : `Synced ${relativeTime(channel.fetchedAt ?? null)}`}</span>
          </div>
          <div className="topbar-actions">
            <button className="quiet-button header-help"><BookOpenCheck size={17} /> Deployment guide</button>
            <button className="primary-button" onClick={() => setConnectDialog(true)}>
              <RefreshCw size={16} /> {channel.isDemo ? "Connect channel" : "Sync channel"}
            </button>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">{meta.eyebrow}</span>
              <h1>{meta.title}</h1>
              <p>{meta.description}</p>
            </div>
            {view === "proxies" && (
              <div className="heading-actions">
                <button className="quiet-button" onClick={() => setImportDialog(true)}><Upload size={16} /> Import</button>
                <button className="primary-button" onClick={() => setProxyDialog("new")}><Plus size={17} /> Add gateway</button>
              </div>
            )}
          </div>

          {view === "overview" && (
            <OverviewView channel={channel} videos={videos} proxies={proxies} onNavigate={navigate} onConnect={() => setConnectDialog(true)} />
          )}
          {view === "content" && <ContentView videos={videos} channel={channel} />}
          {view === "proxies" && (
            <ProxiesView
              proxies={proxies}
              rotation={rotation}
              onRotationChange={setRotation}
              onAdd={() => setProxyDialog("new")}
              onEdit={setProxyDialog}
              onRemove={removeProxy}
              onCheck={checkProxy}
              onImport={() => setImportDialog(true)}
              onExport={exportProxies}
              onPreviewRoute={previewRoute}
            />
          )}
          {view === "workflows" && (
            <WorkflowsView workflows={workflows} onRun={runWorkflow} onToggle={toggleWorkflow} />
          )}
          {view === "activity" && <ActivityView activities={activities} />}
          {view === "settings" && (
            <SettingsView channel={channel} onConnect={() => setConnectDialog(true)} onReset={resetWorkspace} />
          )}
        </div>
      </main>

      {proxyDialog && (
        <ProxyEditor
          initial={proxyDialog === "new" ? null : proxyDialog}
          onClose={() => setProxyDialog(null)}
          onSave={saveProxy}
        />
      )}
      {importDialog && <ImportProxyDialog onClose={() => setImportDialog(false)} onImport={importProxies} />}
      {connectDialog && (
        <ConnectChannelDialog
          current={channel}
          onClose={() => setConnectDialog(false)}
          onConnected={(nextChannel, nextVideos) => {
            setChannel(nextChannel);
            setVideos(nextVideos);
            addActivity({
              type: "channel",
              title: "Channel connected",
              detail: `${nextChannel.title} public statistics were synced with YouTube Data API.`,
              tone: "success",
            });
            setConnectDialog(false);
            notify(`${nextChannel.title} is connected.`);
          }}
        />
      )}

      {toast && (
        <div className={`toast toast-${toast.tone}`} role="status">
          {toast.tone === "success" ? <CheckCircle2 size={18} /> : <AlertTriangle size={18} />}
          <span>{toast.message}</span>
          <button onClick={() => setToast(null)} aria-label="Dismiss"><X size={16} /></button>
        </div>
      )}
    </div>
  );
}

function OverviewView({
  channel,
  videos,
  proxies,
  onNavigate,
  onConnect,
}: {
  channel: ChannelData;
  videos: VideoData[];
  proxies: ProxyNode[];
  onNavigate: (view: ViewName) => void;
  onConnect: () => void;
}) {
  const healthy = proxies.filter((proxy) => proxy.status === "healthy").length;
  const averageLatency = Math.round(
    proxies.filter((proxy) => proxy.latency).reduce((sum, proxy) => sum + (proxy.latency ?? 0), 0) /
      Math.max(1, proxies.filter((proxy) => proxy.latency).length),
  );
  const published = videos.filter((video) => video.status === "Published");
  const totalLikes = published.reduce((sum, video) => sum + video.likes, 0);
  const totalViews = published.reduce((sum, video) => sum + video.views, 0);
  const engagement = totalViews ? (totalLikes / totalViews) * 100 : 0;
  const chartSeries = channel.isDemo
    ? analyticsSeries
    : published
        .slice(0, 8)
        .reverse()
        .map((video) => ({
          label: new Date(video.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          value: video.views,
        }));
  const chartTotal = chartSeries.reduce((sum, point) => sum + point.value, 0);

  return (
    <>
      {channel.isDemo && (
        <div className="demo-banner">
          <div><Sparkles size={19} /><span><strong>You&apos;re viewing a polished demo.</strong> Connect a public channel ID to replace it with live YouTube data.</span></div>
          <button onClick={onConnect}>Connect now <ArrowUpRight size={15} /></button>
        </div>
      )}

      <section className="metric-grid" aria-label="Channel summary">
        <MetricCard label="Total subscribers" value={formatNumber(channel.subscribers)} change="4.8%" positive icon={<Zap size={18} />} />
        <MetricCard label="Lifetime views" value={formatNumber(channel.views)} change="8.2%" positive icon={<Eye size={18} />} />
        <MetricCard label="Recent engagement" value={`${engagement.toFixed(1)}%`} change="0.6%" positive icon={<MessageSquareText size={18} />} />
        <MetricCard label="Proxy health" value={`${healthy}/${proxies.length}`} change={`${averageLatency}ms avg`} icon={<Network size={18} />} />
      </section>

      <section className="overview-grid">
        <div className="panel analytics-panel">
          <div className="panel-heading">
            <div><span className="panel-kicker">PERFORMANCE</span><h2>{channel.isDemo ? "Daily views" : "Recent upload views"}</h2></div>
            <div className="chart-summary"><strong>{channel.isDemo ? "49.2K" : formatNumber(chartTotal)}</strong><span>{channel.isDemo ? <><ArrowUpRight size={14} /> 18.4%</> : `${chartSeries.length} uploads`}</span></div>
            <button className="select-button">{channel.isDemo ? "Last 14 days" : "Latest uploads"} <ChevronDown size={15} /></button>
          </div>
          {chartSeries.length ? (
            <>
              <LineChart data={chartSeries} />
              <div className="chart-footer"><span>{chartSeries[0]?.label}</span><span>{chartSeries[Math.floor((chartSeries.length - 1) / 3)]?.label}</span><span>{chartSeries[Math.floor(((chartSeries.length - 1) * 2) / 3)]?.label}</span><span>{chartSeries.at(-1)?.label}</span></div>
            </>
          ) : <EmptyState icon={<BarChart3 size={23} />} title="No public uploads found" detail="The channel is connected, but no upload statistics are available yet." />}
        </div>

        <div className="panel health-panel">
          <div className="panel-heading">
            <div><span className="panel-kicker">INFRASTRUCTURE</span><h2>Network health</h2></div>
            <button className="icon-button" onClick={() => onNavigate("proxies")} aria-label="Open proxy network"><ArrowUpRight size={18} /></button>
          </div>
          <div className="health-score-row">
            <HealthRing value={Math.round((healthy / Math.max(1, proxies.length)) * 100)} />
            <div><strong>{healthy === proxies.length ? "All clear" : "Stable with exceptions"}</strong><p>{healthy} healthy, {proxies.filter((item) => item.status === "degraded").length} degraded, {proxies.filter((item) => item.status === "offline").length} offline.</p></div>
          </div>
          <div className="mini-stat-grid">
            <div><span>Avg. latency</span><strong>{averageLatency} ms</strong></div>
            <div><span>Active routes</span><strong>{proxies.reduce((sum, item) => sum + item.activeSessions, 0)}</strong></div>
          </div>
          <button className="full-link-button" onClick={() => onNavigate("proxies")}>Manage proxy network <ArrowUpRight size={16} /></button>
        </div>
      </section>

      <section className="lower-grid">
        <div className="panel content-panel">
          <div className="panel-heading">
            <div><span className="panel-kicker">LATEST UPLOADS</span><h2>Content pulse</h2></div>
            <button className="text-button" onClick={() => onNavigate("content")}>View all <ArrowUpRight size={15} /></button>
          </div>
          <div className="content-list">
            {videos.slice(0, 3).map((video, index) => <CompactVideoRow key={video.id} video={video} index={index} />)}
          </div>
        </div>

        <div className="panel next-panel">
          <div className="panel-heading"><div><span className="panel-kicker">NEXT UP</span><h2>Publishing radar</h2></div><Clock3 size={19} /></div>
          <div className="next-date"><span>AUG</span><strong>22</strong></div>
          <h3>{videos.find((video) => video.status === "Scheduled")?.title || "No upload scheduled"}</h3>
          <div className="readiness"><span><CheckCircle2 size={15} /> 4 of 5 checks ready</span><strong>80%</strong></div>
          <div className="progress-track"><span style={{ width: "80%" }} /></div>
          <button className="full-link-button" onClick={() => onNavigate("workflows")}>Open publish checklist <ArrowUpRight size={16} /></button>
        </div>
      </section>
    </>
  );
}

function MetricCard({ label, value, change, positive, icon }: { label: string; value: string; change: string; positive?: boolean; icon: ReactNode }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span>{label}</span><div className="metric-icon">{icon}</div></div>
      <strong>{value}</strong>
      <div className={`metric-change ${positive ? "positive" : "neutral"}`}>
        {positive ? <ArrowUpRight size={14} /> : <CircleGauge size={14} />} {change}
        <span>{positive ? "vs previous period" : "across available gateways"}</span>
      </div>
    </article>
  );
}

function LineChart({ data }: { data: Array<{ label: string; value: number }> }) {
  const width = 720;
  const height = 235;
  const padding = 18;
  const rawMax = Math.max(...data.map((point) => point.value));
  const rawMin = Math.min(...data.map((point) => point.value));
  const max = rawMax * 1.08 || 1;
  const min = rawMin === rawMax ? 0 : rawMin * 0.78;
  const points = data.map((point, index) => {
    const x = padding + (index / Math.max(1, data.length - 1)) * (width - padding * 2);
    const y = height - padding - ((point.value - min) / Math.max(1, max - min)) * (height - padding * 2);
    return { x, y };
  });
  const path = points.map((point, index) => `${index === 0 ? "M" : "L"} ${point.x} ${point.y}`).join(" ");
  const area = `${path} L ${points.at(-1)?.x} ${height - padding} L ${points[0].x} ${height - padding} Z`;

  return (
    <div className="line-chart" aria-label={`Views across ${data.length} data points`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img">
        {[0.2, 0.45, 0.7, 0.95].map((position) => (
          <line key={position} x1="0" x2={width} y1={height * position} y2={height * position} className="chart-grid-line" />
        ))}
        <path d={area} className="chart-area" />
        <path d={path} className="chart-line" />
        {points.map((point, index) => (
          <circle key={`${data[index].label}-${index}`} cx={point.x} cy={point.y} r={index === points.length - 1 ? 5 : 2.5} className={index === points.length - 1 ? "chart-point active" : "chart-point"} />
        ))}
      </svg>
    </div>
  );
}

function HealthRing({ value }: { value: number }) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="health-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} className="ring-track" />
        <circle cx="50" cy="50" r={radius} className="ring-value" strokeDasharray={circumference} strokeDashoffset={circumference - (value / 100) * circumference} />
      </svg>
      <div><strong>{value}%</strong><span>healthy</span></div>
    </div>
  );
}

function CompactVideoRow({ video, index }: { video: VideoData; index: number }) {
  return (
    <div className="compact-video-row">
      <div className={`video-thumb thumb-${index % 3}`}>
        {video.thumbnail ? <img src={video.thumbnail} alt="" /> : <Play size={18} fill="currentColor" />}
        <span>{video.duration?.replace(/^PT/, "") || "—"}</span>
      </div>
      <div className="video-copy"><strong>{video.title}</strong><span>{new Date(video.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric" })} · {formatNumber(video.views)} views</span></div>
      <div className="score"><strong>{video.score}</strong><span>score</span></div>
    </div>
  );
}

function ContentView({ videos, channel }: { videos: VideoData[]; channel: ChannelData }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"All" | VideoData["status"]>("All");
  const filtered = videos.filter((video) =>
    video.title.toLowerCase().includes(query.toLowerCase()) && (filter === "All" || video.status === filter),
  );

  return (
    <>
      <section className="content-hero panel">
        <div className="channel-identity">
          {channel.thumbnail ? <img src={channel.thumbnail} alt="" /> : <div className="large-avatar">{initials(channel.title)}</div>}
          <div><span>CONNECTED CHANNEL</span><h2>{channel.title}</h2><p>{channel.handle} · {formatNumber(channel.subscribers)} subscribers</p></div>
        </div>
        <div className="content-hero-stat"><span>Published videos</span><strong>{channel.videos}</strong></div>
        <div className="content-hero-stat"><span>Library score</span><strong>86<span>/100</span></strong></div>
        <a className="quiet-button" href={channel.id.startsWith("UC") ? `https://youtube.com/channel/${channel.id}` : "https://studio.youtube.com"} target="_blank" rel="noreferrer">YouTube Studio <ExternalLink size={15} /></a>
      </section>

      <section className="panel table-panel">
        <div className="table-toolbar">
          <div className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search content" aria-label="Search content" /></div>
          <div className="filter-buttons">
            {(["All", "Published", "Scheduled", "Draft"] as const).map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item}</button>)}
          </div>
          <button className="quiet-button"><SlidersHorizontal size={16} /> Columns</button>
        </div>
        <div className="data-table-wrap">
          <table className="data-table content-data-table">
            <thead><tr><th>Video</th><th>Status</th><th>Views</th><th>Engagement</th><th>Quality score</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {filtered.map((video, index) => {
                const engagement = video.views ? ((video.likes + video.comments) / video.views) * 100 : 0;
                return (
                  <tr key={video.id}>
                    <td><div className="table-video"><div className={`mini-thumb thumb-${index % 3}`}>{video.thumbnail ? <img src={video.thumbnail} alt="" /> : <Play size={14} fill="currentColor" />}</div><div><strong>{video.title}</strong><span>{new Date(video.publishedAt).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {video.duration}</span></div></div></td>
                    <td><StatusChip status={video.status.toLowerCase()} label={video.status} /></td>
                    <td><strong className="table-number">{formatNumber(video.views)}</strong></td>
                    <td><strong className="table-number">{video.views ? `${engagement.toFixed(1)}%` : "—"}</strong></td>
                    <td><div className="quality-cell"><strong>{video.score}</strong><div><span style={{ width: `${video.score}%` }} /></div></div></td>
                    <td><button className="icon-button" aria-label={`Actions for ${video.title}`}><MoreHorizontal size={17} /></button></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!filtered.length && <EmptyState icon={<Video size={23} />} title="No content matches" detail="Try another search or publishing status." />}
      </section>
    </>
  );
}

function ProxiesView({
  proxies,
  rotation,
  onRotationChange,
  onAdd,
  onEdit,
  onRemove,
  onCheck,
  onImport,
  onExport,
  onPreviewRoute,
}: {
  proxies: ProxyNode[];
  rotation: RotationSettings;
  onRotationChange: (settings: RotationSettings) => void;
  onAdd: () => void;
  onEdit: (proxy: ProxyNode) => void;
  onRemove: (proxy: ProxyNode) => void;
  onCheck: (proxy: ProxyNode) => void;
  onImport: () => void;
  onExport: () => void;
  onPreviewRoute: () => void;
}) {
  const [tab, setTab] = useState<"fleet" | "rotation">("fleet");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<"all" | ProxyNode["status"]>("all");
  const filtered = proxies.filter((proxy) => {
    const matchesQuery = `${proxy.name} ${proxy.host} ${proxy.city} ${proxy.country} ${proxy.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase());
    return matchesQuery && (status === "all" || proxy.status === status);
  });
  const healthy = proxies.filter((proxy) => proxy.status === "healthy").length;
  const checked = proxies.filter((proxy) => proxy.successRate !== null);
  const success = checked.reduce((sum, proxy) => sum + (proxy.successRate ?? 0), 0) / Math.max(checked.length, 1);
  const averageLatency = Math.round(proxies.reduce((sum, proxy) => sum + (proxy.latency ?? 0), 0) / Math.max(proxies.filter((proxy) => proxy.latency !== null).length, 1));

  return (
    <>
      <section className="proxy-stats">
        <div><span><Network size={17} /> Total gateways</span><strong>{proxies.length}</strong><small>across {new Set(proxies.map((proxy) => proxy.countryCode)).size} regions</small></div>
        <div><span><Wifi size={17} /> Healthy</span><strong>{healthy}</strong><small>{proxies.length ? Math.round((healthy / proxies.length) * 100) : 0}% available</small></div>
        <div><span><Clock3 size={17} /> Avg. gateway latency</span><strong>{averageLatency || "—"}<em>{averageLatency ? " ms" : ""}</em></strong><small>TCP handshake</small></div>
        <div><span><ShieldCheck size={17} /> Historical success</span><strong>{success.toFixed(1)}<em>%</em></strong><small>from saved provider data</small></div>
      </section>

      <div className="section-tabs" role="tablist" aria-label="Proxy network sections">
        <button className={tab === "fleet" ? "active" : ""} onClick={() => setTab("fleet")} role="tab">Gateway fleet <span>{proxies.length}</span></button>
        <button className={tab === "rotation" ? "active" : ""} onClick={() => setTab("rotation")} role="tab">Rotation policy</button>
      </div>

      {tab === "fleet" ? (
        <section className="panel table-panel proxy-table-panel">
          <div className="table-toolbar">
            <div className="search-field"><Search size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search gateways, tags, locations" aria-label="Search proxy gateways" /></div>
            <label className="select-field"><Filter size={15} /><select value={status} onChange={(event) => setStatus(event.target.value as typeof status)} aria-label="Filter by health"><option value="all">All health states</option><option value="healthy">Healthy</option><option value="degraded">Degraded</option><option value="offline">Offline</option><option value="unchecked">Unchecked</option></select><ChevronDown size={14} /></label>
            <button className="icon-button labeled-icon-button" onClick={onExport}><Download size={16} /><span>Export</span></button>
          </div>
          <div className="gateway-note"><ShieldCheck size={16} /><span>Credentials remain in this tab&apos;s memory and are excluded from browser storage and exports. Live gateway checks require an explicit server allowlist.</span></div>
          <div className="data-table-wrap">
            <table className="data-table proxy-data-table">
              <thead><tr><th>Gateway</th><th>Location</th><th>Protocol</th><th>Health</th><th>Latency</th><th>Load</th><th>Success</th><th><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {filtered.map((proxy) => (
                  <tr key={proxy.id}>
                    <td><div className="proxy-name-cell"><div className="protocol-mark">{proxy.protocol === "socks5" ? "S5" : proxy.protocol[0].toUpperCase()}</div><div><strong>{proxy.name}</strong><span>{proxy.host}:{proxy.port}</span><div>{proxy.tags.slice(0, 2).map((tag) => <small key={tag}>{tag}</small>)}</div></div></div></td>
                    <td><div className="location-cell"><span>{countryFlag(proxy.countryCode)}</span><div><strong>{proxy.city}</strong><small>{proxy.country}</small></div></div></td>
                    <td><span className="protocol-label">{proxy.protocol.toUpperCase()}</span></td>
                    <td><StatusChip status={proxy.status} label={proxy.status === "checking" ? "Checking" : proxy.status[0].toUpperCase() + proxy.status.slice(1)} /></td>
                    <td><span className="latency-value">{proxy.latency ? `${proxy.latency} ms` : "—"}</span></td>
                    <td><div className="load-cell"><div><span style={{ width: `${Math.min(100, (proxy.activeSessions / proxy.maxConcurrent) * 100)}%` }} /></div><small>{proxy.activeSessions}/{proxy.maxConcurrent}</small></div></td>
                    <td><span className="success-value">{proxy.successRate !== null ? `${proxy.successRate}%` : "—"}</span></td>
                    <td><div className="row-actions"><button className="icon-button" onClick={() => onCheck(proxy)} disabled={proxy.status === "checking"} aria-label={`Check ${proxy.name}`}>{proxy.status === "checking" ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />}</button><GatewayMenu proxy={proxy} onEdit={onEdit} onRemove={onRemove} /></div></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!filtered.length && <EmptyState icon={<Network size={23} />} title="No gateways found" detail="Clear the filters or add another authorized gateway." action={<button className="primary-button" onClick={onAdd}><Plus size={16} /> Add gateway</button>} />}
          <div className="table-footer"><span>Showing {filtered.length} of {proxies.length} gateways</span><div><button onClick={onImport}>Import list</button><span>·</span><button onClick={onAdd}>Add manually</button></div></div>
        </section>
      ) : (
        <RotationPanel settings={rotation} proxies={proxies} onChange={onRotationChange} onPreview={onPreviewRoute} />
      )}
    </>
  );
}

function GatewayMenu({ proxy, onEdit, onRemove }: { proxy: ProxyNode; onEdit: (proxy: ProxyNode) => void; onRemove: (proxy: ProxyNode) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="menu-wrap">
      <button className="icon-button" onClick={() => setOpen((value) => !value)} aria-label={`More options for ${proxy.name}`} aria-expanded={open}><MoreHorizontal size={17} /></button>
      {open && <div className="row-menu"><button onClick={() => { setOpen(false); onEdit(proxy); }}><Settings size={15} /> Edit settings</button><button className="danger" onClick={() => { setOpen(false); onRemove(proxy); }}><Trash2 size={15} /> Remove</button></div>}
    </div>
  );
}

function RotationPanel({ settings, proxies, onChange, onPreview }: { settings: RotationSettings; proxies: ProxyNode[]; onChange: (settings: RotationSettings) => void; onPreview: () => void }) {
  const selectable = proxies.filter((proxy) => proxy.status !== "offline").length;
  function update<K extends keyof RotationSettings>(key: K, value: RotationSettings[K]) {
    onChange({ ...settings, [key]: value });
  }
  return (
    <section className="rotation-layout">
      <div className="panel rotation-main">
        <div className="panel-heading"><div><span className="panel-kicker">ROUTING LOGIC</span><h2>Selection strategy</h2><p>Choose how TubeOps previews an eligible gateway for an authorized task.</p></div><div className="policy-state"><span /> Policy active</div></div>
        <div className="strategy-grid">
          {([
            ["round-robin", RotateCw, "Round robin", "Move evenly through every eligible gateway."],
            ["least-latency", Zap, "Lowest latency", "Prefer the fastest recent gateway check."],
            ["weighted", SlidersHorizontal, "Weighted", "Favor gateways with a higher assigned weight."],
            ["geo-priority", Globe2, "Geo priority", "Prefer a region, then apply weight ordering."],
          ] as const).map(([value, Icon, label, detail]) => (
            <button key={value} className={settings.strategy === value ? "strategy-option active" : "strategy-option"} onClick={() => update("strategy", value)}>
              <span className="radio-indicator">{settings.strategy === value && <span />}</span><Icon size={19} /><div><strong>{label}</strong><p>{detail}</p></div>
            </button>
          ))}
        </div>

        <div className="form-divider" />
        <div className="settings-grid">
          <Field label="Preferred region" hint="Falls back globally when no eligible gateway is found."><select value={settings.preferredRegion} onChange={(event) => update("preferredRegion", event.target.value)}><option>Any region</option>{COUNTRY_OPTIONS.map((country) => <option key={country.code} value={country.code}>{countryFlag(country.code)} {country.name}</option>)}</select></Field>
          <Field label="Sticky session" hint="Keep the same gateway for a bounded task session."><div className="input-with-suffix"><input type="number" min="1" max="120" value={settings.stickyMinutes} onChange={(event) => update("stickyMinutes", Number(event.target.value))} /><span>minutes</span></div></Field>
          <Field label="Failure threshold" hint="Consecutive failed gateway checks before cooldown."><div className="input-with-suffix"><input type="number" min="1" max="10" value={settings.failureThreshold} onChange={(event) => update("failureThreshold", Number(event.target.value))} /><span>checks</span></div></Field>
          <Field label="Cooldown" hint="Wait before an offline gateway becomes eligible again."><div className="input-with-suffix"><input type="number" min="30" max="3600" value={settings.cooldownSeconds} onChange={(event) => update("cooldownSeconds", Number(event.target.value))} /><span>seconds</span></div></Field>
          <Field label="Workspace concurrency" hint="Upper bound per selected gateway."><div className="input-with-suffix"><input type="number" min="1" max="50" value={settings.maxConcurrency} onChange={(event) => update("maxConcurrency", Number(event.target.value))} /><span>tasks</span></div></Field>
        </div>
      </div>

      <aside className="rotation-side">
        <div className="panel policy-preview">
          <span className="panel-kicker">POLICY PREVIEW</span><h3>{settings.strategy.replace(/(^|-)(\w)/g, (_match, _separator, letter: string) => ` ${letter.toUpperCase()}`).trim()}</h3>
          <div className="route-diagram"><div><Bot size={17} /></div><span /><div><Network size={17} /></div><span /><div><Globe2 size={17} /></div></div>
          <div className="preview-count"><strong>{selectable}</strong><span>eligible gateway{selectable === 1 ? "" : "s"} before policy filters</span></div>
          <button className="primary-button full-width" onClick={onPreview}><Play size={15} fill="currentColor" /> Preview next route</button>
          <p className="button-note">Preview only. No network request is sent.</p>
        </div>
        <div className="panel guardrails-panel">
          <span className="panel-kicker">GUARDRAILS</span>
          <SwitchRow label="Healthy gateways only" detail="Exclude degraded and unchecked routes." checked={settings.healthyOnly} onChange={(value) => update("healthyOnly", value)} />
          <SwitchRow label="Automatic failover" detail="Select another route after a failure." checked={settings.autoFailover} onChange={(value) => update("autoFailover", value)} />
          <SwitchRow label="DNS leak protection" detail="Require remote DNS with SOCKS5 routes." checked={settings.preventDnsLeaks} onChange={(value) => update("preventDnsLeaks", value)} />
        </div>
      </aside>
    </section>
  );
}

function WorkflowsView({ workflows, onRun, onToggle }: { workflows: Workflow[]; onRun: (workflow: Workflow) => void; onToggle: (workflow: Workflow) => void }) {
  return (
    <>
      <div className="principle-banner"><ShieldCheck size={20} /><div><strong>Human-in-the-loop by design</strong><p>TubeOps builds review queues and checklists. It never purchases, generates, or automates views, likes, comments, or subscribers.</p></div></div>
      <section className="workflow-grid">
        {workflows.map((workflow, index) => {
          const icons = [FileCheck2, MessageSquareText, BarChart3, ListChecks];
          const Icon = icons[index % icons.length];
          return (
            <article className="panel workflow-card" key={workflow.id}>
              <div className="workflow-top"><div className="workflow-icon"><Icon size={21} /></div><button className={`switch ${workflow.enabled ? "on" : ""}`} onClick={() => onToggle(workflow)} role="switch" aria-checked={workflow.enabled} aria-label={`${workflow.enabled ? "Disable" : "Enable"} ${workflow.title}`}><span /></button></div>
              <span className="panel-kicker">{workflow.category.toUpperCase()}</span>
              <h2>{workflow.title}</h2><p>{workflow.description}</p>
              <div className="workflow-meta"><span><Clock3 size={14} /> {workflow.lastRun}</span><StatusChip status={workflow.status === "Ready" ? "healthy" : workflow.status === "Paused" ? "unchecked" : "degraded"} label={workflow.status} /></div>
              <button className="full-link-button" onClick={() => onRun(workflow)} disabled={!workflow.enabled}>Run checklist <ArrowUpRight size={16} /></button>
            </article>
          );
        })}
      </section>
      <section className="panel workflow-note"><div><Sparkles size={22} /><div><h2>Build a custom quality workflow</h2><p>Start with a publishing, accessibility, analytics-review, or moderation checklist.</p></div></div><button className="quiet-button" disabled>Custom builder · coming next</button></section>
    </>
  );
}

function ActivityView({ activities }: { activities: ActivityItem[] }) {
  const [filter, setFilter] = useState<"all" | ActivityItem["type"]>("all");
  const filtered = activities.filter((item) => filter === "all" || item.type === filter);
  return (
    <section className="activity-layout">
      <div className="panel activity-main">
        <div className="table-toolbar"><div className="filter-buttons">{(["all", "proxy", "channel", "workflow", "system"] as const).map((item) => <button key={item} className={filter === item ? "active" : ""} onClick={() => setFilter(item)}>{item === "all" ? "Everything" : item[0].toUpperCase() + item.slice(1)}</button>)}</div><button className="quiet-button"><Download size={16} /> Export log</button></div>
        <div className="activity-list">
          {filtered.map((item) => {
            const Icon = item.type === "proxy" ? Network : item.type === "channel" ? Video : item.type === "workflow" ? WandSparkles : Settings;
            return <div className="activity-item" key={item.id}><div className={`activity-icon ${item.tone}`}><Icon size={17} /></div><div><strong>{item.title}</strong><p>{item.detail}</p><span>{relativeTime(item.timestamp)} · {new Date(item.timestamp).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" })}</span></div></div>;
          })}
        </div>
      </div>
      <aside className="panel audit-card"><ShieldCheck size={24} /><h2>Local audit trail</h2><p>This log is saved in this browser only. It contains configuration events, not traffic payloads or proxy credentials.</p><dl><div><dt>Retention</dt><dd>100 events</dd></div><div><dt>Storage</dt><dd>Local browser</dd></div><div><dt>Credentials</dt><dd>Never logged</dd></div></dl></aside>
    </section>
  );
}

function SettingsView({ channel, onConnect, onReset }: { channel: ChannelData; onConnect: () => void; onReset: () => void }) {
  const [compact, setCompact] = useState(false);
  const [alerts, setAlerts] = useState(true);
  return (
    <section className="settings-layout">
      <div className="panel settings-section">
        <div className="settings-title"><div className="settings-icon"><Video size={20} /></div><div><h2>YouTube data</h2><p>Public channel statistics are fetched server-side with your deployment API key.</p></div></div>
        <div className="connected-row"><div className="workspace-avatar">{initials(channel.title)}</div><div><strong>{channel.title}</strong><span>{channel.isDemo ? "Demo data · no API connected" : `${channel.handle} · synced ${relativeTime(channel.fetchedAt ?? null)}`}</span></div><button className="quiet-button" onClick={onConnect}>{channel.isDemo ? "Connect" : "Sync now"}</button></div>
      </div>
      <div className="panel settings-section">
        <div className="settings-title"><div className="settings-icon"><Settings size={20} /></div><div><h2>Experience</h2><p>Personalize this browser&apos;s TubeOps workspace.</p></div></div>
        <SwitchRow label="Compact tables" detail="Reduce row spacing for larger fleets." checked={compact} onChange={setCompact} />
        <SwitchRow label="Health notifications" detail="Show an in-app notice after gateway checks." checked={alerts} onChange={setAlerts} />
      </div>
      <div className="panel settings-section danger-section">
        <div className="settings-title"><div className="settings-icon"><Trash2 size={20} /></div><div><h2>Reset browser data</h2><p>Restore the original demo. This removes locally saved gateways, settings, and activity.</p></div></div>
        <button className="danger-button" onClick={onReset}>Reset workspace</button>
      </div>
    </section>
  );
}

function ProxyEditor({ initial, onClose, onSave }: { initial: ProxyNode | null; onClose: () => void; onSave: (proxy: ProxyNode) => void }) {
  const [form, setForm] = useState({
    name: initial?.name ?? "",
    host: initial?.host ?? "",
    port: String(initial?.port ?? 8443),
    protocol: initial?.protocol ?? "https" as ProxyProtocol,
    username: initial?.username ?? "",
    password: initial?.password ?? "",
    provider: initial?.provider ?? "",
    countryCode: initial?.countryCode ?? "US",
    city: initial?.city ?? "Ashburn",
    tags: initial?.tags.join(", ") ?? "",
    weight: String(initial?.weight ?? 100),
    maxConcurrent: String(initial?.maxConcurrent ?? 6),
    sticky: initial?.sticky ?? false,
  });
  const [showAdvanced, setShowAdvanced] = useState(Boolean(initial));
  const [error, setError] = useState("");

  function change(key: keyof typeof form, value: string | boolean) {
    setForm((current) => ({ ...current, [key]: value }));
  }
  function handleCountry(code: string) {
    const country = COUNTRY_OPTIONS.find((item) => item.code === code);
    setForm((current) => ({ ...current, countryCode: code, city: country?.city ?? "" }));
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    const port = Number(form.port);
    if (!form.name.trim() || !form.host.trim()) return setError("Name and hostname are required.");
    if (!Number.isInteger(port) || port < 1 || port > 65535) return setError("Port must be between 1 and 65535.");
    if (/[\s/@]/.test(form.host) || form.host.includes("://")) return setError("Enter only the gateway hostname, without a URL or path.");
    const country = COUNTRY_OPTIONS.find((item) => item.code === form.countryCode) ?? COUNTRY_OPTIONS[0];
    onSave({
      id: initial?.id ?? uid("px"),
      name: form.name.trim(),
      host: form.host.trim().toLowerCase(),
      port,
      protocol: form.protocol,
      username: form.username.trim() || undefined,
      password: form.password || undefined,
      provider: form.provider.trim() || "Custom provider",
      country: country.name,
      countryCode: country.code,
      city: form.city.trim() || country.city,
      status: initial?.status ?? "unchecked",
      latency: initial?.latency ?? null,
      successRate: initial?.successRate ?? null,
      lastChecked: initial?.lastChecked ?? null,
      tags: form.tags.split(",").map((tag) => tag.trim().toLowerCase()).filter(Boolean).slice(0, 8),
      weight: Math.min(100, Math.max(1, Number(form.weight) || 100)),
      maxConcurrent: Math.min(50, Math.max(1, Number(form.maxConcurrent) || 6)),
      activeSessions: initial?.activeSessions ?? 0,
      sticky: form.sticky,
    });
  }

  return (
    <Modal title={initial ? "Edit proxy gateway" : "Add proxy gateway"} eyebrow="NETWORK CONFIGURATION" onClose={onClose} wide>
      <form onSubmit={submit} className="dialog-form">
        <div className="form-grid two-columns">
          <Field label="Gateway name" required><input value={form.name} onChange={(event) => change("name", event.target.value)} placeholder="Atlas East 01" autoFocus /></Field>
          <Field label="Protocol" required><select value={form.protocol} onChange={(event) => change("protocol", event.target.value as ProxyProtocol)}><option value="http">HTTP</option><option value="https">HTTPS</option><option value="socks5">SOCKS5</option></select></Field>
          <Field label="Hostname or IP" required><input value={form.host} onChange={(event) => change("host", event.target.value)} placeholder="gateway.provider.com" spellCheck={false} /></Field>
          <Field label="Port" required><input value={form.port} onChange={(event) => change("port", event.target.value)} type="number" min="1" max="65535" /></Field>
          <Field label="Username" hint="Optional"><input value={form.username} onChange={(event) => change("username", event.target.value)} autoComplete="off" /></Field>
          <Field label="Password" hint="Held in memory for this tab only"><div className="password-field"><KeyRound size={15} /><input value={form.password} onChange={(event) => change("password", event.target.value)} type="password" autoComplete="new-password" /></div></Field>
        </div>
        <div className="credential-note"><ShieldCheck size={16} /><span>TubeOps never writes gateway passwords to localStorage, activity logs, or exports.</span></div>
        <button type="button" className="advanced-toggle" onClick={() => setShowAdvanced((value) => !value)}>Advanced routing options <ChevronDown size={16} className={showAdvanced ? "rotate" : ""} /></button>
        {showAdvanced && <div className="advanced-fields"><div className="form-grid two-columns"><Field label="Provider"><input value={form.provider} onChange={(event) => change("provider", event.target.value)} placeholder="Provider name" /></Field><Field label="Region"><select value={form.countryCode} onChange={(event) => handleCountry(event.target.value)}>{COUNTRY_OPTIONS.map((country) => <option key={country.code} value={country.code}>{countryFlag(country.code)} {country.name}</option>)}</select></Field><Field label="City"><input value={form.city} onChange={(event) => change("city", event.target.value)} /></Field><Field label="Tags" hint="Comma-separated"><input value={form.tags} onChange={(event) => change("tags", event.target.value)} placeholder="production, us-east" /></Field><Field label="Rotation weight" hint="1–100"><input value={form.weight} onChange={(event) => change("weight", event.target.value)} type="number" min="1" max="100" /></Field><Field label="Max concurrent tasks" hint="1–50"><input value={form.maxConcurrent} onChange={(event) => change("maxConcurrent", event.target.value)} type="number" min="1" max="50" /></Field></div><SwitchRow label="Sticky-session capable" detail="This provider supports keeping a route stable for a bounded session." checked={form.sticky} onChange={(value) => change("sticky", value)} /></div>}
        {error && <div className="form-error"><AlertTriangle size={15} /> {error}</div>}
        <div className="dialog-actions"><button type="button" className="quiet-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button"><Check size={16} /> {initial ? "Save changes" : "Add gateway"}</button></div>
      </form>
    </Modal>
  );
}

function ImportProxyDialog({ onClose, onImport }: { onClose: () => void; onImport: (proxies: ProxyNode[]) => void }) {
  const [value, setValue] = useState("# One gateway per line\nhttps://user:pass@gateway.example.com:8443\nsocks5://gateway.example.net:1080");
  const [protocol, setProtocol] = useState<ProxyProtocol>("https");
  const parsed = useMemo(() => parseProxyList(value, protocol), [value, protocol]);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!parsed.proxies.length) return;
    const nodes = parsed.proxies.map((proxy, index): ProxyNode => ({
      id: uid("px"), name: `Imported ${proxy.host.split(".")[0]} ${index + 1}`, host: proxy.host, port: proxy.port, protocol: proxy.protocol,
      username: proxy.username, password: proxy.password, provider: "Imported", country: "United States", countryCode: "US", city: "Unassigned", status: "unchecked", latency: null, successRate: null, lastChecked: null, tags: ["imported"], weight: 50, maxConcurrent: 4, activeSessions: 0, sticky: false,
    }));
    onImport(nodes);
  }
  return (
    <Modal title="Import proxy list" eyebrow="BULK IMPORT" onClose={onClose} wide>
      <form onSubmit={submit} className="dialog-form">
        <div className="import-format"><span>Accepted formats</span><code>scheme://user:pass@host:port</code><code>host:port:user:pass</code><code>host:port</code></div>
        <Field label="Fallback protocol" hint="Used for lines without a scheme"><select value={protocol} onChange={(event) => setProtocol(event.target.value as ProxyProtocol)}><option value="http">HTTP</option><option value="https">HTTPS</option><option value="socks5">SOCKS5</option></select></Field>
        <textarea className="proxy-textarea" value={value} onChange={(event) => setValue(event.target.value)} rows={9} spellCheck={false} aria-label="Proxy list" />
        <div className="parse-summary"><span className="valid"><CheckCircle2 size={15} /> {parsed.proxies.length} valid</span>{parsed.errors.length > 0 && <span className="invalid"><AlertTriangle size={15} /> {parsed.errors.length} invalid</span>}<span>Passwords are never persisted.</span></div>
        {parsed.errors.length > 0 && <div className="import-errors">{parsed.errors.slice(0, 3).map((error) => <span key={`${error.line}-${error.message}`}>Line {error.line}: {error.message}</span>)}</div>}
        <div className="dialog-actions"><button type="button" className="quiet-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={!parsed.proxies.length}><Upload size={16} /> Import {parsed.proxies.length || ""} gateway{parsed.proxies.length === 1 ? "" : "s"}</button></div>
      </form>
    </Modal>
  );
}

function ConnectChannelDialog({ current, onClose, onConnected }: { current: ChannelData; onClose: () => void; onConnected: (channel: ChannelData, videos: VideoData[]) => void }) {
  const [id, setId] = useState(current.id.startsWith("UC") ? current.id : "");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault(); setError(""); setLoading(true);
    try {
      const response = await fetch(`/api/youtube/channel?id=${encodeURIComponent(id.trim())}`);
      const payload = (await response.json()) as { channel?: ChannelData; videos?: VideoData[]; error?: string };
      if (!response.ok || !payload.channel) throw new Error(payload.error || "Could not connect this channel.");
      onConnected(payload.channel, payload.videos ?? []);
    } catch (reason) { setError(reason instanceof Error ? reason.message : "Could not connect this channel."); }
    finally { setLoading(false); }
  }
  return (
    <Modal title={current.isDemo ? "Connect a YouTube channel" : "Sync YouTube channel"} eyebrow="PUBLIC DATA SYNC" onClose={onClose}>
      <form onSubmit={submit} className="dialog-form">
        <div className="connect-illustration"><div><Play size={20} fill="currentColor" /></div><span /><div><RefreshCw size={19} /></div><span /><div><BarChart3 size={19} /></div></div>
        <p className="dialog-intro">Enter a public channel ID. TubeOps uses your server-side YouTube Data API key and never asks for a Google password.</p>
        <Field label="YouTube channel ID" hint="24 characters, beginning with UC" required><input value={id} onChange={(event) => setId(event.target.value)} placeholder="UCxxxxxxxxxxxxxxxxxxxxxx" spellCheck={false} autoFocus /></Field>
        <div className="help-note"><CloudDownload size={16} /><span>Add <code>YOUTUBE_API_KEY</code> to your Vercel project before syncing. See the README for setup.</span></div>
        {error && <div className="form-error"><AlertTriangle size={15} /> {error}</div>}
        <div className="dialog-actions"><button type="button" className="quiet-button" onClick={onClose}>Cancel</button><button type="submit" className="primary-button" disabled={loading || !id.trim()}>{loading ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />} {loading ? "Syncing…" : "Sync public data"}</button></div>
      </form>
    </Modal>
  );
}

function Modal({ title, eyebrow, onClose, wide, children }: { title: string; eyebrow: string; onClose: () => void; wide?: boolean; children: ReactNode }) {
  return <div className="modal-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><section className={`modal ${wide ? "modal-wide" : ""}`} role="dialog" aria-modal="true" aria-labelledby="dialog-title"><div className="modal-head"><div><span className="eyebrow">{eyebrow}</span><h2 id="dialog-title">{title}</h2></div><button className="icon-button" onClick={onClose} aria-label="Close dialog"><X size={19} /></button></div>{children}</section></div>;
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: ReactNode }) {
  return <label className="field"><span>{label}{required && <em>*</em>}{hint && <small>{hint}</small>}</span>{children}</label>;
}

function SwitchRow({ label, detail, checked, onChange }: { label: string; detail: string; checked: boolean; onChange: (value: boolean) => void }) {
  return <div className="switch-row"><div><strong>{label}</strong><p>{detail}</p></div><button type="button" className={`switch ${checked ? "on" : ""}`} onClick={() => onChange(!checked)} role="switch" aria-checked={checked} aria-label={label}><span /></button></div>;
}

function StatusChip({ status, label }: { status: string; label: string }) {
  return <span className={`status-chip status-${status}`}><i /> {label}</span>;
}

function EmptyState({ icon, title, detail, action }: { icon: ReactNode; title: string; detail: string; action?: ReactNode }) {
  return <div className="empty-state"><div>{icon}</div><strong>{title}</strong><p>{detail}</p>{action}</div>;
}
