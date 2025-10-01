import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsString, IsOptional } from 'class-validator';
import boolString from 'boolstring';

export class AppConfigDto {
    @IsInt()
    @Type(() => Number)
    port: number;

    @IsString()
    @Type(() => String)
    nodeEnv: string;

    @IsString()
    @Type(() => String)
    dbHost: string;

    @IsInt()
    @Type(() => Number)
    dbPort: number;

    @IsString()
    @Type(() => String)
    dbUsername: string;

    @IsString()
    @Type(() => String)
    dbPassword: string;

    @IsString()
    @Type(() => String)
    dbDatabase: string;

    @IsString()
    @Type(() => String)
    secret: string;

    @IsInt()
    @Type(() => Number)
    saltRounds: number;

    @IsInt()
    @Type(() => Number)
    argon2MemoryCost: number;

    @IsInt()
    @Type(() => Number)
    argon2TimeCost: number;

    @IsInt()
    @Type(() => Number)
    argon2Parallelism: number;

    @IsString()
    @Type(() => String)
    jwtAccessExpiration: string;

    @IsString()
    @Type(() => String)
    jwtRefreshShortExpiration: string;

    @IsString()
    @Type(() => String)
    jwtRefreshLongExpiration: string;

    @IsString()
    @Type(() => String)
    authSessionTokenExpiration: string;

    @IsInt()
    @Type(() => Number)
    passwordResetExpirationMinutes: number;

    @IsBoolean()
    @Transform(({ value }) => boolString(String(value)))
    mfaRequired: boolean;

    @IsBoolean()
    @Transform(({ value }) => boolString(String(value)))
    deviceVerificationRequired: boolean;

    @IsInt()
    @Type(() => Number)
    userMaxSmsMfaMethods: number;

    @IsInt()
    @Type(() => Number)
    throttlerTtl: number;

    @IsInt()
    @Type(() => Number)
    throttlerLimit: number;

    @IsInt()
    @Type(() => Number)
    smsOtpValidityMinutes: number;

    @IsInt()
    @Type(() => Number)
    minPasswordLength: number;

    @IsInt()
    @Type(() => Number)
    passwordHistoryLimit: number;

    @IsInt()
    @Type(() => Number)
    passwordExpirationDays: number;

    @IsBoolean()
    @Transform(({ value }) => boolString(String(value)))
    debug: boolean;

    @IsOptional()
    @IsString()
    @Type(() => String)
    twilioAccountSid?: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    twilioAuthToken?: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    twilioApiKey?: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    twilioApiSecret?: string;

    @IsOptional()
    @IsString()
    @Type(() => String)
    twilioVerifyServiceSid?: string;

    @IsString()
    @Type(() => String)
    loopsApiKey?: string;

    @IsString()
    @Type(() => String)
    loopsDeviceVerificationTemplateId?: string;

    @IsString()
    @Type(() => String)
    loopsEmailVerificationTemplateId?: string;

    @IsString()
    @Type(() => String)
    loopsPasswordResetTemplateId?: string;

    @IsString()
    @Type(() => String)
    frontendUrl?: string;
}
