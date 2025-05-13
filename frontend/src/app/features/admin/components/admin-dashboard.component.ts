import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ChartModule } from 'primeng/chart';

import { AdminLayoutComponent } from '../../../shared/layouts/admin-layout.component';
import { UserService } from '../../../core/services/user.service';

@Component({
    selector: 'app-admin-dashboard',
    standalone: true,
    imports: [CommonModule, RouterModule, ButtonModule, CardModule, ChartModule, AdminLayoutComponent],
    template: `
        <app-admin-layout pageTitle="Admin Dashboard" [userEmail]="userEmail">
            <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <p-card styleClass="h-full">
                        <ng-template pTemplate="header">
                            <div class="bg-blue-50 p-4">
                                <h3 class="text-lg font-medium text-blue-800">Total Users</h3>
                            </div>
                        </ng-template>
                        <div class="text-center">
                            <span class="text-3xl font-bold">120</span>
                            <p class="text-gray-500 mt-2">Active accounts</p>
                            <button
                                pButton
                                type="button"
                                label="View Details"
                                class="p-button-text mt-4"
                                routerLink="/admin/users"
                            ></button>
                        </div>
                    </p-card>

                    <p-card styleClass="h-full">
                        <ng-template pTemplate="header">
                            <div class="bg-green-50 p-4">
                                <h3 class="text-lg font-medium text-green-800">New Signups</h3>
                            </div>
                        </ng-template>
                        <div class="text-center">
                            <span class="text-3xl font-bold">24</span>
                            <p class="text-gray-500 mt-2">Last 7 days</p>
                            <button pButton type="button" label="View Details" class="p-button-text mt-4"></button>
                        </div>
                    </p-card>

                    <p-card styleClass="h-full">
                        <ng-template pTemplate="header">
                            <div class="bg-purple-50 p-4">
                                <h3 class="text-lg font-medium text-purple-800">MFA Adoption</h3>
                            </div>
                        </ng-template>
                        <div class="text-center">
                            <span class="text-3xl font-bold">68%</span>
                            <p class="text-gray-500 mt-2">Of total users</p>
                            <button pButton type="button" label="View Details" class="p-button-text mt-4"></button>
                        </div>
                    </p-card>
                </div>
                
                <div class="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div class="bg-white shadow rounded-lg overflow-hidden">
                        <div class="p-6">
                            <h3 class="text-lg font-medium text-gray-900 mb-4">User Registration Trend</h3>
                            <div style="height: 300px">
                                <p-chart type="line" [data]="registrationData" [options]="chartOptions"></p-chart>
                            </div>
                        </div>
                    </div>

                    <div class="bg-white shadow rounded-lg overflow-hidden">
                        <div class="p-6">
                            <h3 class="text-lg font-medium text-gray-900 mb-4">Authentication Methods</h3>
                            <div style="height: 300px">
                                <p-chart type="pie" [data]="authMethodsData" [options]="pieOptions"></p-chart>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div class="mt-8">
                    <h3 class="text-lg font-medium text-gray-900 mb-4">Recent Activity</h3>

                    <div class="bg-white shadow rounded-lg overflow-hidden">
                        <div class="p-6">
                            <p class="text-gray-500 text-center py-8">No recent activity to display</p>
                        </div>
                    </div>
                </div>
            </div>
        </app-admin-layout>
    `,
})
export class AdminDashboardComponent implements OnInit {
    readonly #userService = inject(UserService);

    userEmail = '';

    registrationData = {
        labels: ['January', 'February', 'March', 'April', 'May', 'June', 'July'],
        datasets: [
            {
                label: 'New Users',
                data: [28, 42, 35, 48, 32, 56, 24],
                fill: false,
                borderColor: '#4B5563',
                tension: 0.4,
            },
        ],
    };

    authMethodsData = {
        labels: ['Password Only', 'TOTP', 'SMS'],
        datasets: [
            {
                data: [30, 50, 20],
                backgroundColor: ['#FCD34D', '#60A5FA', '#34D399'],
                hoverBackgroundColor: ['#F59E0B', '#3B82F6', '#10B981'],
            },
        ],
    };

    chartOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'top',
            },
        },
    };

    pieOptions = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: {
                position: 'right',
            },
        },
    };

    ngOnInit(): void {
        this.loadUserProfile();
    }

    loadUserProfile(): void {
        this.#userService.getProfile().subscribe({
            next: (userData) => {
                this.userEmail = userData.email;
            },
        });
    }
}
