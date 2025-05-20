import { Injectable } from '@angular/core';
import FingerprintJS from '@fingerprintjs/fingerprintjs';
import { BehaviorSubject, Observable, from } from 'rxjs';
import { map, shareReplay, take } from 'rxjs/operators';

@Injectable({
    providedIn: 'root',
})
export class FingerprintService {
    private fingerprint$ = new BehaviorSubject<string | null>(null);
    private agent: Promise<any> | null = null;

    constructor() {
        this.initializeFingerprint().then();
    }

    private async initializeFingerprint(): Promise<void> {
        if (!this.agent) {
            this.agent = FingerprintJS.load();
        }

        try {
            const agent = await this.agent;
            const result = await agent.get();
            this.fingerprint$.next(result.visitorId);
        } catch (error) {
            console.error('Error initializing fingerprint:', error);
            this.fingerprint$.next(null);
        }
    }

    getFingerprint(): Observable<string | null> {
        if (!this.fingerprint$.getValue()) {
            return from(this.initializeFingerprint()).pipe(
                take(1),
                map(() => this.fingerprint$.getValue()),
                shareReplay(1),
            );
        }
        return this.fingerprint$.asObservable();
    }
}
