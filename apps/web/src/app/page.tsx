import { Suspense } from 'react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { ServiceStatus, ServiceStatusSkeleton } from './service-status';

const PHASES = [
  { n: 0, name: 'Scaffold and local environment', done: true },
  { n: 1, name: 'Step runner, worker and live runs', done: false },
  { n: 2, name: 'Personas, credentials, parameters, safety', done: false },
  { n: 3, name: 'Built-in checks and content snapshots', done: false },
  { n: 4, name: 'Scenarios, reuse and export', done: false },
  { n: 5, name: 'AI layer (optional)', done: false },
  { n: 6, name: 'Scheduling, notifications, repo linking', done: false },
];

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-6 py-12">
      <header className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">Robinson</h1>
        <p className="text-muted-foreground">
          Caruso Ventures&apos; internal website testing tool. Local development.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Local services</CardTitle>
          <CardDescription>
            Started by <code>pnpm dev</code>. If something is down, see Troubleshooting in the
            README.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Suspense fallback={<ServiceStatusSkeleton />}>
            <ServiceStatus />
          </Suspense>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Build progress</CardTitle>
        </CardHeader>
        <CardContent>
          <ol className="space-y-2">
            {PHASES.map((p) => (
              <li key={p.n} className="flex items-center justify-between gap-4">
                <span>
                  Phase {p.n}: {p.name}
                </span>
                <Badge variant={p.done ? 'default' : 'outline'}>{p.done ? 'done' : 'todo'}</Badge>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
    </main>
  );
}
