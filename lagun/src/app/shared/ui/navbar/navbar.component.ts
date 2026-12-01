import { Component, HostListener, inject, ChangeDetectorRef, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterModule, NavigationEnd } from '@angular/router';
import { combineLatest, fromEvent, merge, map, startWith, shareReplay, filter, Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';

@Component({
  selector: 'app-navbar',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './navbar.component.html'
})
export class NavbarComponent implements OnInit, OnDestroy {
  private auth = inject(AuthService);
  private router = inject(Router);
  private cd = inject(ChangeDetectorRef);
  private routerSub?: Subscription;
  private profileHoverTimer?: ReturnType<typeof setTimeout>;

  isScrolled = false;
  profileMenuOpen = false;
  isMobileOpen = false;

  private readonly initialVm = {
    ready: true,
    loggedIn: false,
    offlineProfile: null,
    profile: null,
    avatarUrl: null,
    fullName: '',
    role: 'reader',
    initial: 'U',
    isOffline: !navigator.onLine,
    canSeeWriterPanel: false,
    canSeeAdminPanel: false
  };

  readonly vm$ = combineLatest({
    ready: this.auth.readyChanges().pipe(startWith(true)),
    session: this.auth.sessionChanges(),
    profile: this.auth.profileChanges().pipe(startWith(null)),
    connectivity: merge(
      fromEvent(window, 'online'),
      fromEvent(window, 'offline')
    ).pipe(
      map(() => navigator.onLine),
      startWith(navigator.onLine)
    )
  }).pipe(
    map(({ session, profile, connectivity }) => {
      const userId = session?.user?.id ?? null;
      const loggedIn = !!userId;

      const validProfile = loggedIn && profile?.id === userId
        ? profile
        : null;

      const offlineProfile = !connectivity
        ? this.auth.offlineProfileSnapshot()
        : null;

      const currentProfile = validProfile ?? offlineProfile;
      const role = validProfile?.role ?? 'reader';
      const fullName = currentProfile?.full_name ?? '';
      const avatarUrl = validProfile?.avatar_url ?? null;
      const active = validProfile?.is_active !== false;

      return {
        ready: true,
        loggedIn,
        offlineProfile,
        profile: validProfile,
        avatarUrl,
        fullName,
        role,
        initial: (fullName.trim()[0] || 'U').toUpperCase(),
        isOffline: !connectivity,
        canSeeWriterPanel:
          connectivity &&
          loggedIn &&
          active &&
          (
            role === 'writer' ||
            role === 'admin' ||
            role === 'superadmin'
          ),
        canSeeAdminPanel:
          connectivity &&
          loggedIn &&
          active &&
          (
            role === 'admin' ||
            role === 'superadmin'
          )
      };
    }),
    startWith(this.initialVm),
    shareReplay(1)
  );

  links = [
    { label: 'Noticias', path: '/news' },
    { label: 'Reseñas', path: '/reviews' }
  ];

  ngOnInit() {
    if (navigator.onLine) {
      this.auth.refreshRole();
    }

    void this.auth.init().then(() => {
      this.cd.markForCheck();
    }).catch(error => {
      console.error(error);
    });

    this.routerSub = this.router.events.pipe(
      filter(event => event instanceof NavigationEnd)
    ).subscribe(() => {
      this.isMobileOpen = false;
      this.profileMenuOpen = false;

      setTimeout(() => {
        this.cd.markForCheck();
        this.cd.detectChanges();
      }, 0);
    });
  }

  ngOnDestroy() {
    this.routerSub?.unsubscribe();
    clearTimeout(this.profileHoverTimer);
  }

  @HostListener('window:scroll', [])
  onWindowScroll() {
    const scroll = window.scrollY > 20;

    if (this.isScrolled !== scroll) {
      this.isScrolled = scroll;
      this.cd.detectChanges();
    }
  }

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent) {
    const target = event.target as HTMLElement;

    if (!target.closest('.relative')) {
      this.isMobileOpen = false;
      this.profileMenuOpen = false;
      this.cd.detectChanges();
    }
  }

  @HostListener('window:online', [])
  async onOnline() {
    try {
      const session = await this.auth.sessionForSync();

      if (session) {
        await this.auth.refreshRole();
      }
    } catch (error) {
      console.error(error);
    }

    this.cd.markForCheck();
    this.cd.detectChanges();
  }

  @HostListener('window:offline', [])
  onOffline() {
    this.cd.markForCheck();
    this.cd.detectChanges();
  }

  @HostListener('window:resize', [])
  onResize() {
    if (window.innerWidth >= 1024) {
      this.isMobileOpen = false;
    } else {
      this.profileMenuOpen = false;
    }

    this.cd.detectChanges();
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.closeMenus();
  }

  closeMenus() {
    clearTimeout(this.profileHoverTimer);
    this.isMobileOpen = false;
    this.profileMenuOpen = false;
    this.cd.detectChanges();
  }

  toggleMobile(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    this.isMobileOpen = !this.isMobileOpen;
    this.profileMenuOpen = false;

    this.cd.detectChanges();
  }

  openProfileOnHover(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;

    clearTimeout(this.profileHoverTimer);
    this.profileMenuOpen = true;
  }

  closeProfileOnHover(event: PointerEvent) {
    if (event.pointerType !== 'mouse') return;

    this.profileHoverTimer = setTimeout(() => {
      this.profileMenuOpen = false;
      this.cd.markForCheck();
    }, 220);
  }

  toggleProfileMenu(event: MouseEvent) {
    event.preventDefault();
    event.stopPropagation();

    clearTimeout(this.profileHoverTimer);
    this.profileMenuOpen = !this.profileMenuOpen;
    this.isMobileOpen = false;

    this.cd.detectChanges();
  }

  navigate(path: string) {
    this.isMobileOpen = false;
    this.profileMenuOpen = false;

    this.router.navigate([path]);
    this.cd.detectChanges();
  }

  goLogin() {
    this.navigate('/login');
  }

  async logout() {
    const success = await this.auth.signOut();

    if (!success) return;

    this.isMobileOpen = false;
    this.profileMenuOpen = false;

    await this.router.navigate(['/']);
    this.cd.detectChanges();
  }
}
