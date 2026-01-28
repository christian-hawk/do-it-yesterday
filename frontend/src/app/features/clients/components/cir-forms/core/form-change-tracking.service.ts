import { Injectable } from '@angular/core';

export interface SectionOperation {
    type: 'create' | 'update' | 'associate' | 'disassociate' | 'delete';
    sectionId: string;
    data?: any;
    entityId?: string;
}

@Injectable({
    providedIn: 'root',
})
export class FormChangeTrackingService {
    private originalData = new Map<string, any>();
    private changeTracker = new Map<string, boolean>();
    private removedSections = new Map<string, any>();

    private operations = new Map<string, SectionOperation[]>();

    private newSections = new Set<string>();

    setBaselineData(data: Map<string, any>): void {
        this.originalData.clear();
        this.changeTracker.clear();
        this.newSections.clear();

        data.forEach((value, key) => {
            this.originalData.set(key, this.deepClone(value));
            this.changeTracker.set(key, false);
        });
    }

    trackSectionChange(sectionId: string, currentData: any): void {
        const originalData = this.originalData.get(sectionId);
        const hasChanged = !this.deepEqual(originalData, currentData);

        this.changeTracker.set(sectionId, hasChanged);

        if (hasChanged) {
            const isNew = this.newSections.has(sectionId) || !originalData;
            this.trackOperation(sectionId, isNew ? 'create' : 'update', currentData);
        }
    }

    trackSectionRemoval(sectionId: string, sectionData: any): void {
        this.removedSections.set(sectionId, sectionData);

        const entityId = sectionData?.id || sectionData?.entityContactId;
        this.trackOperation(sectionId, 'delete', sectionData, entityId);
    }


    markAsNewSection(sectionId: string): void {
        this.newSections.add(sectionId);
    }

 
    trackOperation(sectionId: string, type: SectionOperation['type'], data?: any, entityId?: string): void {
        const sectionType = this.getSectionType(sectionId);
        if (!this.operations.has(sectionType)) {
            this.operations.set(sectionType, []);
        }

        const ops = this.operations.get(sectionType)!;

        const filtered = ops.filter(op => op.sectionId !== sectionId);

        filtered.push({ type, sectionId, data, entityId });
        this.operations.set(sectionType, filtered);
    }

   
    getOperations(sectionType: string): SectionOperation[] {
        return this.operations.get(sectionType) || [];
    }

  
    getAllOperations(): Map<string, SectionOperation[]> {
        return new Map(this.operations);
    }

  
    clearOperations(): void {
        this.operations.clear();
        this.newSections.clear();
    }

   
    getRemovedSections(): Map<string, any> {
        return new Map(this.removedSections);
    }

   
    private getSectionType(sectionId: string): string {
        const match = sectionId.match(/^([a-z-]+)/);
        return match ? match[1] : sectionId;
    }

    isSectionChanged(sectionId: string): boolean {
        return this.changeTracker.get(sectionId) || false;
    }

    getChangedSections(): string[] {
        const changedSections: string[] = [];
        this.changeTracker.forEach((hasChanged, sectionId) => {
            if (hasChanged) {
                changedSections.push(sectionId);
            }
        });
        return changedSections;
    }

    hasAnyChanges(): boolean {
        return Array.from(this.changeTracker.values()).some((changed) => changed);
    }

    resetChangeTracking(): void {
        this.originalData.clear();
        this.changeTracker.clear();
        this.removedSections.clear();
    }

    private deepClone(obj: any): any {
        if (obj === null || typeof obj !== 'object') return obj;
        if (obj instanceof Date) return new Date(obj.getTime());
        if (obj instanceof Array) return obj.map((item) => this.deepClone(item));
        if (typeof obj === 'object') {
            const cloned: any = {};
            for (const key in obj) {
                if (obj.hasOwnProperty(key)) {
                    cloned[key] = this.deepClone(obj[key]);
                }
            }
            return cloned;
        }
        return obj;
    }

    private deepEqual(obj1: any, obj2: any): boolean {
        if (obj1 === obj2) return true;
        if (obj1 == null || obj2 == null) return obj1 === obj2;
        if (obj1 instanceof Date && obj2 instanceof Date) return obj1.getTime() === obj2.getTime();
        if (typeof obj1 !== typeof obj2) return false;
        if (typeof obj1 !== 'object') return obj1 === obj2;

        if (Array.isArray(obj1) !== Array.isArray(obj2)) return false;

        if (Array.isArray(obj1)) {
            if (obj1.length !== obj2.length) return false;
            for (let i = 0; i < obj1.length; i++) {
                if (!this.deepEqual(obj1[i], obj2[i])) return false;
            }
            return true;
        }

        const keys1 = Object.keys(obj1);
        const keys2 = Object.keys(obj2);

        if (keys1.length !== keys2.length) return false;

        for (const key of keys1) {
            if (!keys2.includes(key)) return false;
            if (!this.deepEqual(obj1[key], obj2[key])) return false;
        }

        return true;
    }
}
