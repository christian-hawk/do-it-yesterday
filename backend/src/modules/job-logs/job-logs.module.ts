import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JobLogsService } from './job-logs.service';
import { JobLogsController } from './job-logs.controller';

@Module({
    imports: [ConfigModule],
    controllers: [JobLogsController],
    providers: [JobLogsService],
    exports: [JobLogsService],
})
export class JobLogsModule {}
