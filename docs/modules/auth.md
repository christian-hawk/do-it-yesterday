# Authentication Module

Handles user authentication, authorization, and session management.

## Requirements

*   **2FA:** Mandatory setup on first login. Options: SMS, Authenticator App, Email Code.
*   **Device Management:** Track login devices, notify on unknown device sign-in.
*   **Audit Logs:** Log login attempts, IP, location, actions.
*   **Password Policy:**
    *   Min. 12 characters.
    *   1 capital letter.
    *   1 digit.
    *   1 special character.
*   **Password Reset:** Secure password reset flow.
*   **Authorization:** Define groups and permissions (client/project-based).
*   **Invitations:** System for inviting new users.

*(Refer to the main [Security](./../security.md) document for more context.)* 