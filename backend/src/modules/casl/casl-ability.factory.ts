import { Injectable, Inject } from '@nestjs/common';
import { AbilityBuilder, createMongoAbility } from '@casl/ability';
import { AppSubjects, CaslPermissionRule, AppAbility } from './types';
import { CASL_RULES_PROVIDER } from './casl.contants';
import { AnyObject } from '@casl/ability/dist/types/types';
import { UserBasicInfo } from '@qc/modules/users';

@Injectable()
export class CaslAbilityFactory {
    constructor(
        @Inject(CASL_RULES_PROVIDER)
        private readonly ruleProviders: CaslPermissionRule[],
    ) {}

    createForUser(user: UserBasicInfo | undefined): AppAbility {
        const builder = new AbilityBuilder<AppAbility>(createMongoAbility);

        if (user) {
            this.ruleProviders.forEach((provider) => {
                provider(user, builder);
            });
        }

        return builder.build({
            detectSubjectType: (subject) => {
                if (subject && typeof subject === 'object' && subject.constructor !== Object) {
                    return (subject as AnyObject).constructor.name;
                }
                return subject as unknown as Extract<AppSubjects, string>;
            },
        });
    }
}
