export function maskLegalName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '—';

  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) {
    return parts[0].length <= 2 ? '***' : `${parts[0][0]}${'*'.repeat(parts[0].length - 1)}`;
  }

  const last = parts[parts.length - 1];
  return `${parts[0]} ${last[0]}${'*'.repeat(Math.max(last.length - 1, 2))}`;
}

export function maskDateOfBirth(dob: string): string {
  if (!dob.trim()) return '—';
  const year = dob.match(/\d{4}/)?.[0];
  return year ? `**/**/${year}` : '**/**/****';
}

export function maskAddressLine(line: string): string {
  if (!line.trim()) return '—';
  if (line.length <= 4) return '****';
  return `${line.slice(0, 2)}${'*'.repeat(line.length - 4)}${line.slice(-2)}`;
}

export function maskDocumentNumber(value: string): string {
  if (!value.trim()) return '—';
  if (value.length <= 4) return '****';
  return `${'*'.repeat(value.length - 4)}${value.slice(-4)}`;
}
