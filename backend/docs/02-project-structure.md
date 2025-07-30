# 2. Project Structure

The project follows a standard NestJS structure, organized by features/domains into modules.

```text
src/
├── app.controller.ts
├── app.module.ts
├── app.service.ts
├── main.ts
├── core/
│   └── base-repository.ts
└── modules/
    ├── admin/                     # (Assumed structure, similar to users/auth)
    │   ├── admin.module.ts        # Example content
    │   └── ...
    ├── auth/
    │   ├── auth.controller.ts
    │   ├── auth.module.ts
    │   ├── auth.service.ts
    │   ├── decorators/
    │   │   ├── get-current-user-id.decorator.ts
    │   │   ├── get-current-user.decorator.ts
    │   │   ├── public.decorator.ts
    │   │   └── restrict-roles.decorator.ts
    │   ├── dto/
    │   │   ├── index.ts
    │   │   ├── login-request.dto.ts
    │   │   ├── login-response.dto.ts
    │   │   ├── refresh-token-request.dto.ts
    │   │   ├── refresh-token-response.dto.ts
    │   │   ├── remind-password-request.dto.ts
    │   │   └── reset-password-request.dto.ts
    │   ├── guards/
    │   │   ├── index.ts
    │   │   ├── jwt-auth.guard.ts
    │   │   ├── jwt-refresh.guard.ts
    │   │   ├── local-auth.guard.ts
    │   │   └── roles.guard.ts
    │   ├── interfaces/
    │   │   ├── auth-tokens.interface.ts
    │   │   ├── index.ts
    │   │   ├── jwt-payload.interface.ts
    │   │   ├── refresh-token-payload.interface.ts
    │   │   ├── remind-password-payload.interface.ts
    │   │   └── reset-password-payload.interface.ts
    │   └── strategies/
    │       ├── index.ts
    │       ├── jwt-refresh.strategy.ts
    │       ├── jwt.strategy.ts
    │       └── local.strategy.ts
    ├── casl/
    │   ├── casl-ability.factory.ts
    │   ├── casl.contants.ts
    │   ├── casl.module.ts
    │   ├── decorators/
    │   │   ├── check-abilities.decorator.ts
    │   │   └── index.ts
    │   ├── enums/
    │   │   ├── casl-action.enum.ts
    │   │   └── index.ts
    │   ├── guards/
    │   │   ├── abilities.guard.ts
    │   │   └── index.ts
    │   └── types/
    │       ├── ability.type.ts
    │       ├── casl.type.ts
    │       └── index.ts
    ├── common/
    │   ├── common.module.ts
    │   ├── decorators/
    │   │   ├── api-paginated-response.decorator.ts
    │   │   ├── api-resource-response.decorator.ts
    │   │   └── index.ts
    │   ├── dto/
    │   │   ├── index.ts
    │   │   ├── pagination-query.dto.ts
    │   │   ├── response-base-meta.dto.ts
    │   │   ├── response-paginated-meta.dto.ts
    │   │   ├── response-paginated.dto.ts
    │   │   ├── response-single-resource.dto.ts
    │   │   └── response.dto.ts
    │   ├── interceptors/
    │   │   ├── index.ts
    │   │   └── response-transform.interceptor.ts
    │   ├── interfaces/
    │   │   ├── index.ts
    │   │   ├── paginated-result.interface.ts
    │   │   ├── pagination-meta.interface.ts
    │   │   └── pagination-query.interface.ts
    │   └── services/
    │       ├── index.ts
    │       └── jwt.service.ts
    └── users/
        ├── users.controller.ts
        ├── users.module.ts
        ├── users.repository.ts
        ├── users.service.ts
        ├── dto/
        │   ├── index.ts
        │   ├── register-request.dto.ts
        │   ├── resend-verification-request.dto.ts
        │   ├── update-user.dto.ts
        │   ├── user-response.dto.ts
        │   └── verify-email-request.dto.ts
        ├── entities/
        │   ├── index.ts
        │   └── user.entity.ts
        ├── enums/
        │   ├── index.ts
        │   ├── user-role.enum.ts
        │   ├── user-status.enum.ts
        │   └── user-subjects.enum.ts
        ├── interfaces/
        │   ├── index.ts
        │   ├── register-payload.interface.ts
        │   ├── resend-verification-payload.interface.ts
        │   └── user.interface.ts
        └── permissions/
            ├── index.ts
            └── user.permissions.ts```

