import { Injectable } from '@nestjs/common';
import { Observable, Subject } from 'rxjs';

export interface SseEvent {
    id?: string;
    data: any;
    timestamp?: Date;
}

@Injectable()
export class EventsService {
    private eventSubject = new Subject<SseEvent>();

    sendEvent(event: SseEvent): void {
        const eventWithTimestamp = {
            ...event,
            timestamp: event.timestamp || new Date(),
            id: event.id || Date.now().toString(),
        };
        this.eventSubject.next(eventWithTimestamp);
    }

    getEventStream(): Observable<SseEvent> {
        return this.eventSubject.asObservable();
    }
}
