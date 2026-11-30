import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

// One family: Inter with the optical-size axis, which gives Attio's Inter Display at heading sizes.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"] });

export const metadata: Metadata = {
  title: "Japan 2027",
  description: "Day-by-day plan for the Japan trip",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="flex h-full min-h-screen text-[14px]">{children}</body>
    </html>
  );
}
