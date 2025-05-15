import { Component, EventEmitter, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { MfaType } from '@qc/shared/enums';

@Component({
  selector: 'app-mfa-method-selector',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  template: `
    <div class="p-4">
      <h2 class="text-xl font-semibold text-gray-800 mb-4">Choose Authentication Method</h2>

      <div class="flex flex-col gap-4">
        <button
          pButton
          type="button"
          label="Authenticator App (TOTP)"
          icon="pi pi-mobile"
          class="p-button-outlined p-button-secondary text-left justify-start"
          (click)="selectMethod(MfaType.TOTP)"
        ></button>

        <button
          pButton
          type="button"
          label="SMS Verification"
          icon="pi pi-comment"
          class="p-button-outlined p-button-secondary text-left justify-start"
          (click)="selectMethod(MfaType.SMS)"
        ></button>
      </div>
    </div>
  `
})
export class MfaMethodSelectorComponent {
  @Output() methodSelected = new EventEmitter<string>();
  
  MfaType = MfaType; // Expose enum to template
  
  selectMethod(method: string): void {
    this.methodSelected.emit(method);
  }
} 