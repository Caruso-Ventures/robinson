// Local services the UI depends on. URLs come from env so the same code works against
// the cloud project later; defaults match the local ports in docs/DECISIONS.md.

export interface Service {
  name: string;
  url: string;
  /** Endpoint polled for reachability. Any HTTP response counts as "up". */
  probe: string;
}

export function localServices(): Service[] {
  const supabase = process.env.NEXT_PUBLIC_SUPABASE_URL ?? 'http://127.0.0.1:55321';
  const studio = process.env.SUPABASE_STUDIO_URL ?? 'http://127.0.0.1:55323';
  const mailpit = process.env.MAILPIT_URL ?? 'http://127.0.0.1:8025';
  const fixture = process.env.FIXTURE_SITE_URL ?? 'http://127.0.0.1:4100';
  return [
    { name: 'Supabase API', url: supabase, probe: `${supabase}/rest/v1/` },
    { name: 'Supabase Studio', url: studio, probe: studio },
    { name: 'Mailpit', url: mailpit, probe: `${mailpit}/api/v1/info` },
    { name: 'Fixture site', url: fixture, probe: `${fixture}/__fixture/health` },
  ];
}

export type ServiceStatus = Service & { up: boolean; detail: string };

export async function checkService(service: Service, timeoutMs = 1500): Promise<ServiceStatus> {
  try {
    const res = await fetch(service.probe, {
      signal: AbortSignal.timeout(timeoutMs),
      cache: 'no-store',
    });
    return { ...service, up: true, detail: `HTTP ${res.status}` };
  } catch {
    return { ...service, up: false, detail: 'not reachable' };
  }
}
