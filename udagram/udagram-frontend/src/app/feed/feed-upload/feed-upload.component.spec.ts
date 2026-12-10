import { async, ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { IonicModule, LoadingController, ModalController } from '@ionic/angular';

import { FeedUploadComponent } from './feed-upload.component';
import { FeedProviderService } from '../services/feed.provider.service';

describe('FeedUploadComponent', () => {
  let fixture: ComponentFixture<FeedUploadComponent>;
  let modalController: jasmine.SpyObj<ModalController>;

  beforeEach(async(() => {
    modalController = jasmine.createSpyObj('ModalController', ['dismiss']);
    TestBed.configureTestingModule({
      declarations: [FeedUploadComponent],
      imports: [ReactiveFormsModule, IonicModule.forRoot()],
      providers: [
        { provide: FeedProviderService, useValue: {} },
        { provide: LoadingController, useValue: {} },
        { provide: ModalController, useValue: modalController }
      ]
    }).compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(FeedUploadComponent);
    fixture.detectChanges();
  });

  it('returns home without submitting when the upload form is empty', () => {
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const post = form.querySelector('ion-button[type="submit"]') as HTMLIonButtonElement;
    const back = form.querySelector('ion-button[color="medium"]') as HTMLIonButtonElement;
    const submit = spyOn(fixture.componentInstance, 'onSubmit');

    expect(post.disabled).toBe(true);
    expect(back.disabled).not.toBe(true);
    back.click();
    expect(modalController.dismiss).toHaveBeenCalled();
    expect(submit).not.toHaveBeenCalled();
  });

  it('opens the photo picker without submitting, including after a preview is shown', () => {
    const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
    const input = form.querySelector('input[type="file"]') as HTMLInputElement;
    const select = form.querySelector('ion-button[color="primary"][type="button"]') as HTMLIonButtonElement;
    const openPicker = spyOn(input, 'click');
    const submit = spyOn(fixture.componentInstance, 'onSubmit');

    select.click();
    fixture.componentInstance.previewDataUrl = 'data:image/png;base64,iVBORw0KGgo=';
    fixture.detectChanges();
    select.click();

    expect(openPicker).toHaveBeenCalledTimes(2);
    expect(form.querySelector('img[alt="Selected photo preview"]')).not.toBeNull();
    expect(submit).not.toHaveBeenCalled();
  });
});
