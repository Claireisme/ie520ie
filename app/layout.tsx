import "leaflet/dist/leaflet.css";
import "./styles.css";

import { PwaRegister } from "@/components/PwaRegister";
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Ireland Safety Index Navigator",
  description: "A web-first Ireland safety index map designed for future app and API access.",
  manifest: "/manifest.webmanifest"
};

export const viewport: Viewport = {
  themeColor: "#1b7f64"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
