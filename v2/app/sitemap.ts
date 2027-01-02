import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = 'https://menu.club-basa.com';
  return [
    { url: base, changeFrequency: 'weekly', priority: 1 },
    { url: `${base}/cotiza-envio`, changeFrequency: 'weekly', priority: 0.9 },
    { url: `${base}/arma-tu-menu`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/envio`, changeFrequency: 'weekly', priority: 0.8 },
    { url: `${base}/disclaimer`, changeFrequency: 'yearly', priority: 0.3 },
  ];
}
