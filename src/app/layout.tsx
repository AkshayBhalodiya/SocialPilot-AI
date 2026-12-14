import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SocialPilot AI — Human-Approved AI Social Media Marketing',
  description:
    'AI-powered topic research, weekly content strategy, captions, images, and vertical Reels with mandatory human approval for Instagram and Facebook.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased">{children}</body>
    </html>
  );
}
