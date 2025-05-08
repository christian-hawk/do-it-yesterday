import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class JWTService {
    constructor(
        private readonly jwtService: JwtService,
        private readonly configService: ConfigService,
    ) {}

    async verifyAsync<T extends object>(token: string): Promise<T> {
        return await this.jwtService.verifyAsync(token, {
            secret: this.configService.get<string>('SECRET'),
        });
    }

    async signAsync<T extends object>(payload: T & { purpose?: string }, expiresIn: string): Promise<string> {
        return this.jwtService.signAsync(payload, {
            secret: this.configService.get<string>('SECRET'),
            expiresIn: expiresIn,
        });
    }
}
