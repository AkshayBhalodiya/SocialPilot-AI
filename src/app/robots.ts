import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/pricing', '/privacy', '/terms', '/contact'],
        disallow: ['/api/', '/dashboard', '/approvals', '/settings', '/billing'],
      },
    ],
  };
}
