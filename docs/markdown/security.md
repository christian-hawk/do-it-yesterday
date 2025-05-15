# Security & Compliance

This document outlines the security measures and compliance goals for the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Authentication Module](./modules/auth.md) | [Compliance Module](./modules/compliance.md) | [Compliance Standards](./compliance.md)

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
    *   Password reset functionality provided.
*   **Device Management:**
    *   Track devices used for login.
    *   Notify users of sign-ins from unknown devices (see Notifications module).
*   **Authorization:**
    *   Role-based access control (RBAC) using Groups and Permissions.
    *   Permissions are client/project-based.
*   **User Management:**
    *   Invitation system for adding new users by the System Administrator.

## Audit Trails

*   Comprehensive audit trails will be maintained for ISO 27001 and SOC 2 compliance.
*   **AWS CloudWatch Logs & CloudTrail Implementation:**
    *   CloudWatch Logs for application and system logs
    *   CloudTrail for AWS API activity auditing
    *   Log retention configured for compliance requirements
*   **Events to Log:**
    *   **Authentication:** Login attempts (successful and failed), password changes, MFA setup/changes
    *   **Authorization:** Permission changes, role assignments, access grants/revokes
    *   **Data Access:** Viewing sensitive data, exports, downloads
    *   **Data Modification:** All create, update, delete operations on key resources
    *   **System Configuration:** Settings changes, integrations added/removed
    *   **Administrative Actions:** User management, system-wide configuration
*   **Log Data Requirements:**
    *   User ID and username
    *   Action performed (API endpoint, operation type)
    *   Resource affected (ID, type)
    *   IP address of the request
    *   Timestamp (in UTC, ISO 8601 format)
    *   User agent and device information
    *   Session ID
    *   Request status (success/failure)
*   **Retention Configuration:**
    *   CloudWatch Logs: 1 year retention for active logs
    *   CloudWatch Logs Archive: 7 years for archived logs
    *   CloudTrail: Immutable storage in dedicated S3 bucket
*   **Monitoring and Analysis:**
    *   CloudWatch Alarms for security events
    *   CloudWatch Insights for log querying and analysis
    *   Log aggregation across all services
    *   Automated alerts for suspicious activities
*   **Access Controls:**
    *   IAM roles with least privilege principles
    *   Log access limited to security personnel
    *   Log access events themselves are logged

## Data Security

*   **Encryption in Transit:**
    *   TLS 1.2+ for all communications
    *   Native AWS Load Balancer certificates
    *   API Gateway with AWS managed certificates
    *   VPN connections using strong encryption
*   **Encryption at Rest:**
    *   AWS RDS with encryption enabled (AES-256)
    *   S3 with server-side encryption (SSE-S3 or SSE-KMS)
    *   EBS volumes encrypted
    *   Secrets stored in AWS Secrets Manager
*   **Data Retention:**
    *   Automated data lifecycle policies
    *   Backups retained for 30 days
    *   Database point-in-time recovery for 35 days
    *   Email data retained for AI model retraining and optimization

## Network Security

*   Access to `dev` and `staging` environments restricted via VPN.
*   Services deployed behind NAT Gateway for controlled outbound traffic.

*(Further details will be added as security implementation progresses.)* 