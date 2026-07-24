import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PDF 정리함",
  description: "파일을 외부로 전송하지 않는 로컬 PDF 페이지 편집기",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}
