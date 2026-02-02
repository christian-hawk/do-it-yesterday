import { Controller, ForbiddenException, MessageEvent, Sse } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ConfigKey } from '@qc/core/enums';
import { map, Observable } from 'rxjs';
import { EventsService, SseEvent } from './events.service';

@Controller('events')
export class EventsController {
    constructor(
        private readonly eventsService: EventsService,
        private readonly configService: ConfigService,
    ) {}

    @Sse('stream')
    streamEvents(): Observable<MessageEvent> {
        if (this.configService.get<string>(ConfigKey.DEBUG) !== 'true') {
            throw new ForbiddenException();
        }
        return this.eventsService.getEventStream().pipe(
            map(
                (event: SseEvent) =>
                    ({
                        id: event.id,
                        data: JSON.stringify(event.data),
                        retry: 5000,
                    }) as MessageEvent,
            ),
        );
    }
}
