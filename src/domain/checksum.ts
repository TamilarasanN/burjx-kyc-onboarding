import { formDataFromDraft } from './types/kyc';
import type { KycDraft, KycFormData } from './types/kyc';

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map(stableStringify).join(',')}]`;
  }
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((k) => `${JSON.stringify(k)}:${stableStringify(record[k])}`).join(',')}}`;
}

export function computeChecksum(data: KycFormData): string {
  const normalized = stableStringify(data);
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    hash = (hash << 5) - hash + normalized.charCodeAt(i);
    hash |= 0;
  }
  return `chk_${Math.abs(hash).toString(16)}`;
}

export function withChecksum(draft: Omit<KycDraft, 'contentChecksum'>): KycDraft {
  return {
    ...draft,
    contentChecksum: computeChecksum(formDataFromDraft(draft as KycDraft)),
  };
}
