import { RuntimeException } from '@nestjs/core/errors/exceptions';
import { AppConfigDto } from '../dto';
import { ConfigKey } from '../enums';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';

export default async () => {
    const env = process.env;
    const appConfig = {
        [ConfigKey.NODE_ENV]: env.NODE_ENV || 'development',
        [ConfigKey.PORT]: env.PORT || 3000,
        [ConfigKey.DB_HOST]: env.DB_HOST,
        [ConfigKey.DB_PORT]: env.DB_PORT,
        [ConfigKey.DB_USERNAME]: env.DB_USERNAME,
        [ConfigKey.DB_PASSWORD]: env.DB_PASSWORD,
        [ConfigKey.DB_DATABASE]: env.DB_DATABASE,
        [ConfigKey.SECRET]: env.SECRET,
        [ConfigKey.SALT_ROUNDS]: env.SALT_ROUNDS,
        [ConfigKey.ARGON2_MEMORY_COST]: env.ARGON2_MEMORY_COST || '65536',
        [ConfigKey.ARGON2_TIME_COST]: env.ARGON2_TIME_COST || '3',
        [ConfigKey.ARGON2_PARALLELISM]: env.ARGON2_PARALLELISM || '1',
        [ConfigKey.JWT_ACCESS_EXPIRATION]: env.JWT_ACCESS_EXPIRATION || '5m',
        [ConfigKey.JWT_REFRESH_SHORT_EXPIRATION]: env.JWT_REFRESH_SHORT_EXPIRATION || '15m',
        [ConfigKey.JWT_REFRESH_LONG_EXPIRATION]: env.JWT_REFRESH_LONG_EXPIRATION || '7d',
        [ConfigKey.AUTH_SESSION_TOKEN_EXPIRATION]: env.AUTH_SESSION_TOKEN_EXPIRATION || '10m',
        [ConfigKey.VERIFICATION_TOKEN_EXPIRATION]: env.VERIFICATION_TOKEN_EXPIRATION || '24h',
        [ConfigKey.PASSWORD_RESET_EXPIRATION_MINUTES]: env.PASSWORD_RESET_EXPIRATION_MINUTES,
        [ConfigKey.MFA_REQUIRED]: env.MFA_REQUIRED || 'true',
        [ConfigKey.DEVICE_VERIFICATION_REQUIRED]: env.DEVICE_VERIFICATION_REQUIRED || 'true',
        [ConfigKey.USER_MAX_SMS_MFA_METHODS]: env.USER_MAX_SMS_MFA_METHODS || 3,
        [ConfigKey.THROTTLER_TTL]: env.THROTTLER_TTL || 60,
        [ConfigKey.THROTTLER_LIMIT]: env.THROTTLER_LIMIT || 10,
        [ConfigKey.SMS_OTP_VALIDITY_MINUTES]: env.SMS_OTP_VALIDITY_MINUTES || 10,
        [ConfigKey.PASSWORD_MIN_LENGTH]: env.PASSWORD_MIN_LENGTH || 12,
        [ConfigKey.PASSWORD_HISTORY_LIMIT]: env.PASSWORD_HISTORY_LIMIT || 10,
        [ConfigKey.PASSWORD_EXPIRATION_DAYS]: env.PASSWORD_EXPIRATION_DAYS || 90,
        [ConfigKey.DEBUG]: env.DEBUG || 'false',
        [ConfigKey.TWILIO_ACCOUNT_SID]: env.TWILIO_ACCOUNT_SID,
        [ConfigKey.TWILIO_AUTH_TOKEN]: env.TWILIO_AUTH_TOKEN,
        [ConfigKey.TWILIO_API_KEY]: env.TWILIO_API_KEY,
        [ConfigKey.TWILIO_API_SECRET]: env.TWILIO_API_SECRET,
        [ConfigKey.TWILIO_VERIFY_SERVICE_SID]: env.TWILIO_VERIFY_SERVICE_SID,
        [ConfigKey.TWILIO_FROM_NUMBER]: env.TWILIO_FROM_NUMBER,
        [ConfigKey.TWILIO_ENABLED]: env.TWILIO_ENABLED || 'true',
        [ConfigKey.LOOPS_API_KEY]: env.LOOPS_API_KEY,
        [ConfigKey.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID]: env.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID,
        [ConfigKey.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID]: env.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID,
        [ConfigKey.LOOPS_PASSWORD_RESET_TEMPLATE_ID]: env.LOOPS_PASSWORD_RESET_TEMPLATE_ID,
        [ConfigKey.LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID]: env.LOOPS_DISPOSITION_PDF_EMAIL_TEMPLATE_ID,
        [ConfigKey.LOOPS_NOTIFICATION_TEMPLATE_ID]: env.LOOPS_NOTIFICATION_TEMPLATE_ID,
        [ConfigKey.LOOPS_SECURITY_NOTIFICATION_TEMPLATE_ID]: env.LOOPS_SECURITY_NOTIFICATION_TEMPLATE_ID,
        [ConfigKey.FRONTEND_URL]: env.FRONTEND_URL,
        [ConfigKey.HSTS_MAX_AGE]: env.HSTS_MAX_AGE || '31536000', // 1 year default

        // AWS SQS
        [ConfigKey.AWS_SQS_NOTIFICATION_QUEUE_URL]: env.AWS_SQS_NOTIFICATION_QUEUE_URL,
        [ConfigKey.AWS_SQS_NOTIFICATION_DLQ_URL]: env.AWS_SQS_NOTIFICATION_DLQ_URL,
        [ConfigKey.AWS_REGION]: env.AWS_REGION || 'eu-central-1',
        [ConfigKey.AWS_ACCESS_KEY_ID]: env.AWS_ACCESS_KEY_ID,
        [ConfigKey.AWS_SECRET_ACCESS_KEY]: env.AWS_SECRET_ACCESS_KEY,
        [ConfigKey.AWS_SESSION_TOKEN]: env.AWS_SESSION_TOKEN,

        // WebSocket
        [ConfigKey.WEBSOCKET_PORT]: env.WEBSOCKET_PORT || env.PORT || 3001,
        [ConfigKey.WEBSOCKET_PATH]: env.WEBSOCKET_PATH || '/notifications/socket',
        [ConfigKey.WEBSOCKET_CORS_ORIGIN]: env.WEBSOCKET_CORS_ORIGIN || 'http://localhost:4200',

        // Notification Configuration
        [ConfigKey.NOTIFICATION_SQS_BATCH_SIZE]: env.NOTIFICATION_SQS_BATCH_SIZE || 10,
        [ConfigKey.NOTIFICATION_SQS_POLL_INTERVAL]: env.NOTIFICATION_SQS_POLL_INTERVAL || 20000,
        [ConfigKey.NOTIFICATION_SQS_VISIBILITY_TIMEOUT]: env.NOTIFICATION_SQS_VISIBILITY_TIMEOUT || 30,
        [ConfigKey.NOTIFICATION_SQS_MAX_RETRIES]: env.NOTIFICATION_SQS_MAX_RETRIES || 3,
        [ConfigKey.NOTIFICATION_TTL_DAYS]: env.NOTIFICATION_TTL_DAYS || 90,
        [ConfigKey.SECURITY_DIGEST_ENABLED]: env.SECURITY_DIGEST_ENABLED || 'true',
        [ConfigKey.SECURITY_DIGEST_CRON]: env.SECURITY_DIGEST_CRON || '0 8 * * *',
    };

    const appConfigInstance = plainToInstance(AppConfigDto, appConfig);

    await validate(appConfigInstance).then((errors) => {
        if (errors.length > 0) {
            console.log(errors);
            throw new RuntimeException('AppConfig validation failed.');
        } else {
            console.log('AppConfig validation succeed.');
        }
    });
    return appConfigInstance;
};
