/**
 * RBAC Testing Utilities
 *
 * This file contains utility functions and examples for testing the RBAC system.
 * You can use these in your development environment or tests.
 */

import { UserRole } from '@qc/shared/enums';

// Test user data for different roles
export const TEST_USERS = {
    SYSTEM_ADMIN: {
        id: 'test-admin-001',
        email: 'admin@test.com',
        role: UserRole.SYSTEM_ADMIN,
    },
    QC_OFFICER: {
        id: 'test-qco-001',
        email: 'qco@test.com',
        role: UserRole.QC_OFFICER,
    },
    DISPOSITION_CONSULTANT: {
        id: 'test-dc-001',
        email: 'dc@test.com',
        role: UserRole.DISPOSITION_CONSULTANT,
    },
    AUDITOR: {
        id: 'test-auditor-001',
        email: 'auditor@test.com',
        role: UserRole.AUDITOR,
    },
};

// Test scenarios for different operations
export const TEST_SCENARIOS = [
    // System Admin scenarios
    {
        role: UserRole.SYSTEM_ADMIN,
        description: 'System Admin should have full access',
        tests: [
            { operation: 'create', resource: 'clients', expected: true },
            { operation: 'read', resource: 'clients', expected: true },
            { operation: 'update', resource: 'clients', expected: true },
            { operation: 'delete', resource: 'clients', expected: true },
            { operation: 'create', resource: 'users', expected: true },
            { operation: 'read', resource: 'system_config', expected: true },
            { operation: 'update', resource: 'system_config', expected: true },
        ],
    },
    // QC Officer scenarios
    {
        role: UserRole.QC_OFFICER,
        description: 'QC Officer should have CRUD on clients, projects, documents, products',
        tests: [
            { operation: 'create', resource: 'clients', expected: true },
            { operation: 'read', resource: 'clients', expected: true },
            { operation: 'update', resource: 'clients', expected: true },
            { operation: 'delete', resource: 'clients', expected: true },
            { operation: 'create', resource: 'projects', expected: true },
            { operation: 'read', resource: 'users', expected: true },
            { operation: 'create', resource: 'users', expected: false }, // Should not be able to create users
            { operation: 'read', resource: 'system_config', expected: true },
            { operation: 'update', resource: 'system_config', expected: false }, // Should not be able to update system config
        ],
    },
    // Disposition Consultant scenarios
    {
        role: UserRole.DISPOSITION_CONSULTANT,
        description: 'Disposition Consultant should have read access to clients, read+update for products/documents',
        tests: [
            { operation: 'read', resource: 'clients', expected: true },
            { operation: 'create', resource: 'clients', expected: false },
            { operation: 'delete', resource: 'clients', expected: false },
            { operation: 'read', resource: 'products', expected: true },
            { operation: 'update', resource: 'products', expected: true },
            { operation: 'create', resource: 'products', expected: false },
            { operation: 'read', resource: 'documents', expected: true },
            { operation: 'update', resource: 'documents', expected: true },
            { operation: 'read', resource: 'system_config', expected: false }, // No system config access
        ],
    },
    // Auditor scenarios
    {
        role: UserRole.AUDITOR,
        description: 'Auditor should have read-only access to everything',
        tests: [
            { operation: 'read', resource: 'clients', expected: true },
            { operation: 'read', resource: 'projects', expected: true },
            { operation: 'read', resource: 'documents', expected: true },
            { operation: 'read', resource: 'products', expected: true },
            { operation: 'read', resource: 'users', expected: true },
            { operation: 'read', resource: 'system_config', expected: true },
            { operation: 'create', resource: 'clients', expected: false },
            { operation: 'update', resource: 'products', expected: false },
            { operation: 'delete', resource: 'documents', expected: false },
        ],
    },
];

// Expected data access levels by role
export const EXPECTED_DATA_ACCESS_LEVELS = {
    [UserRole.SYSTEM_ADMIN]: 'FULL',
    [UserRole.QC_OFFICER]: 'LIMITED',
    [UserRole.DISPOSITION_CONSULTANT]: 'LIMITED',
    [UserRole.AUDITOR]: 'READ_ONLY',
};

// Helper function to generate test curl commands
export function generateCurlCommands(
    baseUrl: string = 'http://localhost:3000/api',
    authToken: string = 'YOUR_JWT_TOKEN',
) {
    const commands = [
        // Get my permissions
        `curl -X GET "${baseUrl}/rbac/my-permissions" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,

        // Get all roles (System Admin only)
        `curl -X GET "${baseUrl}/rbac/roles" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,

        // Assign role to user (System Admin only)
        `curl -X POST "${baseUrl}/rbac/users/USER_ID/roles" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json" \\
  -d '{"role": "${UserRole.QC_OFFICER}"}'`,

        // Get user role
        `curl -X GET "${baseUrl}/rbac/users/USER_ID/roles" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,

        // Check permission
        `curl -X GET "${baseUrl}/rbac/users/USER_ID/can-perform/read/clients" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,

        // Get users by role
        `curl -X GET "${baseUrl}/rbac/users/role/${UserRole.AUDITOR}" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,

        // Get user permission summary
        `curl -X GET "${baseUrl}/rbac/users/USER_ID/permissions/summary" \\
  -H "Authorization: Bearer ${authToken}" \\
  -H "Content-Type: application/json"`,
    ];

    return commands;
}

// Helper function to run automated tests (for use in test environment)
export function generateTestPlan() {
    return {
        testUsers: TEST_USERS,
        scenarios: TEST_SCENARIOS,
        expectedDataAccess: EXPECTED_DATA_ACCESS_LEVELS,
        steps: [
            '1. Create test users with different roles',
            '2. Test authentication with each user',
            '3. Run permission scenarios for each role',
            '4. Verify data access levels',
            '5. Test role assignment (System Admin only)',
            '6. Test permission checks',
            '7. Verify error handling for unauthorized access',
        ],
    };
}

// Example HTTP requests for Postman/Insomnia
export const POSTMAN_EXAMPLES = {
    // Collection structure
    collection: {
        name: 'RBAC API Testing',
        description: 'Test the Role-Based Access Control system',
        folders: [
            {
                name: 'Role Management',
                requests: [
                    {
                        name: 'Get All Roles',
                        method: 'GET',
                        url: '{{baseUrl}}/rbac/roles',
                        headers: { Authorization: 'Bearer {{authToken}}' },
                    },
                    {
                        name: 'Get My Permissions',
                        method: 'GET',
                        url: '{{baseUrl}}/rbac/my-permissions',
                        headers: { Authorization: 'Bearer {{authToken}}' },
                    },
                ],
            },
            {
                name: 'User Role Operations',
                requests: [
                    {
                        name: 'Assign Role to User',
                        method: 'POST',
                        url: '{{baseUrl}}/rbac/users/{{userId}}/roles',
                        headers: {
                            Authorization: 'Bearer {{authToken}}',
                            'Content-Type': 'application/json',
                        },
                        body: {
                            role: UserRole.QC_OFFICER,
                        },
                    },
                    {
                        name: 'Get User Role',
                        method: 'GET',
                        url: '{{baseUrl}}/rbac/users/{{userId}}/roles',
                        headers: { Authorization: 'Bearer {{authToken}}' },
                    },
                ],
            },
            {
                name: 'Permission Checks',
                requests: [
                    {
                        name: 'Check Create Clients Permission',
                        method: 'GET',
                        url: '{{baseUrl}}/rbac/users/{{userId}}/can-perform/create/clients',
                        headers: { Authorization: 'Bearer {{authToken}}' },
                    },
                    {
                        name: 'Check Read Products Permission',
                        method: 'GET',
                        url: '{{baseUrl}}/rbac/users/{{userId}}/can-perform/read/products',
                        headers: { Authorization: 'Bearer {{authToken}}' },
                    },
                ],
            },
        ],
    },
    variables: {
        baseUrl: 'http://localhost:3000/api',
        authToken: 'your-jwt-token-here',
        userId: 'user-id-to-test',
    },
};

export default {
    TEST_USERS,
    TEST_SCENARIOS,
    EXPECTED_DATA_ACCESS_LEVELS,
    generateCurlCommands,
    generateTestPlan,
    POSTMAN_EXAMPLES,
};
