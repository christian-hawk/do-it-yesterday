import { Injectable, signal } from '@angular/core';

export enum CreationMode {
    NOT_SELECTED = 'not_selected',
    AI_ASSISTED = 'ai_assisted',
    MANUAL = 'manual',
}

@Injectable({
    providedIn: 'root',
})
export class CirCreationModeService {
    private creationModeSignal = signal<CreationMode>(CreationMode.NOT_SELECTED);

    get creationMode() {
        return this.creationModeSignal.asReadonly();
    }

    selectCreationMode(mode: 'ai_assisted' | 'manual'): void {
        this.creationModeSignal.set(mode === 'ai_assisted' ? CreationMode.AI_ASSISTED : CreationMode.MANUAL);
    }

    resetCreationMode(): void {
        this.creationModeSignal.set(CreationMode.NOT_SELECTED);
    }

    isMode(mode: CreationMode): boolean {
        return this.creationModeSignal() === mode;
    }
}
