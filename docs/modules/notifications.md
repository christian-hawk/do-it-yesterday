# Notifications Module

Handles sending notifications to users via different channels.

## Requirements

*   **On-Platform Notifications:**
    *   Websocket-based for real-time updates.
    *   Used for reports module updates (TBD) and potentially other real-time events.
*   **Email Notifications:**
    *   Use templated emails.
    *   Required email types:
        *   Sign-in from an unknown device (include IP & Location trace).
        *   Password reset request/confirmation.
        *   Welcome email (include link to documentation).
        *   Report-related emails (details TBD). 