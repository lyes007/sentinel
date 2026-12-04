import type { Metadata } from "next";
import { Geist, JetBrains_Mono } from "next/font/google";
import { Nav } from "@/components/nav";
import { RangeProvider } from "@/components/range-provider";
import { RealtimeProvider } from "@/components/realtime-provider";
import "./globals.css";

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const mono = JetBrains_Mono({ variable: "--font-jetbrains-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Sentinel", template: "%s · Sentinel" },
  description: "Real-time web threat detection for MiniShop: live traffic, ML predictions and security alerts.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${mono.variable} antialiased`}>
      <body className="min-h-screen">
        <RealtimeProvider>
          <RangeProvider>
            <div className="md:flex">
              <Nav />
              <main className="min-w-0 flex-1 px-4 py-6 md:px-8 md:py-8">{children}</main>
            </div>
          </RangeProvider>
        </RealtimeProvider>
      </body>
    </html>
  );
}
