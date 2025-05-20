import { Component, EventEmitter, Input, Output, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { OtpVerificationComponent } from '@/app/shared/components/mfa';
import { MfaMethodResponseDto } from '@qc/shared/dto';
import { MfaVerificationService } from '../services/mfa-verification.service';
import { MfaType } from '@qc/shared/enums';

@Component({
    selector: 'app-delete-mfa-method',
    standalone: true,
    imports: [
        CommonModule,
        ReactiveFormsModule,
        ButtonModule,
        DialogModule,
        OtpVerificationComponent,
    ],
    template: `
        <p-dialog
            [(visible)]="visible"
            [style]="{ width: '500px' }"
            header="Verify Deletion"
            [modal]="true"
            [draggable]="false"
            [resizable]="false"
            (onHide)="onDialogHide()"
        >
            <div *ngIf="!verificationStep">
                <p class="mb-4">To delete this MFA method, please verify your identity using an MFA method.</p>

                <div class="flex flex-col gap-4">
                    <button
                        *ngFor="let method of availableMethods"
                        pButton
                        type="button"
                        [label]="method.type + ' - ' + method.identifier"
                        [icon]="method.type === 'TOTP' ? 'pi pi-key' : 'pi pi-mobile'"
                        [class.p-button]="selectedVerificationMethod?.id === method.id"
                        [class.p-button-outlined]="selectedVerificationMethod?.id !== method.id"
                        class="p-button-secondary text-left justify-start"
                        (click)="selectVerificationMethod(method)"
                    ></button>
                </div>

                <div class="flex justify-content-end mt-4">
                    <button
                        pButton
                        type="button"
                        icon="pi pi-check"
                        label="Continue"
                        [disabled]="!selectedVerificationMethod"
                        (click)="onRequestVerificationCode()"
                        class="p-button-primary"
                    ></button>
                </div>
            </div>

            <div *ngIf="verificationStep">
                <p class="mb-4">
                    A verification code has been sent to your device. Please enter it below to confirm deletion.
                </p>

                <app-otp-verification
                    [otpForm]="otpForm"
                    [otpFormSubmitted]="otpFormSubmitted"
                    [isLoading]="isLoading"
                    [error]="error"
                    (onVerify)="onConfirmDelete()"
                ></app-otp-verification>

                <div class="flex justify-between mt-4">
                    <button
                        pButton
                        type="button"
                        label="Back"
                        class="p-button-outlined"
                        (click)="verificationStep = false"
                    ></button>
                </div>
            </div>
        </p-dialog>
    `,
})
export class DeleteMfaMethodComponent implements OnInit {
    #verificationService = inject(MfaVerificationService);

    @Input() visible = false;
    @Input() methodToDelete: MfaMethodResponseDto | null = null;
    @Input() availableMethods: MfaMethodResponseDto[] = [];
    @Input() isLoading = false;
    @Input() error = '';

    @Output() visibleChange = new EventEmitter<boolean>();
    @Output() requestVerificationCode = new EventEmitter<string>();
    @Output() confirmDelete = new EventEmitter<{methodId: string, code: string, verificationMethodId: string}>();

    verificationStep = false;
    selectedVerificationMethod: MfaMethodResponseDto | null = null;
    otpForm: FormGroup;
    otpFormSubmitted = false;

    constructor() {
        this.otpForm = this.#verificationService.createOtpForm();
    }

    ngOnInit(): void {
        this.reset();
    }

    onDialogHide(): void {
        this.visibleChange.emit(false);
        this.reset();
    }

    reset(): void {
        this.verificationStep = false;
        this.selectedVerificationMethod = null;
        this.otpForm.reset();
        this.otpFormSubmitted = false;
    }

    selectVerificationMethod(method: MfaMethodResponseDto): void {
        this.selectedVerificationMethod = method;
    }

    onRequestVerificationCode(): void {
        if (!this.selectedVerificationMethod) {
            return;
        }

        if (this.selectedVerificationMethod.type === MfaType.TOTP) {
            this.verificationStep = true;
            return;
        }

        this.requestVerificationCode.emit(this.selectedVerificationMethod.id);
        setTimeout(() => {
            this.verificationStep = true;
        }, 1000);
    }

    onConfirmDelete(): void {
        this.otpFormSubmitted = true;

        if (this.otpForm.invalid || !this.methodToDelete || !this.selectedVerificationMethod) {
            return;
        }

        const code = this.otpForm.get('code')?.value;
        
        this.confirmDelete.emit({
            methodId: this.methodToDelete.id,
            code,
            verificationMethodId: this.selectedVerificationMethod.id
        });
    }
} 