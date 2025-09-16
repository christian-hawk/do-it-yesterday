import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '@qc/modules/users/entities';
import { RbacService } from './services/rbac.service';
import { RbacGuard } from './guards/rbac.guard';
import { RbacController } from './controllers/rbac.controller';

@Module({
    imports: [TypeOrmModule.forFeature([UserEntity])],
    controllers: [RbacController],
    providers: [
        // Services
        RbacService,

        // Guards
        RbacGuard,
    ],
    exports: [
        // Export services for use in other modules
        RbacService,
        RbacGuard,
    ],
})
export class RbacModule {}
