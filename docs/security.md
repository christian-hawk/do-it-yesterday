# Security & Compliance

This document outlines the security measures and compliance goals for the Q&C platform.

## Compliance Goals

*   The platform aims to be **ISO 27001** and **SOC 2** compliant.
*   All design and implementation decisions should consider these compliance requirements.

## Authentication & Authorization

*   **Multi-Factor Authentication (2FA):**
    *   Mandatory for all users.
    *   Must be set up on first login.
    *   User choice of method: SMS, Authenticator App (TOTP), or Email Code.
*   **Password Policy:**
    *   Minimum length: 12 characters.
    *   Complexity: Requires at least 1 uppercase letter, 1 digit, and 1 special character.
    *   Password reset functionality must be provided.
*   **Device Management:**
    *   Track devices used for login.
    *   Notify users of sign-ins from unknown devices (see Notifications module).
*   **Authorization:**
    *   Role-based access control (RBAC) using Groups and Permissions.
    *   Permissions are likely client/project-based.
*   **User Management:**
    *   Invitation system for adding new users.

## Audit Logs

*   Comprehensive audit logs must be maintained.
*   Logs should include:
    *   User actions (e.g., login attempts, resource creation/modification/deletion).
    *   IP address associated with the action.
    *   Approximate location derived from the IP address.
    *   Timestamp of the action.
*   Specific audit requirements mentioned for:
    *   Authentication events.
    *   Client module changes (logo, description, notes).

## Data Security

*   *(Details on data encryption at rest and in transit TBD)*
*   *(Details on data retention policies TBD)*

## Network Security

*   Access to `dev` and `staging` environments restricted via VPN.
*   Services deployed behind NAT Gateway for controlled outbound traffic.

*(Further details will be added as security implementation progresses.)* 