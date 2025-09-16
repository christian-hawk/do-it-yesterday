import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CommonModule } from '@angular/common';

@Component({
    selector: 'qc-rbac-debug-link',
    standalone: true,
    imports: [CommonModule, RouterLink],
    template: `
        <div class="fixed bottom-4 right-4 z-50">
            <a 
                routerLink="/rbac-testing"
                class="bg-blue-500 hover:bg-blue-600 text-white font-bold py-2 px-4 rounded shadow-lg transition-colors"
                title="Test RBAC System"
            >
                🔐 RBAC Testing
            </a>
        </div>
    `
})
export class RbacDebugLinkComponent {}
