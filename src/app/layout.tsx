import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'SocialPilot AI — Human-Approved AI Social Media Marketing',
  description:
    'AI-powered topic research, profile audit, competitor analysis, multi-slide carousels, and 9:16 vertical Reels with mandatory human approval & Daily Autopilot.',
  openGraph: {
    title: 'SocialPilot AI — AI Social Media Co-Pilot',
    description:
      'Automate social media research, content creation, and daily publishing across Instagram, Facebook, LinkedIn, and YouTube Shorts.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SocialPilot AI — AI Social Media Co-Pilot',
    description:
      'AI-powered social media marketing with Profile Audit, Daily Autopilot, and Human Approval.',
  },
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
