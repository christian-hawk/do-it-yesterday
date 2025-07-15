import { Injectable } from '@angular/core';

@Injectable({
    providedIn: 'root',
})
export class FormChangeTrackingService {
    private originalData = new Map<string, any>();
    private changeTracker = new Map<string, boolean>();
    private removedSections = new Map<string, any>();

    setBaselineData(data: Map<string, any>): void {
        this.originalData.clear();
        this.changeTracker.clear();

        data.forEach((value, key) => {
            this.originalData.set(key, this.deepClone(value));
            this.changeTracker.set(key, false);
        });

        console.log(
            'FormChangeTrackingService.setBaselineData() - baseline data set for change tracking:',
            this.originalData,
        );
    }

    trackSectionChange(sectionId: string, currentData: any): void {
        const originalData = this.originalData.get(sectionId);
        const hasChanged = !this.deepEqual(originalData, currentData);

        this.changeTracker.set(sectionId, hasChanged);

        // console.log(`🔍 FormChangeTrackingService.trackSectionChange() - Section ${sectionId}:`, {
        //     hasChanged: hasChanged,
        //     original: originalData,
        //     current: currentData,
        // });

        // if (hasChanged) {
        //     console.log(`✅ FormChangeTrackingService.trackSectionChange() - Section ${sectionId} has changes`);
        // } else {
        //     console.log(`❌ FormChangeTrackingService.trackSectionChange() - Section ${sectionId} has NO changes`);
        // }
    }

    trackSectionRemoval(sectionId: string, sectionData: any): void {
        console.log(`FormChangeTrackingService.trackSectionRemoval() - Section ${sectionId} removed:`, sectionData);
        this.removedSections.set(sectionId, sectionData);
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

    getRemovedSections(): Map<string, any> {
        return new Map(this.removedSections);
    }

    hasAnyChanges(): boolean {
        return Array.from(this.changeTracker.values()).some((changed) => changed);
    }

    resetChangeTracking(): void {
        console.log('FormChangeTrackingService.resetChangeTracking() - clearing change tracking');
        this.originalData.clear();
        this.changeTracker.clear();
        this.removedSections.clear();
    }

    getOriginalData(sectionId: string): any {
        return this.originalData.get(sectionId);
    }

    getAllOriginalData(): Map<string, any> {
        return new Map(this.originalData);
    }

    getChangeTracker(): Map<string, boolean> {
        return new Map(this.changeTracker);
    }

    getChangeSummary(): {
        totalSections: number;
        changedSections: number;
        changedSectionIds: string[];
    } {
        const changedSectionIds = this.getChangedSections();
        return {
            totalSections: this.changeTracker.size,
            changedSections: changedSectionIds.length,
            changedSectionIds,
        };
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
