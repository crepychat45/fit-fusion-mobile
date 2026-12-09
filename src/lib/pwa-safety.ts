export function refusesAppWorker(production: boolean, hostname: string, framed: boolean, search: string): boolean {
  const host = hostname.toLowerCase();
  const label = host.split(".")[0];
  const previewDomain = ["lovable.app", "gpt-eng.com", "gptengineer.run"].some(domain => host.endsWith(`.${domain}`));
  return !production || framed || new URLSearchParams(search).get("sw") === "off"
    || previewDomain && (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(label) || /^project--.+-dev$/.test(label))
    || ["lovableproject.com", "lovableproject-dev.com", "beta.lovable.dev"].some(domain => host === domain || host.endsWith(`.${domain}`));
}
