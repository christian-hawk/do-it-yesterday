# Email Sync Module

Handles the synchronization and processing of emails from designated mailboxes.

## Requirements

*   **Mailbox Configuration:** Allow the Q&C team to configure specific mailboxes to be synced against specific projects.
*   **Email Processing:**
    *   Sync and process both email content and attachments.
*   **Data Extraction:**
    *   Configure data extraction rules (e.g., field names, similar to JPMohler 2.0 approach - *needs clarification*).
    *   Extract specified data points from emails/attachments.
    *   Save extracted data.
*   **Technology:** Likely implemented using AWS Lambda functions triggered by email arrival (e.g., via SES).

## Open Questions

*   Clarify the "JPMohler 2.0" data extraction approach.
*   Where is the extracted data stored?
*   How are extraction rules configured and managed?
*   Error handling for failed sync/processing? 