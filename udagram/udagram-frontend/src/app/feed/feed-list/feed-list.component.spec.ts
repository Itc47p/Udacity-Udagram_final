import { CUSTOM_ELEMENTS_SCHEMA } from '@angular/core';
import { async, ComponentFixture, TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { FeedListComponent } from './feed-list.component';
import { FeedItem } from '../models/feed-item.model';
import { FeedProviderService } from '../services/feed.provider.service';

describe('FeedListComponent', () => {
  let component: FeedListComponent;
  let fixture: ComponentFixture<FeedListComponent>;
  let getFeed: jasmine.Spy;

  beforeEach(async(() => {
    getFeed = jasmine.createSpy('getFeed');
    TestBed.configureTestingModule({
      declarations: [ FeedListComponent ],
      providers: [{
        provide: FeedProviderService,
        useValue: {
          currentFeed$: new BehaviorSubject<FeedItem[]>([]),
          getFeed
        }
      }],
      schemas: [CUSTOM_ELEMENTS_SCHEMA],
    })
      .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FeedListComponent);
    component = fixture.componentInstance;
  });

  it('shows a retry action when the feed request fails', fakeAsync(() => {
    getFeed.and.returnValue(Promise.reject(new Error('API unavailable')));
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="alert"]').textContent)
      .toContain('Unable to load posts');
    expect(fixture.nativeElement.querySelector('ion-button').textContent)
      .toContain('Try again');
  }));

  it('clears the error after a retry succeeds', fakeAsync(() => {
    getFeed.and.returnValues(
      Promise.reject(new Error('API unavailable')),
      Promise.resolve(undefined)
    );
    fixture.detectChanges();
    tick();
    fixture.detectChanges();

    component.loadFeed();
    tick();
    fixture.detectChanges();

    expect(getFeed).toHaveBeenCalledTimes(2);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  }));
});
