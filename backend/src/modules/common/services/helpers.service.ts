import { Injectable } from '@nestjs/common';

@Injectable()
export class HelpersService {
    /**
     * Generates a numeric OTP (One-Time Password) of the specified length.
     * Uses random digits (0-9) to create the verification code.
     * 
     * @param length - The desired length of the OTP code
     * @returns A string containing only numeric digits of the specified length
     */
    generateNumericOtp(length: number): string {
        const digits = '0123456789';
        let otp = '';
        for (let i = 0; i < length; i++) {
            otp += digits[Math.floor(Math.random() * 10)];
        }
        return otp;
    }
}
