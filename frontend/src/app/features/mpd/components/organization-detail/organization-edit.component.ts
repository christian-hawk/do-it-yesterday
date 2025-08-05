import { Component, OnInit, signal, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { OrganizationService } from '@/app/core/services/organization.service';
import { OrganizationResponseDto, CreateOrganizationRequestDto } from '@qc/shared/dto';
import { HeaderComponent } from '@/app/shared/components';
import { OrganizationFormComponent } from '@/app/shared/components/entity-selection';

@Component({
    selector: 'qc-organization-edit',
    standalone: true,
    imports: [CommonModule, RouterLink, ButtonModule, ToastModule, HeaderComponent, OrganizationFormComponent],
    providers: [MessageService],
    template: `
        <qc-header [title]="getHeaderTitle()" [fixed]="true">
            <div class="flex gap-4">
                <p-button
                    type="button"
                    (click)="saveOrganization()"
                    [disabled]="!canSave() || isSaving()"
                    [loading]="isSaving()"
                    severity="success"
                >
                    {{ isCreateMode() ? 'Create Organization' : 'Save Changes' }}
                </p-button>
                <p-button [routerLink]="getCancelRoute()" variant="outlined" severity="secondary"> Cancel </p-button>
            </div>
        </qc-header>

        <div class="p-10 pt-35">
            <qc-organization-form
                #organizationForm
                [mode]="isCreateMode() ? 'create' : 'edit'"
                [organization]="organization()"
                [organizationId]="organizationId()"
                [showButtons]="false"
                (save)="onFormSubmit($event)"
                (cancel)="onCancel()"
            />
        </div>

        <p-toast position="bottom-right" />
    `,
})
export class OrganizationEditComponent implements OnInit {
    @ViewChild('organizationForm') organizationForm!: OrganizationFormComponent;

    private organizationService = inject(OrganizationService);
    private messageService = inject(MessageService);
    private route = inject(ActivatedRoute);
    private router = inject(Router);

    organization = signal<OrganizationResponseDto | null>(null);
    organizationId = signal<string>('');
    isCreateMode = signal<boolean>(false);
    isSaving = signal<boolean>(false);

    ngOnInit(): void {
        this.route.paramMap.subscribe((params) => {
            const id = params.get('id');
            if (id && id !== 'new') {
                this.organizationId.set(id);
                this.isCreateMode.set(false);
                this.loadOrganization(id);
            } else {
                this.isCreateMode.set(true);
            }
        });
    }

    private loadOrganization(id: string): void {
        this.organizationService.getOrganization(id).subscribe({
            next: (organization: OrganizationResponseDto) => {
                this.organization.set(organization);
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to load organization',
                });
                this.router.navigate(['/mpd/organizations']);
            },
        });
    }

    onFormSubmit(organizationData: OrganizationResponseDto): void {
        this.isSaving.set(true);

        if (this.isCreateMode()) {
            this.createOrganization(organizationData);
        } else {
            this.updateOrganization(organizationData);
        }
    }

    private createOrganization(organizationData: OrganizationResponseDto): void {
        this.organizationService.createOrganization(organizationData).subscribe({
            next: (createdOrganization: OrganizationResponseDto) => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Organization created successfully',
                });
                this.router.navigate(['/mpd/organizations', createdOrganization.id]);
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to create organization',
                });
                this.isSaving.set(false);
            },
        });
    }

    private updateOrganization(organizationData: OrganizationResponseDto): void {
        const organizationId = this.organizationId();
        if (!organizationId) return;

        this.organizationService.updateOrganization(organizationId, organizationData).subscribe({
            next: (updatedOrganization: OrganizationResponseDto) => {
                this.messageService.add({
                    severity: 'success',
                    summary: 'Success',
                    detail: 'Organization updated successfully',
                });
                this.router.navigate(['/mpd/organizations', updatedOrganization.id]);
            },
            error: (error: any) => {
                this.messageService.add({
                    severity: 'error',
                    summary: 'Error',
                    detail: 'Failed to update organization',
                });
                this.isSaving.set(false);
            },
        });
    }

    onCancel(): void {
        this.router.navigate(this.getCancelRoute());
    }

    saveOrganization(): void {
        if (this.organizationForm) {
            this.organizationForm.onSubmit();
        }
    }

    canSave(): boolean {
        return this.organizationForm?.form?.valid ?? false;
    }

    getHeaderTitle(): string {
        if (this.isCreateMode()) {
            return 'Create New Organization';
        }
        return this.organization()?.organizationName
            ? `Edit ${this.organization()!.organizationName}`
            : 'Edit Organization';
    }

    getCancelRoute(): string[] {
        if (this.isCreateMode()) {
            return ['/mpd/organizations'];
        }
        return ['/mpd/organizations', this.organizationId()];
    }
}
