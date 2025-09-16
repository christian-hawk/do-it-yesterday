import { Directive, Input, TemplateRef, ViewContainerRef, OnInit, OnDestroy, inject } from '@angular/core';
import { Subject, takeUntil } from 'rxjs';
import { PermissionsService } from '../services/permissions.service';
import { CaslAction, RbacSubjects } from '../services/casl-ability.factory';

/**
 * Structural directive to conditionally show/hide elements based on CASL permissions
 * 
 * Usage examples:
 * *canAccess="'create'; subject: 'products'" - Show if user can create products
 * *canAccess="'update'; subject: 'organizations'" - Show if user can update organizations
 * *canAccess="'delete'; subject: 'users'" - Show if user can delete users
 */
@Directive({
    selector: '[canAccess]',
    standalone: true,
})
export class CanAccessDirective implements OnInit, OnDestroy {
    private readonly permissionsService = inject(PermissionsService);
    private readonly templateRef = inject(TemplateRef<any>);
    private readonly viewContainer = inject(ViewContainerRef);
    private readonly destroy$ = new Subject<void>();

    private hasView = false;
    private action: CaslAction = CaslAction.Read;
    private subject: RbacSubjects = RbacSubjects.PRODUCTS;

    @Input() set canAccess(action: CaslAction | string) {
        this.action = action as CaslAction;
        this.updateView();
    }

    @Input() set canAccessSubject(subject: RbacSubjects | string) {
        this.subject = subject as RbacSubjects;
        this.updateView();
    }

    ngOnInit(): void {
        this.updateView();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private updateView(): void {
        this.permissionsService.can$(this.action, this.subject)
            .pipe(takeUntil(this.destroy$))
            .subscribe(canAccess => {
                if (canAccess && !this.hasView) {
                    this.viewContainer.createEmbeddedView(this.templateRef);
                    this.hasView = true;
                } else if (!canAccess && this.hasView) {
                    this.viewContainer.clear();
                    this.hasView = false;
                }
            });
    }
}

/**
 * Alternative directive for inverse logic (hide when user CAN access)
 */
@Directive({
    selector: '[cannotAccess]',
    standalone: true,
})
export class CannotAccessDirective implements OnInit, OnDestroy {
    private readonly permissionsService = inject(PermissionsService);
    private readonly templateRef = inject(TemplateRef<any>);
    private readonly viewContainer = inject(ViewContainerRef);
    private readonly destroy$ = new Subject<void>();

    private hasView = false;
    private action: CaslAction = CaslAction.Read;
    private subject: RbacSubjects = RbacSubjects.PRODUCTS;

    @Input() set cannotAccess(action: CaslAction | string) {
        this.action = action as CaslAction;
        this.updateView();
    }

    @Input() set cannotAccessSubject(subject: RbacSubjects | string) {
        this.subject = subject as RbacSubjects;
        this.updateView();
    }

    ngOnInit(): void {
        this.updateView();
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    private updateView(): void {
        this.permissionsService.cannot$(this.action, this.subject)
            .pipe(takeUntil(this.destroy$))
            .subscribe(cannotAccess => {
                if (cannotAccess && !this.hasView) {
                    this.viewContainer.createEmbeddedView(this.templateRef);
                    this.hasView = true;
                } else if (!cannotAccess && this.hasView) {
                    this.viewContainer.clear();
                    this.hasView = false;
                }
            });
    }
}
