import { SetMetadata } from '@nestjs/common';
import { CaslAction } from '../enums';
import { AppSubjects } from '../types';

export interface RequiredRule {
    action: CaslAction;
    subject: AppSubjects;
}

export const CHECK_ABILITIES_KEY = 'check_abilities';
export const CheckAbilities = (...requirements: RequiredRule[]) => SetMetadata(CHECK_ABILITIES_KEY, requirements);
