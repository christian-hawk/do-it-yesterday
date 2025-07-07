import { initialAuthState } from '@/app/+state/auth/auth.state';
import { AppState } from '@/app/shared/interfaces';

export const initialAppState: AppState = {
    auth: initialAuthState,
};
