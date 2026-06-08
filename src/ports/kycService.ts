import type { KycApplication, KycFormData } from '../domain/types/kyc';

export interface IKycService {
  submit(data: KycFormData): Promise<KycApplication>;
  getStatus(applicationId: string): Promise<KycApplication>;
  getSnapshot(applicationId: string): Promise<KycFormData | null>;
}
