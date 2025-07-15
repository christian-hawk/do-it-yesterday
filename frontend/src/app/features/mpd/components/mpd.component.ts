import { Component, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TabViewModule } from 'primeng/tabview';
import { HeaderComponent } from '@/app/shared/components';
import { ProductsListComponent } from './products-list.component';
import { OrganizationsListComponent } from './organizations-list.component';

@Component({
    selector: 'qc-mpd',
    standalone: true,
    imports: [CommonModule, TabViewModule, HeaderComponent, ProductsListComponent, OrganizationsListComponent],
    template: `
        <qc-header title="Master Product Database" />
        <div class="p-10">
            <div class="border-1 border-neutral-150 rounded-lg overflow-hidden shadow-qc">
                <p-tabView>
                    <p-tabPanel header="Products">
                        <qc-products-list />
                    </p-tabPanel>
                    <p-tabPanel header="Organizations">
                        <qc-organizations-list />
                    </p-tabPanel>
                </p-tabView>
            </div>
        </div>
    `,
})
export class MpdComponent {}
