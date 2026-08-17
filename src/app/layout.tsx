import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AI IT Helpdesk | Enterprise IT Support Platform",
  description: "Enterprise IT Helpdesk and Troubleshooting Platform with AI-powered diagnostics",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        {children}
      </body>
    </html>
  );
}
