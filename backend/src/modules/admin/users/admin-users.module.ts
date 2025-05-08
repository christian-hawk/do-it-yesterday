import { Module } from '@nestjs/common';
import { AdminUsersController } from './admin-users.controller';
import { AdminUsersService } from './admin-users.service';
import { UsersModule } from '@qc/modules/users/users.module';
import { AuthModule } from '@qc/modules/auth/auth.module';
import { CommonModule } from '@qc/modules/common/common.module';

@Module({
    imports: [UsersModule, AuthModule, CommonModule],
    controllers: [AdminUsersController],
    providers: [AdminUsersService],
    exports: [AdminUsersService],
})
export class AdminUsersModule {}
