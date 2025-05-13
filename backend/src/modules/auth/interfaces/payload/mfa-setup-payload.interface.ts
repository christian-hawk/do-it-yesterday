import { MfaType } from '@qc/shared/enums';

export interface MfaSetupPayload {
    userId: string;
    type: MfaType;
    isInitial: boolean;
    isDefault?: boolean;
    identifier?: string;
}
