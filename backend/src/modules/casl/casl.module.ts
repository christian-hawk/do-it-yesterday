import { DynamicModule, Global, Module, Provider } from '@nestjs/common';
import { CaslAbilityFactory } from './casl-ability.factory';
import { CaslPermissionRule } from '@qc/modules/casl/types';
import { CASL_RULES_PROVIDER } from '@qc/modules/casl/casl.contants';
import { RbacModule } from '@qc/modules/rbac/rbac.module';

@Global()
@Module({})
export class CaslModule {
    static forRoot(ruleProviders: Provider<CaslPermissionRule>[]): DynamicModule {
        const aggregatedRulesProvider: Provider = {
            provide: CASL_RULES_PROVIDER,
            useFactory: (...providers: CaslPermissionRule[]) => {
                return providers.filter((p) => typeof p === 'function');
            },
            inject: ruleProviders.map((p) => (p as any).provide || p),
        };

        return {
            module: CaslModule,
            imports: [RbacModule],
            providers: [CaslAbilityFactory, ...ruleProviders, aggregatedRulesProvider],
            exports: [CaslAbilityFactory],
        };
    }
}
