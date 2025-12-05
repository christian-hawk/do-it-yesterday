import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '@qc/modules/events/events.module';
import { NotificationsModule } from '@qc/modules/notifications';
import { AuthModule } from '@qc/modules/auth';
import { UserService, UserSignatureService } from './services';
import { UserEntity, UserSignatureEntity } from './entities';
import { UserRepository } from './repositories';
import { UsersController, UserSignatureController } from './controllers';
import { CommonModule as NestCommonModule } from '@qc/modules/common/common.module';
import { AuditModule } from '@qc/modules/audit/audit.module';
import { defineUserAbilities } from './permissions/user.permissions';

export const userRulesProvider = { provide: 'UserRules', useValue: defineUserAbilities };

@Module({
    imports: [
        TypeOrmModule.forFeature([UserEntity, UserSignatureEntity]),
        EventsModule,
        NotificationsModule,
        NestCommonModule,
        forwardRef(() => AuditModule),
        forwardRef(() => AuthModule),
    ],
    controllers: [UsersController, UserSignatureController],
    providers: [UserService, UserSignatureService, UserRepository, userRulesProvider],
    exports: [UserService, UserSignatureService, UserRepository, userRulesProvider],
})
export class UsersModule {}
