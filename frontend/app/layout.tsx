import type { Metadata } from "next";
import GlobalNav from "@/components/global-nav";
import "./globals.css";

export const metadata: Metadata = {
  title: "SocialWish",
  description: "Социальный вишлист с резервами и совместными подарками"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <GlobalNav />
        {children}
      </body>
    </html>
  );
}
