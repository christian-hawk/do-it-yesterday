import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';

@Component({
    selector: 'app-unauthenticated-layout',
    standalone: true,
    imports: [CommonModule, RouterModule],
    template: `
        <div class="flex flex-col h-screen w-full bg-gray-50">
            <!-- Main content -->
            <main class="flex-grow overflow-auto p-6">
                <ng-content></ng-content>
            </main>

            <!-- Footer -->
            <footer class="bg-white border-t border-gray-200 py-4 px-6">
                <div class="max-w-7xl mx-auto">
                    <p class="text-sm text-gray-500 text-center">© 2025 Q&C Application. All rights reserved.</p>
                </div>
            </footer>
        </div>
    `,
})
export class UnauthenticatedLayoutComponent {} 