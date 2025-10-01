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
        [ConfigKey.LOOPS_API_KEY]: env.LOOPS_API_KEY,
        [ConfigKey.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID]: env.LOOPS_DEVICE_VERIFICATION_TEMPLATE_ID,
        [ConfigKey.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID]: env.LOOPS_EMAIL_VERIFICATION_TEMPLATE_ID,
        [ConfigKey.LOOPS_PASSWORD_RESET_TEMPLATE_ID]: env.LOOPS_PASSWORD_RESET_TEMPLATE_ID,
        [ConfigKey.FRONTEND_URL]: env.FRONTEND_URL,
        [ConfigKey.HSTS_MAX_AGE]: env.HSTS_MAX_AGE || '31536000', // 1 year default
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
