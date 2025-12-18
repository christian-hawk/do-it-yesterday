import { Component, OnInit, OnDestroy, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormGroup, FormControl, Validators } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { CalendarModule } from 'primeng/calendar';
import { TextareaModule } from 'primeng/textarea';
import { ButtonModule } from 'primeng/button';
import { BaseFormComponent } from '../core/base-form.component';
import { FormSectionType } from '../core/form-section.interface';
import { ClientRecordsService } from '../../../../../core/services/client-records.service';
import { CreateDocumentApprovalRequestDto, UpdateDocumentApprovalRequestDto } from '@qc/shared';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

@Component({
    selector: 'qc-document-approvals-form',
    standalone: true,
    imports: [CommonModule, ReactiveFormsModule, InputTextModule, CalendarModule, TextareaModule, ButtonModule],
    template: `
        <div class="space-y-6">
            <form [formGroup]="form" class="space-y-6">
                <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div class="form-field">
                        <label class="block text-sm mb-1"> Signer Name * </label>
                        <input
                            pInputText
                            formControlName="signerName"
                            placeholder="Enter signer name"
                            class="w-full"
                            [class.border-red-500]="hasFieldError('signerName')"
                            [readonly]="isReadOnly"
                        />
                        <div *ngIf="getFieldError('signerName')" class="text-rose-500 text-sm mt-1">
                            {{ getFieldError('signerName') }}
                        </div>
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Signed By (Digital ID) </label>
                        <input
                            pInputText
                            formControlName="signedBy"
                            placeholder="e.g., docusign-envelope-12345"
                            class="w-full"
                            [readonly]="isReadOnly"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Signing Time </label>
                        <p-calendar
                            formControlName="signingTime"
                            [showTime]="true"
                            [showSeconds]="false"
                            dateFormat="yy-mm-dd"
                            placeholder="Select date and time"
                            styleClass="w-full"
                            [readonlyInput]="isReadOnly"
                        />
                    </div>

                    <div class="form-field">
                        <label class="block text-sm mb-1"> Signature Hash </label>
                        <input
                            pInputText
                            formControlName="signatureHash"
                            placeholder="e.g., ds-envelope-hash-abc123"
                            class="w-full font-mono text-sm"
                            [readonly]="isReadOnly"
                        />
                    </div>

                    <div class="form-field col-span-full">
                        <label class="block text-sm mb-1"> Signing Reason </label>
                        <textarea
                            pTextarea
                            formControlName="signingReason"
                            placeholder="e.g., Approved for implementation"
                            class="w-full"
                            rows="3"
                            [readonly]="isReadOnly"
                        ></textarea>
                    </div>
                </div>

                
            </form>
        </div>
    `,
})
export class DocumentApprovalsFormComponent extends BaseFormComponent implements OnInit, OnDestroy {
    sectionId = FormSectionType.DOCUMENT_APPROVALS;
    private initialFormValue: any = null;

    isFormValid = computed(() => {
        return this.form.get('signerName')?.value?.trim();
    });

    createForm(): FormGroup {
        return this.fb.group({
            id: [''],
            signerName: ['', [Validators.required, Validators.maxLength(255)]],
            signedBy: ['', [Validators.maxLength(255)]],
            signingReason: [''],
            signingTime: [null],
            signatureHash: ['', [Validators.maxLength(255)]],
        });
    }

    override ngOnInit(): void {
        super.ngOnInit();
        this.setupValidationWatcher();
        this.checkInitialData();
        this.setupFormChangeDetection();
    }

    private checkInitialData(): void {
        if (this.initialData && this.initialData.id) {
            this.form.patchValue({
                id: this.initialData.id,
                signerName: this.initialData.signerName || '',
                signedBy: this.initialData.signedBy || '',
                signingReason: this.initialData.signingReason || '',
                signingTime: this.initialData.signingTime ? new Date(this.initialData.signingTime) : null,
                signatureHash: this.initialData.signatureHash || '',
            });
        } else {
            this.form.patchValue({
                signingTime: new Date(),
            });
        }
        this.initialFormValue = JSON.stringify(this.form.value);
        this.validationChange.emit(this.isFormValid());
    }

    private setupValidationWatcher(): void {
        this.form.statusChanges.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.validationChange.emit(this.isFormValid());
        });
    }

    private setupFormChangeDetection(): void {
       
        this.form.valueChanges
            .pipe(
                debounceTime(300), 
                distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)),
                takeUntil(this.destroy$)
            )
            .subscribe((formValue) => {
               
                if (this.isFormValid() && JSON.stringify(formValue) !== this.initialFormValue) {
                    const dataToEmit = { ...formValue };
                    if (formValue.id) {
                        dataToEmit._isUpdated = true;
                    } else {
                        dataToEmit._isNew = true;
                    }
                    this.formChange.emit(dataToEmit);
                }
            });
    }



    override ngOnDestroy(): void {
        super.ngOnDestroy();
    }
}
