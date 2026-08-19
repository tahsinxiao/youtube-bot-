export type ViewName = "overview" | "content" | "proxies" | "workflows" | "activity" | "settings";

export type ProxyProtocol = "http" | "https" | "socks5";
export type ProxyStatus = "healthy" | "degraded" | "offline" | "unchecked" | "checking";

export interface ProxyNode {
  id: string;
  name: string;
  host: string;
  port: number;
  protocol: ProxyProtocol;
  username?: string;
  password?: string;
  provider: string;
  country: string;
  countryCode: string;
  city: string;
  status: ProxyStatus;
  latency: number | null;
  successRate: number | null;
  lastChecked: string | null;
  tags: string[];
  weight: number;
  maxConcurrent: number;
  activeSessions: number;
  sticky: boolean;
}

export interface RotationSettings {
  strategy: "round-robin" | "least-latency" | "weighted" | "geo-priority";
  stickyMinutes: number;
  failureThreshold: number;
  cooldownSeconds: number;
  maxConcurrency: number;
  preferredRegion: string;
  healthyOnly: boolean;
  autoFailover: boolean;
  preventDnsLeaks: boolean;
}

export interface ChannelData {
  id: string;
  title: string;
  handle: string;
  thumbnail?: string;
  subscribers: number;
  views: number;
  videos: number;
  uploadsPlaylistId?: string;
  fetchedAt?: string;
  isDemo?: boolean;
}

export interface VideoData {
  id: string;
  title: string;
  publishedAt: string;
  views: number;
  likes: number;
  comments: number;
  duration?: string;
  status: "Published" | "Scheduled" | "Draft";
  score: number;
  thumbnail?: string;
}

export interface ActivityItem {
  id: string;
  type: "proxy" | "channel" | "workflow" | "system";
  title: string;
  detail: string;
  timestamp: string;
  tone: "success" | "warning" | "neutral";
}

export interface Workflow {
  id: string;
  title: string;
  description: string;
  category: string;
  enabled: boolean;
  lastRun: string;
  status: "Ready" | "Needs attention" | "Paused";
}
