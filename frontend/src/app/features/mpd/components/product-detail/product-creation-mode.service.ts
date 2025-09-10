import { Injectable, signal } from '@angular/core';

export type CreationMode = 'not_selected' | 'ai_assisted' | 'manual';

@Injectable({
    providedIn: 'root',
})
export class ProductCreationModeService {
    creationMode = signal<CreationMode>('not_selected');

    selectCreationMode(mode: CreationMode): void {
        this.creationMode.set(mode);
    }

    resetCreationMode(): void {
        this.creationMode.set('not_selected');
    }
}
