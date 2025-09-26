import { Pipe, PipeTransform, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { PermissionsService } from '../services/permissions.service';
import { CaslAction, RbacSubjects } from '../services/casl-ability.factory';

/**
 * Pipe to check permissions in templates
 * 
 * Usage examples:
 * {{ 'create' | canAccess: 'products' | async }}
 * {{ 'update' | canAccess: 'organizations' | async }}
 * *ngIf="'delete' | canAccess: 'users' | async"
 */
@Pipe({
    name: 'canAccess',
    standalone: true,
})
export class CanAccessPipe implements PipeTransform {
    private readonly permissionsService = inject(PermissionsService);

    transform(action: CaslAction | string, subject: RbacSubjects | string): Observable<boolean> {
        return this.permissionsService.can$(action as CaslAction, subject as RbacSubjects);
    }
}

/**
 * Pipe for inverse permission checks
 */
@Pipe({
    name: 'cannotAccess',
    standalone: true,
})
export class CannotAccessPipe implements PipeTransform {
    private readonly permissionsService = inject(PermissionsService);

    transform(action: CaslAction | string, subject: RbacSubjects | string): Observable<boolean> {
        return this.permissionsService.cannot$(action as CaslAction, subject as RbacSubjects);
    }
}

/**
 * Synchronous pipe for permission checks (use when user data is already loaded)
 */
@Pipe({
    name: 'canAccessSync',
    standalone: true,
    pure: false, // Make it impure so it updates when user changes
})
export class CanAccessSyncPipe implements PipeTransform {
    private readonly permissionsService = inject(PermissionsService);

    transform(action: CaslAction | string, subject: RbacSubjects | string): boolean {
        return this.permissionsService.can(action as CaslAction, subject as RbacSubjects);
    }
}
