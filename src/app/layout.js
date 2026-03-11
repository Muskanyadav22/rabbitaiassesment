import "./globals.css";

export const metadata = {
  title: "Talking Rabbitt — Conversational Data Intelligence",
  description: "Ask your business data anything. In plain English. Powered by AI.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
