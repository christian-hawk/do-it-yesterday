import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { RouterTestingModule } from '@angular/router/testing';
import { DocumentComparisonDetailComponent } from './document-comparison-detail.component';

describe('DocumentComparisonDetailComponent', () => {
    let component: DocumentComparisonDetailComponent;
    let fixture: ComponentFixture<DocumentComparisonDetailComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [DocumentComparisonDetailComponent, HttpClientTestingModule, RouterTestingModule],
        }).compileComponents();

        fixture = TestBed.createComponent(DocumentComparisonDetailComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
