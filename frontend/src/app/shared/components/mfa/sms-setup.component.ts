import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { ProgressSpinnerModule } from 'primeng/progressspinner';

@Component({
    selector: 'app-sms-setup',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        ReactiveFormsModule,
        ButtonModule,
        InputTextModule,
        MessageModule,
        ProgressSpinnerModule,
    ],
    template: `
        <div class="p-4">
            <h2 class="text-xl font-semibold text-gray-800 mb-4">Set Up SMS Authentication</h2>

            <p-message *ngIf="error" severity="error" [text]="error" styleClass="w-full mb-4 block"></p-message>

            <div *ngIf="!error">
                <form [formGroup]="phoneForm" class="mb-6">
                    <div class="mb-4">
                        <label for="phone" class="block text-sm font-medium text-gray-700 mb-2">Phone Number</label>
                        <input
                            id="phone"
                            type="tel"
                            pInputText
                            formControlName="phone"
                            class="w-full"
                            placeholder="+1 (555) 123-4567"
                            [ngClass]="{
                                'ng-invalid ng-dirty': phoneFormSubmitted && phoneForm.controls.phone.errors,
                            }"
                        />
                        <small
                            *ngIf="phoneFormSubmitted && phoneForm.controls.phone.errors?.['required']"
                            class="text-red-500 mt-1 block"
                        >
                            Phone number is required
                        </small>
                        <small
                            *ngIf="phoneFormSubmitted && phoneForm.controls.phone.errors?.['pattern']"
                            class="text-red-500 mt-1 block"
                        >
                            Please enter a valid phone number (e.g., +1234567890)
                        </small>
                    </div>
                </form>

                <div *ngIf="isLoading" class="flex justify-center my-4">
                    <p-progressSpinner [style]="{ width: '50px', height: '50px' }"></p-progressSpinner>
                </div>

                <p-button
                    type="button"
                    label="Send Verification Code"
                    icon="pi pi-send"
                    class="w-full"
                    [loading]="isLoading"
                    [disabled]="phoneForm.invalid"
                    (click)="onSendCode.emit()"
                    size="large"
                />
            </div>

            <div *ngIf="!error && setupSuccess" class="mt-4">
                <p-button
                    type="button"
                    label="Verify Code"
                    icon="pi pi-arrow-right"
                    class="w-full"
                    (click)="continueToVerification.emit()"
                    size="large"
                />
            </div>

            <div *ngIf="error" class="mt-4">
                <p-button
                    type="button"
                    label="Try Another Method"
                    icon="pi pi-arrow-left"
                    class="w-full"
                    (click)="tryAnotherMethod.emit()"
                    size="large"
                />
            </div>
        </div>
    `,
})
export class SmsSetupComponent {
    @Input() phoneForm!: FormGroup;
    @Input() phoneFormSubmitted: boolean = false;
    @Input() isLoading: boolean = false;
    @Input() error: string = '';
    @Input() setupSuccess: boolean = false;

    @Output() onSendCode = new EventEmitter<void>();
    @Output() tryAnotherMethod = new EventEmitter<void>();
    @Output() continueToVerification = new EventEmitter<void>();
}
