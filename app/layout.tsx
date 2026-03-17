import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AnimatedBackground } from "@/components/animated-background";
import "./globals.css";

export const metadata: Metadata = {
  title: "PDEU Campus Assistant",
  description: "Free local-AI chatbot for PDEU information"
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <AnimatedBackground />
        <div className="ui-layer">{children}</div>
      </body>
    </html>
  );
}
