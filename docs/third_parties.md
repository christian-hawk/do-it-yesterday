# Third-Party Services

This document lists all third-party services integrated with the Q&C platform.

**Navigation:** [← Documentation Home](./NAVIGATION.md) | [Security](./security.md) | [Architecture](./architecture.md)

## Communications
- **Email sending:** Loops.so
- **2FA codes:** Vonage

## Authentication
- **Identity Provider:** (TBD)

## Storage
- **Object Storage:** AWS S3

## Monitoring & Observability
- **Application Monitoring:** 
  - **AWS CloudWatch**
    - Pricing: Pay-per-use based on metrics and logs volume
    - Features: Infrastructure monitoring, log management, alarms
    - Compliance: Inherits AWS compliance certifications (SOC 2, ISO 27001)
- **Error Tracking & Bug Monitoring:**
  - **Sentry**
    - Pricing: Free tier available, Team plan $26/user/month
    - Features: Real-time error tracking, performance monitoring, release tracking, crash reporting
    - Benefits: Immediate notification of bugs in production, detailed context for debugging
    - Integration: Front-end and back-end error capturing
    - Compliance: SOC 2 Type II, GDPR compliant
- **Logging & Audit Trail:**
  - **AWS CloudWatch Logs**
    - Pricing: Pay-per-use ($0.50/GB ingested, $0.03/GB archived)
    - Features: Centralized log collection, insights, filtering
  - **AWS CloudTrail**
    - Pricing: Management events free, data events $0.10 per 100,000 events
    - Features: Immutable audit trails, account activity tracking
    - Compliance: SOC 2, ISO 27001 compliant

## Security
- **Vulnerability Scanning options:** 
  - **Snyk**
    - Pricing: $49/month per developer (Team plan), $149/month per developer (Business plan)
    - Features: Code scanning, container scanning, open source dependencies monitoring, license compliance
    - CI/CD Integration: GitHub Actions, GitLab CI, Jenkins
    - Compliance: ISO 27001 certified, SOC 2 Type II compliant, supports compliance reporting
  - **SonarQube**
    - Pricing: Free (Community Edition), $120/month (Developer Edition), $15K/year (Enterprise Edition)
    - Features: SAST, code quality, security hotspots detection
    - Self-hosted or SonarCloud (cloud-based)
    - Compliance: SonarCloud is ISO 27001 certified and SOC 2 Type II compliant, Enterprise version supports compliance reporting
- **Secret Management:** AWS Secrets Manager
- **Compliance Automation:**
  - **Vanta**
    - Pricing: Starting at $400/month for Startup plan
    - Features: Automated security monitoring, policy templates, vendor management
    - Certifications: Automates evidence collection for ISO 27001, SOC 2, GDPR, HIPAA
  - **Drata**
    - Pricing: Starting at $6K/year for Starter plan
    - Features: Continuous compliance monitoring, risk management, control mapping
    - Certifications: Streamlines ISO 27001, SOC 2, GDPR, HIPAA certification processes

## Compliance Certifications
All selected third-party services must meet the following compliance requirements:
- ISO 27001 certified
- SOC 2 Type II compliant (preferred)

*(This list will be updated as/if more integrations are added.)*