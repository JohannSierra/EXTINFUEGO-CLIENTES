import { Injectable, NgZone, OnDestroy } from '@angular/core';
import { Subject, Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class RealtimeSyncService implements OnDestroy {
  private eventsUrl = 'https://backend-ef-sp.onrender.com/api/events';
  private eventSource: EventSource | null = null;
  private reconnectTimer: any = null;
  private changeSubject = new Subject<string>();
  private visibilityHandler = () => this.onVisibilityChange();
  private focusHandler = () => this.emitChange('resume');

  readonly changes$: Observable<string> = this.changeSubject.asObservable();

  constructor(private zone: NgZone) {
    if (typeof window !== 'undefined') {
      this.connect();
      document.addEventListener('visibilitychange', this.visibilityHandler);
      window.addEventListener('focus', this.focusHandler);
    }
  }

  private connect() {
    if (this.eventSource || typeof EventSource === 'undefined') return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;

    try {
      this.eventSource = new EventSource(this.eventsUrl);
      this.eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data || '{}');
          if (data.resource && data.resource !== 'connected') {
            this.emitChange(data.resource);
          }
        } catch {}
      };
      this.eventSource.onerror = () => {
        this.disconnect();
        this.scheduleReconnect();
      };
    } catch {
      this.scheduleReconnect();
    }
  }

  private disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.eventSource) {
      this.eventSource.close();
      this.eventSource = null;
    }
  }

  private scheduleReconnect() {
    if (this.reconnectTimer) return;
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, 3000);
  }

  private onVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      this.disconnect();
    } else {
      this.connect();
      this.emitChange('resume');
    }
  }

  private emitChange(resource: string) {
    this.zone.run(() => {
      this.changeSubject.next(resource);
    });
  }

  ngOnDestroy() {
    this.disconnect();
    if (typeof window !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      window.removeEventListener('focus', this.focusHandler);
    }
  }
}
