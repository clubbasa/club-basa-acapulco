'use client';
import { useEffect, useState } from 'react';
import { acapulcoNow, openStatus } from '@/lib/club';

export function OpenBadge() {
  const [s, setS] = useState<ReturnType<typeof openStatus> | null>(null);
  useEffect(() => {
    const tick = () => setS(openStatus(acapulcoNow()));
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);
  return (
    <span className="inline-flex min-h-9 items-center gap-2 rounded-full bg-white px-4 text-sm font-bold shadow-sm">
      <span className={`h-2.5 w-2.5 rounded-full ${s?.open ? 'bg-wa' : 'bg-gold'}`} />
      {s?.text ?? 'Club de Nutrición en La Garita'}
    </span>
  );
}
