import { withChecksum } from '../domain/checksum';
import type { KycDraft, KycRequiredField } from '../domain/types/kyc';

export function setFieldOnDraft(
  draft: KycDraft,
  field: KycRequiredField,
  value: string,
  nowIso: string
): KycDraft {
  const [section, key] = field.split('.') as [keyof KycDraft, string];
  if (!section || !key) return draft;

  const updated: KycDraft = {
    ...draft,
    version: draft.version + 1,
    updatedAt: nowIso,
  };

  if (section === 'personalInfo') {
    updated.personalInfo = {
      ...draft.personalInfo,
      [key]: value,
    } as KycDraft['personalInfo'];
  } else if (section === 'address') {
    updated.address = { ...draft.address, [key]: value } as KycDraft['address'];
  } else if (section === 'document') {
    updated.document = { ...draft.document, [key]: value } as KycDraft['document'];
  }

  return withChecksum(updated);
}

export function bumpDraft(draft: KycDraft, nowIso: string): KycDraft {
  return withChecksum({
    ...draft,
    version: draft.version + 1,
    updatedAt: nowIso,
  });
}
