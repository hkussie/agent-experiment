import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "CasePilot — The $15-an-Hour Expert",
  description:
    "AI-backed casework: ordinary workers doing expert work in benefits, insurance, medical billing, and immigration.",
};

const navItems = [
  { href: "/", label: "Dashboard", testId: "nav-dashboard" },
  { href: "/cases", label: "Cases", testId: "nav-cases" },
  { href: "/templates", label: "Templates", testId: "nav-templates" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <header className="border-b bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/" className="text-lg font-semibold" data-testid="brand">
              CasePilot
            </Link>
            <nav className="flex gap-6 text-sm">
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="text-stone-600 hover:text-stone-900"
                  data-testid={item.testId}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-6 py-8">{children}</main>
        <footer className="border-t bg-white py-6 text-center text-xs text-stone-500">
          CasePilot scaffold · human-in-the-loop AI casework
        </footer>
      </body>
    </html>
  );
}
