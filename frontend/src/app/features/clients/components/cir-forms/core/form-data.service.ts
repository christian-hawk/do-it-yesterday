import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root'
})
export class FormDataService {
    private _formData$ = new BehaviorSubject<Map<string, any>>(new Map());

    get formData$(): Observable<Map<string, any>> {
        return this._formData$.asObservable();
    }

    updateSectionData(sectionId: string, data: any): void {
        console.log(`FormDataService.updateSectionData(${sectionId}):`, data);
        const currentData = this._formData$.value;
        const existingData = currentData.get(sectionId);

        if (JSON.stringify(existingData) !== JSON.stringify(data)) {
            currentData.set(sectionId, data);
            this._formData$.next(new Map(currentData));
            console.log('FormData updated, current map:', this._formData$.value);
        }
    }

    getSectionData(sectionId: string): any {
        return this._formData$.value.get(sectionId) || null;
    }

    getFormData(): any {
        const data = this._formData$.value;
        const result: any = {};

        data.forEach((value, key) => {
            result[key] = value;
        });

        return result;
    }

    getFormDataAsMap(): Map<string, any> {
        return new Map(this._formData$.value);
    }

    resetForm(): void {
        console.log('FormDataService.resetForm() - clearing all form data');
        this._formData$.next(new Map());
    }

    removeSectionData(sectionId: string): void {
        console.log(`FormDataService.removeSectionData(${sectionId})`);
        const currentData = this._formData$.value;
        currentData.delete(sectionId);
        this._formData$.next(new Map(currentData));
    }

    hasDataInSection(sectionId: string): boolean {
        const data = this._formData$.value.get(sectionId);
        if (!data) return false;

        if (Array.isArray(data)) {
            return data.length > 0;
        }

        return Object.keys(data).some(key => {
            const value = data[key];
            return value !== null && value !== undefined && value !== '';
        });
    }

    collectSectionData(formData: any, sectionPrefix: string): any[] {
        const sectionData: any[] = [];

        Object.keys(formData).forEach(sectionId => {
            if (sectionId.startsWith(sectionPrefix)) {
                const data = formData[sectionId];
                if (data && typeof data === 'object') {
                    const hasData = Object.keys(data).some(key => {
                        const value = data[key];
                        return value !== null && value !== undefined && value !== '';
                    });

                    if (hasData) {
                        sectionData.push(data);
                    }
                }
            }
        });

        return sectionData;
    }
} 