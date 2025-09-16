import { CanActivate, ExecutionContext, Injectable, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CaslAbilityFactory } from '../casl-ability.factory';
import { CHECK_ABILITIES_KEY, RequiredRule } from '../decorators';
import { UserBasicInfo } from '@qc/modules/users';
import { MongoAbility } from '@casl/ability';

@Injectable()
export class CaslAbilityGuard implements CanActivate {
    constructor(
        private reflector: Reflector,
        private caslAbilityFactory: CaslAbilityFactory,
    ) {}

    async canActivate(context: ExecutionContext): Promise<boolean> {
        const rules = this.reflector.get<RequiredRule[]>(CHECK_ABILITIES_KEY, context.getHandler()) || [];

        if (!rules || rules.length === 0) {
            return true;
        }

        const { user }: { user: UserBasicInfo } = context.switchToHttp().getRequest();

        if (!user && rules.length > 0) {
            throw new UnauthorizedException('Authentication is required to access this resource.');
        }

        const ability: MongoAbility = await this.caslAbilityFactory.createForUser(user);

        const allChecksPassed = rules.every((rule) => {
            return ability.can(rule.action, rule.subject);
        });

        if (!allChecksPassed) {
            throw new ForbiddenException('You do not have permission to perform this action.');
        }

        return true;
    }
}
