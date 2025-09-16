import { Injectable, Inject } from '@nestjs/common';
import { AbilityBuilder, createMongoAbility } from '@casl/ability';
import { AppSubjects, CaslPermissionRule, AppAbility } from './types';
import { CASL_RULES_PROVIDER } from './casl.contants';
import { UserBasicInfo } from '@qc/modules/users';
import { RbacService } from '@qc/modules/rbac';
import { defineRbacAbilities, UserWithRoleInfo } from '@qc/modules/rbac/permissions/rbac-permissions';

@Injectable()
export class CaslAbilityFactory {
    constructor(
        @Inject(CASL_RULES_PROVIDER)
        private readonly ruleProviders: CaslPermissionRule[],
        private readonly rbacService: RbacService,
    ) {}

    async createForUser(user: UserBasicInfo | undefined): Promise<AppAbility> {
        const builder = new AbilityBuilder<AppAbility>(createMongoAbility);

        if (user) {
            // Get user's role for RBAC
            const userRole = await this.rbacService.getUserRole(user.id);

            if (userRole) {
                const userWithRoleInfo: UserWithRoleInfo = {
                    ...user,
                    role: userRole,
                };

                // Apply RBAC permissions first
                defineRbacAbilities(userWithRoleInfo, builder);
            }

            // Then apply legacy rule providers for backward compatibility
            this.ruleProviders.forEach((provider) => {
                provider(user, builder);
            });
        }

        return builder.build({
            detectSubjectType: (subject) => {
                if (subject && typeof subject === 'object' && subject.constructor !== Object) {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                    return (subject as any).constructor.name;
                }
                return subject as unknown as Extract<AppSubjects, string>;
            },
        });
    }

    // Keep the synchronous version for backward compatibility
    createForUserSync(user: UserBasicInfo | undefined): AppAbility {
        const builder = new AbilityBuilder<AppAbility>(createMongoAbility);

        if (user) {
            this.ruleProviders.forEach((provider) => {
                provider(user, builder);
            });
        }

        return builder.build({
            detectSubjectType: (subject) => {
                if (subject && typeof subject === 'object' && subject.constructor !== Object) {
                    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
                    return (subject as any).constructor.name;
                }
                return subject as unknown as Extract<AppSubjects, string>;
            },
        });
    }
}
