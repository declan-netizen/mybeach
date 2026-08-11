import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MyBeach Revenue Dashboard",
  description: "MyBeach Vacation Rentals revenue management dashboard",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
