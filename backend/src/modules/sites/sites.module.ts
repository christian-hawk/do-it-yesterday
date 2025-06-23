import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SiteEntity } from './entities';
import { SiteRepository } from './repositories';
import { SiteService } from './services';
import { SitesController } from './controllers';

@Module({
    imports: [TypeOrmModule.forFeature([SiteEntity])],
    controllers: [SitesController],
    providers: [SiteService, SiteRepository],
    exports: [SiteService],
})
export class SitesModule {} 