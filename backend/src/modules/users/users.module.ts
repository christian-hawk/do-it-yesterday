import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersService } from './users.service';
import { UserEntity } from './entities/user.entity';
import { UsersRepository } from './users.repository';
import { UsersController } from './users.controller';
import { defineUserAbilities } from './permissions/user.permissions';

export const userRulesProvider = { provide: 'UserRules', useValue: defineUserAbilities };

@Module({
    imports: [TypeOrmModule.forFeature([UserEntity])],
    controllers: [UsersController],
    providers: [UsersService, UsersRepository, userRulesProvider],
    exports: [UsersService, userRulesProvider],
})
export class UsersModule {}
