import { Component, Input, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ClientRecordsService } from '../../../../core/services/client-records.service';
import { ContactWithRoleResponseDto } from '@qc/shared';

type ContactWithRole = ContactWithRoleResponseDto;

@Component({
    selector: 'qc-contacts-tab',
    standalone: true,
    imports: [CommonModule],
    template: `
        <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
            <div class="p-6 border-b border-gray-200">
                <h3 class="text-xl font-semibold text-gray-800">Contacts</h3>
                <p class=" text-gray-600 mt-1">Primary contacts for this client record</p>
            </div>
            <div *ngIf="isLoading()" class="flex justify-center py-8">
                <div class="animate-spin rounded-full h-8 w-8 border-b-2 border-lime-500"></div>
            </div>
            <div *ngIf="!isLoading() && contacts().length > 0" class="overflow-x-auto">
                <table class="min-w-full">
                    <thead class="bg-gray-50">
                        <tr>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Name
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Position
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Role
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Email
                            </th>
                            <th class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                Phone
                            </th>
                        </tr>
                    </thead>
                    <tbody class="bg-white divide-y divide-gray-200">
                        <tr *ngFor="let contact of contacts()">
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class=" font-medium text-gray-900">{{ contact.fullName }}</div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class=" text-gray-900">{{ contact.positionTitle || '-' }}</div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class=" text-gray-900">{{ contact.roleDescription || '-' }}</div>
                                <div *ngIf="contact.context" class="text-xs text-gray-500">{{ contact.context }}</div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class=" text-gray-900">{{ contact.email || '-' }}</div>
                            </td>
                            <td class="px-6 py-4 whitespace-nowrap">
                                <div class=" text-gray-900">{{ contact.phone || '-' }}</div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <div *ngIf="!isLoading() && contacts().length === 0" class="text-center py-8 text-gray-500">
                No contacts found for this client record
            </div>
        </div>
    `,
})
export class ContactsTabComponent implements OnInit {
    private clientRecordsService = inject(ClientRecordsService);

    @Input() clientRecordId!: string;

    isLoading = signal<boolean>(false);
    contacts = signal<ContactWithRole[]>([]);

    ngOnInit(): void {
        this.loadContacts();
    }

    private loadContacts() {
        this.isLoading.set(true);

        this.clientRecordsService.getContactsForClient(this.clientRecordId).subscribe({
            next: (contacts) => {
                this.contacts.set(Array.isArray(contacts) ? contacts : []);
                this.isLoading.set(false);
            },
            error: (error) => {
                console.error('Error loading contacts:', error);
                this.contacts.set([]);
                this.isLoading.set(false);
            },
        });
    }
}
