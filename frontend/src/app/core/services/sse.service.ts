import { Injectable, NgZone } from '@angular/core';
import { Subject, BehaviorSubject } from 'rxjs';
import { APP_CONFIG } from '../../../environments/environment';

export interface SseEvent {
    id?: string;
    data: any;
    timestamp?: Date;
}

export interface ConnectionStatus {
    connected: boolean;
    error?: string;
    lastEventTime?: Date;
}

@Injectable({
    providedIn: 'root',
})
export class SseService {
    private eventSource: EventSource | null = null;
    private eventSubject = new Subject<SseEvent>();
    private connectionStatus = new BehaviorSubject<ConnectionStatus>({ connected: false });

    private readonly baseUrl = APP_CONFIG.apiUrl || 'http://localhost:3000/api/v1';

    constructor(private ngZone: NgZone) {}

    connect(): void {
        this.disconnect();

        const url = `${this.baseUrl}/events/stream`;

        this.eventSource = new EventSource(url, { withCredentials: true });

        this.eventSource.onopen = () => {
            this.ngZone.run(() => {
                this.connectionStatus.next({ connected: true });
                console.log('SSE connection opened');
            });
        };

        this.eventSource.onmessage = (event) => {
            this.ngZone.run(() => {
                try {
                    const data = JSON.parse(event.data);
                    const sseEvent: SseEvent = {
                        id: event.lastEventId,
                        data: data,
                        timestamp: new Date(),
                    };

                    this.eventSubject.next(sseEvent);
                    this.connectionStatus.next({
                        connected: true,
                        lastEventTime: new Date(),
                    });
                    console.warn('#####################################');
                    console.warn('ℹ️', sseEvent.data.data);
                    console.warn('#####################################');
                } catch (error) {
                    console.error('Error parsing SSE event:', error);
                }
            });
        };

        this.eventSource.onerror = (error) => {
            this.ngZone.run(() => {
                console.error('SSE connection error:', error);
                this.connectionStatus.next({
                    connected: false,
                    error: 'Connection error',
                });
            });
        };
    }

    disconnect(): void {
        if (this.eventSource) {
            this.eventSource.close();
            this.eventSource = null;
            this.connectionStatus.next({ connected: false });
            console.log('SSE connection closed');
        }
    }
}
