import { TestBed } from '@angular/core/testing';
import { unsavedChangesGuard, CanComponentDeactivate } from './unsaved-changes.guard';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';

describe('unsavedChangesGuard', () => {
    const mockRoute = {} as ActivatedRouteSnapshot;
    const mockCurrentState = {} as RouterStateSnapshot;
    const mockNextState = {} as RouterStateSnapshot;

    it('should allow navigation when component has no unsaved changes', () => {
        const component: CanComponentDeactivate = {
            canDeactivate: () => true,
        };

        const result = unsavedChangesGuard(component, mockRoute, mockCurrentState, mockNextState);
        expect(result).toBe(true);
    });

    it('should show confirm dialog when component has unsaved changes', () => {
        const component: CanComponentDeactivate = {
            canDeactivate: () => false,
        };
        spyOn(window, 'confirm').and.returnValue(true);

        const result = unsavedChangesGuard(component, mockRoute, mockCurrentState, mockNextState);

        expect(window.confirm).toHaveBeenCalledTimes(1);
        expect(result).toBe(true);
    });

    it('should block navigation when user cancels confirm dialog', () => {
        const component: CanComponentDeactivate = {
            canDeactivate: () => false,
        };
        spyOn(window, 'confirm').and.returnValue(false);

        const result = unsavedChangesGuard(component, mockRoute, mockCurrentState, mockNextState);

        expect(window.confirm).toHaveBeenCalledTimes(1);
        expect(result).toBe(false);
    });

    it('should include appropriate message in confirm dialog', () => {
        const component: CanComponentDeactivate = {
            canDeactivate: () => false,
        };
        spyOn(window, 'confirm').and.returnValue(true);

        unsavedChangesGuard(component, mockRoute, mockCurrentState, mockNextState);

        const message = (window.confirm as jasmine.Spy).calls.first().args[0];
        expect(message).toContain('unsaved changes');
    });
});
