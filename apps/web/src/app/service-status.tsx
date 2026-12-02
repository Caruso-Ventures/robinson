import { connection } from 'next/server';
import { Badge } from '@/components/ui/badge';
import { checkService, localServices } from '@/lib/services';

/** Checked fresh on every request; rendered inside <Suspense> by the page. */
export async function ServiceStatus() {
  await connection();
  const statuses = await Promise.all(localServices().map((s) => checkService(s)));

  return (
    <ul className="divide-y">
      {statuses.map((s) => (
        <li key={s.name} className="flex items-center justify-between gap-4 py-2">
          <div>
            <div className="font-medium">{s.name}</div>
            <a href={s.url} className="text-muted-foreground text-xs hover:underline">
              {s.url}
            </a>
          </div>
          <Badge variant={s.up ? 'default' : 'destructive'} title={s.detail}>
            {s.up ? 'up' : 'down'}
          </Badge>
        </li>
      ))}
    </ul>
  );
}

export function ServiceStatusSkeleton() {
  return (
    <ul className="divide-y">
      {localServices().map((s) => (
        <li key={s.name} className="flex items-center justify-between py-2">
          <div className="font-medium">{s.name}</div>
          <Badge variant="outline">checking…</Badge>
        </li>
      ))}
    </ul>
  );
}
