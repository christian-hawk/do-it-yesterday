import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SopEntity } from './entities';
import { SopRepository } from './repositories';
import { SopService } from './services';
import { SopController } from './controllers';

@Module({
    imports: [
        TypeOrmModule.forFeature([SopEntity]),
    ],
    controllers: [SopController],
    providers: [
        SopRepository,
        SopService,
    ],
    exports: [SopService],
})
export class SopsModule {} 