export type LabResource = { id: string; name: string; url: string };

export function safeLabUrl(value: string): string | null {
  try {
    const url = new URL(value.trim());
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    return url.href;
  } catch {
    return null;
  }
}

export function normalizeLabResources(value: unknown, defaults: readonly LabResource[]): LabResource[] {
  if (!Array.isArray(value)) return defaults.map((item) => ({ ...item }));
  const seen = new Set<string>();
  return value.flatMap((item: unknown) => {
    if (!item || typeof item !== 'object') return [];
    const resource = item as Partial<LabResource>;
    const url = typeof resource.url === 'string' ? safeLabUrl(resource.url) : null;
    if (!url || typeof resource.id !== 'string' || !resource.id || typeof resource.name !== 'string' || !resource.name.trim() || seen.has(resource.id)) return [];
    seen.add(resource.id);
    return [{ id: resource.id, name: resource.name.trim().slice(0, 100), url }];
  });
}
