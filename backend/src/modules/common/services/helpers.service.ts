import { Injectable } from '@nestjs/common';
import * as crypto from 'crypto';

@Injectable()
export class HelpersService {
    /**
     * Generates a cryptographically secure numeric OTP (One-Time Password) of the specified length.
     * Uses crypto.randomBytes for secure random digit generation (0-9) to create the verification code.
     *
     * @param length - The desired length of the OTP code
     * @returns A string containing only numeric digits of the specified length
     */
    generateNumericOtp(length: number): string {
        const digits = '0123456789';
        const randomBytes = crypto.randomBytes(length);
        let otp = '';
        for (let i = 0; i < length; i++) {
            otp += digits[randomBytes[i] % 10];
        }
        return otp;
    }
}
