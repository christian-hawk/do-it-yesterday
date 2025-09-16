import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EventsModule } from '@qc/modules/events/events.module';
import { NotificationsModule } from '@qc/modules/notifications';
import { UserService } from './services';
import { UserEntity } from './entities';
import { UserRepository } from './repositories';
import { UsersController } from './controllers';
import { defineUserAbilities } from './permissions/user.permissions';

export const userRulesProvider = { provide: 'UserRules', useValue: defineUserAbilities };

@Module({
    imports: [TypeOrmModule.forFeature([UserEntity]), EventsModule, NotificationsModule],
    controllers: [UsersController],
    providers: [UserService, UserRepository, userRulesProvider],
    exports: [UserService, UserRepository, userRulesProvider],
})
export class UsersModule {}
