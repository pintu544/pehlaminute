import type { Metadata, Viewport } from "next";
import { Chrome } from "../components/chrome";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "PehlaMinute | पहला मिनट", template: "%s · PehlaMinute" },
  description: "A Hindi-first crash-to-care prototype for two-wheeler riders.",
  manifest: "/manifest.json",
  icons: { icon: "/icon.svg", apple: "/icons/icon-192.png" },
};
export const viewport: Viewport = { themeColor: "#141517", colorScheme: "dark" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="hi"><body><Chrome>{children}</Chrome></body></html>;
}
