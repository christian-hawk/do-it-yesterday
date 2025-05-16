import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '@qc/modules/auth/auth.module';
import { UserService } from './services';
import { UserEntity } from './entities';
import { UserRepository } from './repositories';
import { UsersController } from './controllers';
import { defineUserAbilities } from './permissions/user.permissions';

export const userRulesProvider = { provide: 'UserRules', useValue: defineUserAbilities };

@Module({
    imports: [TypeOrmModule.forFeature([UserEntity]), forwardRef(() => AuthModule)],
    controllers: [UsersController],
    providers: [UserService, UserRepository, userRulesProvider],
    exports: [UserService, userRulesProvider],
})
export class UsersModule {}
