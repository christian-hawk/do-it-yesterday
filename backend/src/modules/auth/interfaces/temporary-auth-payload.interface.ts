import { JwtPayload } from './jwt-payload.interface';

export interface TemporaryAuthPayload extends JwtPayload {
    requiresMfa: boolean;
    availableMfaMethods?: string[];
}
