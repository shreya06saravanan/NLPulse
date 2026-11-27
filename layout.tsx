import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NLPulse — Care that listens",
  description: "A voice-first multilingual healthcare companion.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
