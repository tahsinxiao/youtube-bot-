import type { Metadata, Viewport } from "next";
import "@fontsource-variable/manrope";
import "./globals.css";

export const metadata: Metadata = {
  title: "TubeOps — Channel operations, without the noise",
  description:
    "A focused YouTube operations dashboard with public analytics, content workflows, and a secure proxy fleet control plane.",
  applicationName: "TubeOps",
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: "#101210",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
