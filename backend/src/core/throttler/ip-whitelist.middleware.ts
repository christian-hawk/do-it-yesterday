import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Request, Response, NextFunction } from 'express';

@Injectable()
export class IpWhitelistMiddleware implements NestMiddleware {
    private whitelistedIps: string[] = [];

    constructor(private configService: ConfigService) {
        this.whitelistedIps = this.configService.get<string[]>('throttler.whitelistedIps', []);
    }

    use(req: Request, res: Response, next: NextFunction) {
        const ip = req.ip || '';

        (req as any).throttlingSkip = false;

        if (this.whitelistedIps.includes(ip)) {
            (req as any).throttlingSkip = true;
        }

        next();
    }
}
