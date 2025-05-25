import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class JWTService {
    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) {}

    /**
     * Verifies and decodes a JWT token using the configured secret.
     * 
     * @param token - The JWT token string to verify
     * @returns Promise containing the decoded token payload
     * @throws {JsonWebTokenError} When token is malformed or invalid
     * @throws {TokenExpiredError} When token has expired
     * @throws {NotBeforeError} When token is not active yet
     */
    async verifyAsync<T extends object>(token: string): Promise<T> {
        return await this.jwtService.verifyAsync(token, {
            secret: this.configService.get<string>('SECRET'),
        });
    }

    /**
     * Signs a payload to create a JWT token with the specified expiration time.
     * 
     * @param payload - The data to encode in the token
     * @param expiresIn - Token expiration time (e.g., '1h', '30m', '7d')
     * @returns Promise containing the signed JWT token string
     */
    async signAsync<T extends object>(payload: T & { purpose?: string }, expiresIn: string): Promise<string> {
        return this.jwtService.signAsync(payload, {
            secret: this.configService.get<string>('SECRET'),
            expiresIn: expiresIn,
        });
    }
}
