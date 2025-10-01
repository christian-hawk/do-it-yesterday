# Audit Logging Module

This module provides comprehensive audit logging for security and compliance requirements. It logs account creation, activation, failed attempts, and admin actions with immutable storage.

## Features

- **Immutable Audit Logs**: Database-level triggers prevent modification or deletion
- **Automatic Context Enrichment**: IP addresses, user agents, request IDs automatically captured
- **Event-Driven Architecture**: Uses NestJS EventEmitter for decoupled audit logging
- **Admin Action Tracking**: `@Audited` decorator for automatic admin action logging
- **Structured Logging**: JSON logs for monitoring and alerting integration

## Quick Start

### 1. Run the Migration

```bash
npm run migration:run
```

### 2. Use @Audited Decorator for Admin Actions

```typescript
import { Audited } from '../audit/decorators';
import { AuditAction } from '../audit/enums';
import { GetCurrentUser, UserBasicInfo } from '@qc/modules/users';

@Controller('admin/users')
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Audited({
    action: AuditAction.ADMIN_USER_UPDATED,
    subjectType: 'user',
    subjectIdParam: 'id',
    includeRequestBody: true
  })
  @Put(':id')
  async updateUser(
    @Param('id') userId: string,
    @Body() updateData: UpdateUserDto,
    @GetCurrentUser() currentUser: UserBasicInfo
  ) {
    return this.adminUsersService.updateUser(userId, updateData);
  }
}
```

### 3. Manual Audit Logging

```typescript
import { AuditLogService } from '../audit/services';
import { AuditAction, AuditOutcome } from '../audit/enums';

@Injectable()
export class SomeService {
  constructor(private readonly auditLogService: AuditLogService) {}

  async performSensitiveAction(userId: string, data: any) {
    try {
      // Perform action
      const result = await this.doSomething(data);
      
      // Log success
      await this.auditLogService.logUserAction(
        userId,
        'resource',
        data.resourceId,
        AuditAction.ADMIN_DATA_EXPORT,
        AuditOutcome.SUCCESS,
        { exportType: data.type }
      );
      
      return result;
    } catch (error) {
      // Log failure
      await this.auditLogService.logUserAction(
        userId,
        'resource',
        data.resourceId,
        AuditAction.ADMIN_DATA_EXPORT,
        AuditOutcome.ERROR,
        { error: error.message }
      );
      throw error;
    }
  }
}
```

## Audit Events

The following events are automatically captured:

### Account Lifecycle
- `ACCOUNT_CREATED` - User registration (self or admin)
- `ACCOUNT_ACTIVATED` - Email/device verification completion
- `ACCOUNT_DEACTIVATED` - Account suspension
- `ACCOUNT_DELETED` - Account deletion

### Authentication Failures
- `LOGIN_FAILED` - Invalid password
- `MFA_FAILED` - Invalid MFA code
- `PASSWORD_RESET_FAILED` - Invalid reset token
- `DEVICE_VERIFICATION_FAILED` - Invalid device verification

### Admin Actions
- `ADMIN_USER_*` - User management actions
- `ADMIN_ROLE_*` - Role assignment/revocation
- `ADMIN_ORG_*` - Organization management
- `ADMIN_DATA_*` - Data operations (export, import, purge)

## Data Model

```sql
CREATE TABLE audit_logs (
  id uuid PRIMARY KEY,
  created_at timestamp NOT NULL,
  actor_user_id uuid REFERENCES users(id) ON DELETE SET NULL,
  actor_type audit_actor_type_enum NOT NULL,
  subject_type varchar(100) NOT NULL,
  subject_id varchar(255) NOT NULL,
  action audit_action_enum NOT NULL,
  outcome audit_outcome_enum NOT NULL,
  ip_address varchar(45),
  user_agent_id uuid REFERENCES user_agents(id) ON DELETE SET NULL,
  request_id varchar(255),
  correlation_id varchar(255),
  details jsonb
);
```

## Monitoring Integration

Structured audit events are logged as JSON for monitoring:

```json
{
  "type": "audit_event",
  "timestamp": "2024-01-15T10:30:00Z",
  "audit_log_id": "uuid",
  "actor_user_id": "uuid",
  "actor_type": "ADMIN",
  "subject_type": "user",
  "subject_id": "uuid",
  "action": "ADMIN_USER_UPDATED",
  "outcome": "SUCCESS",
  "ip_address": "192.168.1.100",
  "request_id": "req-123",
  "details": { "field": "role", "old": "USER", "new": "ADMIN" }
}
```

## Security Features

### Immutability
- Database triggers prevent UPDATE/DELETE operations
- Application-level insert-only repository pattern

## Compliance Notes

- Audit logs are append-only and immutable
- All sensitive actions are logged with actor, subject, and outcome
- IP addresses and user agents captured for forensic analysis
- Request/correlation IDs enable tracing across system boundaries
- Structured format enables automated compliance reporting

## Best Practices

1. **Use @Audited decorator** for all admin controller methods
2. **Include ticket IDs** for compliance tracking in `details`
3. **Log both success and failure** outcomes
4. **Sanitize sensitive data** in `details` (passwords, tokens)
5. **Archive old logs** to separate storage for long-term retention
