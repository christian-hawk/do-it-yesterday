import { NestFactory, Reflector } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { AppModule } from './app.module';
import { ValidationPipe, ClassSerializerInterceptor } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ResponseTransformInterceptor } from '@qc/modules/common/interceptors/response-transform.interceptor';
import { NullByteSanitizerInterceptor } from '@qc/modules/common/interceptors/null-byte-sanitizer.interceptor';
import { StripRateLimitHeadersInterceptor } from '@qc/modules/common/interceptors/strip-ratelimit-headers.interceptor';
import { SanitizedNotFoundFilter } from '@qc/modules/common/filters/sanitized-not-found.filter';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from './core/enums';
import express from 'express';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);
    const configService = app.get(ConfigService);

    const expressApp = app.getHttpAdapter().getInstance() as express.Application;
    expressApp.set('trust proxy', true);
    expressApp.disable('x-powered-by');

    // Add security headers including HSTS
    expressApp.use((req, res, next) => {
        // Add HSTS header for HTTPS enforcement
        if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
            const hstsMaxAge = configService.get<string>(ConfigKey.HSTS_MAX_AGE) || '31536000';
            res.setHeader('Strict-Transport-Security', `max-age=${hstsMaxAge}; includeSubDomains; preload`);
        }

        // Add other security headers
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('X-Frame-Options', 'DENY');

        // Default strict CSP
        const isDevelopment = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev';

        // Get allowed frontend origins for CSP
        const defaultOrigins = isDevelopment
            ? [
                  'https://dev-qc-frontend.onteammateai.com',
                  'https://staging-qc-frontend.onteammateai.com',
                  'http://localhost:4200',
              ]
            : [
                  'https://dev-qc-frontend.onteammateai.com',
                  'https://staging-qc-frontend.onteammateai.com',
              ];
        const allowedOrigins = process.env.CORS_ORIGIN?.split(',') || defaultOrigins;

        // Build connect-src directive that includes allowed origins
        const connectSrc = `connect-src 'self' ${allowedOrigins.join(' ')} wss: https:`;

        // Base CSP without upgrade-insecure-requests for non-production environments
        const baseCSP = `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: https:; font-src 'self' data:; ${connectSrc}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none';`;

        // Only add upgrade-insecure-requests in production HTTPS environments
        const upgradeInsecure =
            (req.secure || req.headers['x-forwarded-proto'] === 'https') && !isDevelopment
                ? ' upgrade-insecure-requests;'
                : '';

        let csp = baseCSP + upgradeInsecure;

        // Relax style-src for Swagger UI
        if (req.path.startsWith('/api-docs')) {
            // Swagger UI requires 'unsafe-inline' for styles.
            // This is a scoped risk for the developer documentation page.
            // TODO: For enhanced security, consider self-hosting Swagger UI assets
            // and removing 'unsafe-inline' completely. This would involve serving
            // the Swagger UI static files from our own domain and adjusting the CSP
            // to only allow scripts and styles from 'self'.
            csp =
                `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:; ${connectSrc}; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none';` +
                upgradeInsecure;
        }

        res.setHeader('Content-Security-Policy', csp);
        res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

        next();
    });

    const isDevEnv = process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'dev';
    const corsDefaultOrigins = isDevEnv
        ? [
              'https://dev-qc-frontend.onteammateai.com',
              'https://staging-qc-frontend.onteammateai.com',
              'http://localhost:4200',
          ]
        : [
              'https://dev-qc-frontend.onteammateai.com',
              'https://staging-qc-frontend.onteammateai.com',
          ];
    app.enableCors({
        origin: process.env.CORS_ORIGIN?.split(',') || corsDefaultOrigins,
        methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
        credentials: true,
    });

    app.useGlobalPipes(
        new ValidationPipe({
            whitelist: true,
            forbidNonWhitelisted: true,
            transform: true,
            transformOptions: {
                enableImplicitConversion: true,
            },
        }),
    );
    app.setGlobalPrefix('api/v1', {
        exclude: ['/health'],
    });

    const clsService = app.get(ClsService);
    app.useGlobalInterceptors(new ClassSerializerInterceptor(app.get(Reflector)));
    app.useGlobalInterceptors(new ResponseTransformInterceptor(clsService));
    app.useGlobalInterceptors(new NullByteSanitizerInterceptor());
    app.useGlobalInterceptors(new StripRateLimitHeadersInterceptor());
    app.useGlobalFilters(new SanitizedNotFoundFilter());

    if (process.env.NODE_ENV !== 'production') {
        const swaggerConfig = new DocumentBuilder().setTitle('Q&C API').setDescription('').setVersion('1.0').build();
        const document = SwaggerModule.createDocument(app, swaggerConfig);
        SwaggerModule.setup('api-docs', app, document, {
            jsonDocumentUrl: 'api-docs/json',
            explorer: true,
            customSiteTitle: 'Q&C API Documentation',
        });
    }

    const port = process.env.PORT ?? 3000;
    const host = process.env.HOST === 'localhost' ? '127.0.0.1' : (process.env.HOST ?? '0.0.0.0');
    await app.listen(port, host);

    const displayHost = process.env.HOST === 'localhost' ? 'localhost' : host;
    console.log(`Application is running on: http://${displayHost}:${port}`);
    if (process.env.NODE_ENV !== 'production') {
        console.log(`Swagger documentation available at: http://${displayHost}:${port}/api-docs`);
    }
}

bootstrap().catch((error) => {
    console.error('Failed to start application:', error);
    process.exit(1);
});
