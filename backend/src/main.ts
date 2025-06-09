import { NestFactory, Reflector } from '@nestjs/core';
import { ClsService } from 'nestjs-cls';
import { AppModule } from './app.module';
import { ValidationPipe, ClassSerializerInterceptor } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ResponseTransformInterceptor } from '@qc/modules/common/interceptors/response-transform.interceptor';
import express from 'express';

async function bootstrap() {
    const app = await NestFactory.create(AppModule);

    const expressApp = app.getHttpAdapter().getInstance() as express.Application;
    expressApp.set('trust proxy', true);

    app.enableCors({
        origin: process.env.CORS_ORIGIN?.split(',') || [
            'https://dev-qc-frontend.onteammateai.com',
            'http://localhost:3000',
        ],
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

    const swaggerConfig = new DocumentBuilder().setTitle('Q&C API').setDescription('').setVersion('1.0').build();

    const document = SwaggerModule.createDocument(app, swaggerConfig);
    SwaggerModule.setup('api-docs', app, document, {
        jsonDocumentUrl: 'api-docs/json',
        explorer: true,
        customSiteTitle: 'Q&C API Documentation',
    });

    const port = process.env.PORT ?? 3000;
    await app.listen(port);
    console.log(`Application is running on: ${await app.getUrl()}`);
    console.log(`Swagger documentation available at: ${await app.getUrl()}/api-docs`);
}
bootstrap();
