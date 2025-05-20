# Authentication Module

Provides secure access control to the platform with multi-factor authentication, comprehensive audit logging, and account security features.

**Navigation:** [← Module List](../modules/NAVIGATION.md) | [Main Documentation](../README.md) | [Security Documentation](../security.md)

## Key Components

* **Multi-factor Authentication (MFA)**
    * Default requirement: Mandatory setup on first login
    * Administrator override options:
        * Reset MFA for the user
    * Support for multiple methods:
        * SMS
        * Authenticator App (TOTP)
        * Email Code
    * OTP security controls:
        * 30-second validity period for TOTP codes
        * 10-minute validity period for SMS/Email codes
        * 5 failed attempts results in 30-minute lockout
    * MFA policy enforcement:
        * Configurable MFA requirements and enforcement

### OTP Validation Security

#### OTP Validation Timeframes

| **MFA Method** | **Code Validity Period** | **Format** | **Delivery** |
|----------------|--------------------------|------------|--------------|
| TOTP (Time-based One-Time Password) | 30 seconds | 6-digit numeric | Authenticator app |
| SMS OTP | 10 minutes | 6-digit numeric | Vonage SMS API to registered phone |
| Email OTP | 10 minutes | 8-character alphanumeric | Email to registered address |

#### Failed Attempt Handling

The system implements progressive security measures for failed OTP validation attempts:

1. **First Failed Attempt**
    * Error message displayed
    * Remaining attempts counter shown (4 attempts left)

2. **Second Failed Attempt**
    * Error message displayed
    * Remaining attempts counter shown (3 attempts left)

3. **Third Failed Attempt**
    * Error message displayed
    * Remaining attempts counter shown (2 attempts left)
    * Warning that further failures will require re-authentication

4. **Fourth Failed Attempt**
    * Error message displayed
    * Remaining attempts counter shown (1 attempt left)
    * Warning that next failure will result in temporary lockout
    * User must re-authenticate with password before continuing

5. **Fifth Failed Attempt**
    * Account temporarily locked for OTP validation
    * 24-hour lockout period
    * Notification sent to registered email
    * System Administrator may override the lockout
    * System Administrator is notified

#### Rate Limiting

To prevent brute force and automated attacks:

* Maximum of 1 attempt per 5 seconds

#### Reset Mechanisms

The following reset options are available:

1. **User-initiated TOTP Reset**
    * Identity verification via alternate authentication method (eg. Text)
    * Mandatory device enrollment of new authenticator app

2. **User-initiated SMS/Email Reset**
    * Secondary verification via alternate channel (Email or Text)
    * Time-limited reset tokens
    * SMS verification via Vonage with delivery receipt confirmation
    * Automatic retry capability for failed SMS deliveries

3. **Administrator-initiated MFA Reset**
    * System Administrators can reset any user's MFA configuration
    * Reset immediately deactivates existing MFA methods
    * User receives email notification of the reset
    * MFA setup is mandatory on the user's next login
    * All login attempts without MFA setup are redirected to the MFA enrollment flow
    * Reset action is logged in audit trails with administrator identity
    * Reset reason documentation is required and stored in the audit log

#### Monitoring and Alerts

Security monitoring includes:

* Real-time tracking of failed OTP attempts
* Administrative alerts for multiple lockouts
* Audit logging of all validation activities

#### Implementation Notes

* All OTP validation is performed server-side
* Timing attack protections implemented
* Rate limiting implemented
* OTP codes are hashed in storage

### MFA Policy Management

The system provides a framework for managing MFA policies:

### Policy Hierarchy

**Organization-Level Policies**
* Global MFA requirements that apply to all users
* Default enforcement settings
* Permitted MFA methods
* System-wide grace period standards

#### Enforcement Options

* **Immediate Enforcement**
    * MFA required before any system access is granted
    * No grace period

* **Grace Period Enforcement**
    * Configurable grace period
    * Automatic enforcement after grace period expires

### MFA Authentication Flows

#### TOTP Authenticator App Flow

```
┌──────────┐        ┌──────────────┐        ┌───────────────┐        ┌─────────────────┐
│          │        │              │        │               │        │                 │
│  User    │        │   Frontend   │        │   Auth API    │        │  Authenticator  │
│          │        │              │        │               │        │  App (TOTP)     │
└────┬─────┘        └──────┬───────┘        └───────┬───────┘        └────────┬────────┘
     │                     │                        │                         │
     │  1. Enter Email     │                        │                         │
     │  & Password         │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  2. Authenticate       │                         │
     │                     │  & Request MFA         │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │                         │
     │                     │  3. Require TOTP       │                         │
     │                     │  verification          │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  4. Prompt for TOTP │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
     │                     │                        │                         │
     │  5. Open App &      │                        │                         │
     │  Get TOTP Code      │                        │                         │
     │───────────────────────────────────────────────────────────────────────>│
     │                     │                        │                         │
     │                     │                        │                         │
     │  6. Display         │                        │                         │
     │  6-digit Code       │                        │                         │
     │<───────────────────────────────────────────────────────────────────────│
     │                     │                        │                         │
     │  7. Enter TOTP Code │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  8. Verify TOTP Code   │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │────┐                    │
     │                     │                        │    │ 9. Validate        │
     │                     │                        │    │ Code Against       │
     │                     │                        │    │ Shared Secret      │
     │                     │                        │<───┘                    │
     │                     │                        │                         │
     │                     │  10. Authentication    │                         │
     │                     │  Successful +          │                         │
     │                     │  JWT Token             │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  11. Redirect to    │                        │                         │
     │  Dashboard          │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
```

#### SMS OTP Flow with Vonage Integration

```
┌──────────┐        ┌──────────────┐        ┌───────────────┐        ┌─────────────────┐
│          │        │              │        │               │        │                 │
│  User    │        │   Frontend   │        │   Auth API    │        │  Vonage SMS     │
│          │        │              │        │               │        │  Service        │
└────┬─────┘        └──────┬───────┘        └───────┬───────┘        └────────┬────────┘
     │                     │                        │                         │
     │  1. Enter Email     │                        │                         │
     │  & Password         │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  2. Authenticate       │                         │
     │                     │  & Request MFA         │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │                         │
     │                     │                        │  3. Generate OTP &      │
     │                     │                        │  Call Vonage API        │
     │                     │                        │  with phone number      │
     │                     │                        │  and message            │
     │                     │                        │────────────────────────>│
     │                     │                        │                         │
     │                     │                        │  4. Process SMS         │
     │                     │                        │  via global networks    │
     │                     │                        │  with delivery tracking │
     │                     │                        │<────────────────────────│
     │                     │                        │                         │
     │                     │  5. Require SMS OTP    │                         │
     │                     │  verification          │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  6. Prompt for OTP  │                        │                         │
     │  (Wait for SMS)     │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
     │  7. Receive SMS     │                        │                         │
     │  with OTP Code      │                        │                         │
     │<───────────────────────────────────────────────────────────────────────│
     │                     │                        │                         │
     │  8. Enter OTP Code  │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  9. Verify OTP Code    │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │                         │
     │                     │  10. Authentication    │                         │
     │                     │  Successful +          │                         │
     │                     │  JWT Token             │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  11. Redirect to    │                        │                         │
     │  Dashboard          │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
```

#### Email OTP Flow

```
┌──────────┐        ┌──────────────┐        ┌───────────────┐        ┌─────────────────┐
│          │        │              │        │               │        │                 │
│  User    │        │   Frontend   │        │   Auth API    │        │  Email Service  │
│          │        │              │        │               │        │                 │
└────┬─────┘        └──────┬───────┘        └───────┬───────┘        └────────┬────────┘
     │                     │                        │                         │
     │  1. Enter Email     │                        │                         │
     │  & Password         │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  2. Authenticate       │                         │
     │                     │  & Request MFA         │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │                         │
     │                     │                        │  3. Generate OTP        │
     │                     │                        │  & Send Email           │
     │                     │                        │────────────────────────>│
     │                     │                        │                         │
     │                     │                        │  4. Email               │
     │                     │                        │  Processed              │
     │                     │                        │<────────────────────────│
     │                     │                        │                         │
     │                     │  5. Require Email OTP  │                         │
     │                     │  verification          │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  6. Prompt for OTP  │                        │                         │
     │  (Check Email)      │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
     │  7. Receive Email   │                        │                         │
     │  with OTP Code      │                        │                         │
     │<────────────────────────────────────────────────────────────────────── │
     │                     │                        │                         │
     │  8. Enter OTP Code  │                        │                         │
     │────────────────────>│                        │                         │
     │                     │                        │                         │
     │                     │  9. Verify OTP Code    │                         │
     │                     │───────────────────────>│                         │
     │                     │                        │                         │
     │                     │  10. Authentication    │                         │
     │                     │  Successful +          │                         │
     │                     │  JWT Token             │                         │
     │                     │<───────────────────────│                         │
     │                     │                        │                         │
     │  11. Redirect to    │                        │                         │
     │  Dashboard          │                        │                         │
     │<────────────────────│                        │                         │
     │                     │                        │                         │
```

### MFA Setup and Registration

```
┌───────────────────────────────────────────────────────────────────────────────┐
│                       MFA Registration Flow                                   │
└───────────────────────────────────────────────────────────────────────────────┘
                                    │
     ┌──────────────────────────────┴─────────────────────────────┐
     │                                                            │
     ▼                                                            ▼
┌─────────────────────┐                                   ┌────────────────────┐
│ TOTP Registration   │                                   │ SMS/Email          │
│                     │                                   │ Registration       │
│ 1. Generate Secret  │                                   │                    │
│ 2. Display QR Code  │                                   │ 1. Enter Phone #   │
│    with Secret      │                                   │    or Email        │
│ 3. User Scans QR    │                                   │ 2. Generate OTP    │
│ 4. User Enters Code │                                   │ 3. Send OTP        │
│ 5. Validate Code    │                                   │ 4. User Enters OTP │
│ 6. Store Verified   │                                   │ 5. Validate OTP    │
│    Secret           │                                   │ 6. Store Verified  │
│                     │                                   │    Contact Info    │
└─────────┬───────────┘                                   └──────────┬─────────┘
          │                                                          │
          └───────────────────────┬──────────────────────────────────┘
                                  │
                                  ▼
                        ┌────────────────────┐
                        │ MFA Record Stored  │
                        │                    │
                        │ • User ID          │
                        │ • MFA Type         │
                        │ • Verified Secret  │
                        │   or Phone/Email   │
                        │ • Backup Codes     │
                        └────────────────────┘
```

### Device Verification Flow

```
┌──────────┐        ┌──────────────┐        ┌──────────────────┐        ┌──────────────┐
│          │        │              │        │                  │        │              │
│  User    │        │   Frontend   │        │   Auth Service   │        │ Notification │
│          │        │              │        │                  │        │ Service      │
└────┬─────┘        └──────┬───────┘        └──────────┬───────┘        └──────┬───────┘
     │                     │                           │                       │
     │  Login from         │                           │                       │
     │  new device         │                           │                       │
     │────────────────────>│                           │                       │
     │                     │                           │                       │
     │                     │  Authenticate             │                       │
     │                     │  with credentials         │                       │
     │                     │─────────────────────────->│                       │
     │                     │                           │                       │
     │                     │                           │  Device not           │
     │                     │                           │  recognized           │
     │                     │                           │─┐                     │
     │                     │                           │ │                     │
     │                     │                           │ │ Generate            │
     │                     │                           │ │ device token        │
     │                     │                           │<┘                     │
     │                     │                           │                       │
     │                     │  Return device            │                       │
     │                     │  verification needed      │                       │
     │                     │<──────────────────────────│                       │
     │                     │                           │                       │
     │  Device verification│                           │                       │
     │  required screen    │                           │                       │
     │<────────────────────│                           │                       │
     │                     │                           │                       │
     │                     │                           │  Send notification    │
     │                     │                           │  to trusted methods   │
     │                     │                           │─────────────────────->│
     │                     │                           │                       │
     │ (On trusted method) │                           │                       │
     │ Receive code        |                           │                       │
     │<────────────────────────────────────────────────────────────────────────│
     │                     │                           │                       │
     │ Approve new device  │                           │                       │
     │ (from trusted code) │                           │                       │
     │────────────────────────────────────────────────>│                       │
     │                     │                           │                       │
     │                     │                           │  Store device         │
     │                     │                           │  as trusted           │
     │                     │                           │─┐                     │
     │                     │                           │ │                     │
     │                     │                           │ │                     │
     │                     │                           │<┘                     │
     │                     │                           │                       │
     │                     │  Poll for                 │                       │
     │                     │  verification status      │                       │
     │                     │─────────────────────────->│                       │
     │                     │                           │                       │
     │                     │  Device verified          │                       │
     │                     │<──────────────────────────│                       │
     │                     │                           │                       │
     │  Login successful   │                           │                       │
     │<────────────────────│                           │                       │
     │                     │                           │                       │
```

* **User Management**
    * User profile administration
    * Invitation system for new users
    * Account deactivation/reactivation

* **Device Management**
    * Track devices used for login
    * Unknown device detection
    * Device approval workflow
    * Device history

* **Password Policies**
    * Minimum 12 characters
    * Complexity requirements (1 uppercase, 1 digit, 1 special character)
    * Password history and reuse prevention (last 10 passwords)
    * Secure password reset flows
    * Password rotation every 90 days (ISO/SOC compliant)
    * Temporary passwords must be changed upon first login
    * Password change notification to registered email
    * Password strength meter during creation/change
    * No password reuse within 12 months
    * Password expiration warnings starting 14 days before deadline
    * Grace period of 3 days after expiration (with warnings / email notification)
    * Enforced password change on next login after grace period
    * Administrator password reset capabilities:
        * System Administrators can reset any user's password
        * Reset generates a secure temporary password
        * Temporary password is valid for 24 hours
        * Password reset notifications are sent to the user's registered email and any MFA devices
        * User is required to create a new password on first login
        * All sessions for the user are invalidated immediately upon reset
        * Reset action is logged in audit trails with administrator identity
        * Reset reason documentation is required and stored in the audit log

* **Failed Login Attempt Handling**
    * Account lockout after 5 failed attempts for 30 minutes
    * Email notification to user and administrators on lockout
    * CAPTCHA challenge after third attempt
    * IP-based rate limiting for brute force prevention
    * Generic error messages for security
    * Administrator unlock capability with audit logging

* **Security Audit Logging**
    * Authentication events (login attempts, failures)
    * Session management events
    * MFA enrollment, verification, and exemption events

* **MFA Compliance Reporting**
    * Real-time MFA adoption metrics
    * Method distribution analytics
    * Exemption tracking and monitoring
    * Policy enforcement status
    * Security posture assessment
    * Regulatory compliance validation

## Technical Requirements

* **Authentication Infrastructure**
    * JWT-based authentication
    * Token management (issuing, validation, revocation)
    * OAuth 2.0 compatibility
    * Stateless authentication

* **API Security**
    * API key management for service accounts
    * Rate limiting
    * Request validation
    * CORS configuration

* **Credential Security**
    * Secure credential storage (hashing, salting with Argon2)
    * Encryption of sensitive data
    * Key rotation policies
    * Password change enforcement system:
        * Automated notifications 14 days before expiration
        * Password change UI with strength validation
        * Grace period of 3 days after expiration (with warnings)
        * Enforced change on next login after grace period
        * Emergency override capability for administrators

* **Session Management**
    * Session timeout controls (15 minutes of inactivity for normal users)
    * Administrator session limits (4 hours maximum)
    * Session invalidation on security events
    * Remember-me functionality (optional, requires re-authentication after 7 days)
    * Complete session termination on password change

## Integration Points

* **Frontend Authentication**
    * Login/logout flows
    * MFA setup and verification
    * Password management screens

* **API**
    * Request authentication
    * Token validation

* **Notification Module**
    * Security alerts
    * New device notifications
    * Password reset communications

* **Audit Trails**
    * CloudWatch Logs integration
    * User activity tracking

## Compliance Requirements

* Comply with ISO 27001 requirements for authentication
* Support SOC 2 Type II audit requirements
* Implement security controls for FDA 21 CFR Part 11 compliance
* GDPR compliance for personal data handling

## User Stories

| As a... | I want to... | So that... | Acceptance Criteria |
|---------|--------------|------------|---------------------|
| New user | Register using an email invitation | I can securely create my account | • Secure registration link<br>• Password complexity verification<br>• MFA setup during onboarding |
| User | Set up multi-factor authentication | My account has an additional security layer | • Choice between SMS, app, email, or hardware key<br>• Clear setup instructions<br>• Required before system access<br>• Verification of MFA functionality |
| User | Reset my forgotten password | I can regain account access securely | • Secure reset link via email<br>• MFA verification during reset<br>• New password meets requirements<br>• Previous sessions invalidated |
| System Administrator | Reset a user's MFA configuration | I can help users who have lost access to their MFA method | • MFA reset interface<br>• Reset reason documentation<br>• User notification<br>• Audit trail recording<br>• Forced MFA setup on next login |
| System Administrator | Reset a user's password | I can help users who have forgotten their passwords or are locked out | • Password reset interface<br>• Temporary password generation<br>• Reset reason documentation<br>• User notification<br>• Session invalidation<br>• Forced password change on next login |
| System Administrator | Configure MFA policies for the organization | Security requirements can be tailored to different user types and roles | • Policy creation interface<br>• Role-based MFA requirements<br>• MFA method restrictions<br>• Grace period configuration<br>• Phased rollout planning |
| System Administrator | Grant temporary MFA exemptions | I can accommodate special circumstances while maintaining security | • Exemption request workflow<br>• Time-limited exemptions<br>• Reason documentation<br>• Approval workflow<br>• Automatic expiration<br>• Audit trail logging |
| System Administrator | Pre-configure MFA for new users | I can streamline the onboarding process for specific roles | • Batch MFA provisioning<br>• Role-based default methods<br>• Secure distribution of initial setup codes<br>• Verification tracking<br>• Compliance reporting |
| Security Officer | Monitor MFA compliance across the organization | I can ensure security policies are being followed | • Compliance dashboard<br>• User MFA status reports<br>• Exemption tracking<br>• Method distribution metrics<br>• Failed attempt analytics<br>• Risk assessment tools |
| User | Update my profile information | My account details stay current | • Editable user profile<br>• Critical field restrictions<br>• Change history tracking<br>• Immediate updates |
| User with MFA exemption | Receive reminders about MFA enrollment deadline | I can plan my MFA setup before my exemption expires | • Scheduled reminder notifications<br>• Countdown indicators<br>• Self-service setup options<br>• Support contact information<br>• Simple setup instructions |
| System Administrator | Unlock user accounts | I can help locked-out users | • Account unlock interface<br>• Reason documentation<br>• User notification<br>• Audit logging |
| Security Officer | Monitor login attempts | I can identify potential security breaches | • Login attempt dashboard<br>• IP tracking<br>• Pattern detection<br>• Anomaly alerts |

*(Refer to the main [Security](./../security.md) document for more context.)*