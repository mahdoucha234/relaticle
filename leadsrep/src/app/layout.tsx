import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LeadsRep - AI-Powered LinkedIn Lead Generation",
  description: "Find targeted LinkedIn leads using AI-powered search strategies. No OAuth required.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
