import { Component, OnInit, OnDestroy, HostListener, inject, signal } from "@angular/core";
import { Router, RouterOutlet, RouterLink, NavigationEnd } from "@angular/router";
import { NavbarComponent } from "../../shared/ui/navbar/navbar.component";
import { FooterComponent } from "../../shared/ui/footer/footer.component";
import { AuthService } from "../../core/auth/auth.service";
import { EditorSyncService } from "../../core/offline/editor-sync.service";
import { filter, Subscription } from "rxjs";

interface InstallPrompt extends Event {
  prompt(): Promise<unknown>;
}

@Component({
  selector: "lagun-public-layout",
  standalone: true,
  imports: [RouterOutlet, RouterLink, NavbarComponent, FooterComponent],
  template: `
    <div class="min-h-screen bg-[#05010d] text-white relative flex flex-col overflow-x-hidden">
      <div class="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] brightness-50 contrast-150 pointer-events-none z-0"></div>

      <div class="pointer-events-none absolute inset-0 z-0
        bg-[radial-gradient(circle_at_top_left,rgba(0,229,255,0.07),transparent_35%),
             radial-gradient(circle_at_top_right,rgba(255,44,223,0.07),transparent_35%),
             radial-gradient(circle_at_bottom_left,rgba(124,58,237,0.05),transparent_40%)]">
      </div>

      <app-navbar class="relative z-50"></app-navbar>

      <main class="relative z-10 flex-grow has-[app-news-modal]:z-[70] has-[app-review-modal]:z-[70]">
        <router-outlet></router-outlet>
      </main>

      @if (!sync.online() || installPrompt()) {
        <aside class="fixed bottom-4 inset-x-4 z-[60] mx-auto flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-cyan-400/25 bg-[#110D1A] px-4 py-2 text-sm text-cyan-100 shadow-xl">
          @if (!sync.online()) {
            <span role="status">Sin conexión</span>
            @if (auth.editorIdentity()) {
              <a class="underline" routerLink="/writer">Abrir editor</a>
            }
          }
          @if (sync.online() && installPrompt()) {
            <button type="button" class="font-semibold underline" (click)="install()">Instalar LAGUN</button>
          }
        </aside>
      }

      <app-footer class="relative z-10"></app-footer>
    </div>
  `,
})
export class PublicLayoutComponent implements OnInit, OnDestroy {
  readonly sync = inject(EditorSyncService);
  readonly auth = inject(AuthService);
  readonly installPrompt = signal<InstallPrompt | null>(null);

  @HostListener('window:beforeinstallprompt', ['$event'])
  captureInstall(event: Event) {
    event.preventDefault();
    this.installPrompt.set(event as InstallPrompt);
  }

  @HostListener('window:appinstalled')
  clearInstall() {
    this.installPrompt.set(null);
  }

  async install() {
    const prompt = this.installPrompt();
    this.clearInstall();
    await prompt?.prompt();
  }

  private router = inject(Router);
  private navigationSub?: Subscription;

  ngOnInit() {
    this.sync.start();
    this.navigationSub = this.router.events
      .pipe(filter((event) => event instanceof NavigationEnd))
      .subscribe(() => {
        window.scrollTo({
          top: 0,
          left: 0,
          behavior: "instant" as ScrollBehavior
        });

        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
      });
  }

  ngOnDestroy() {
    this.navigationSub?.unsubscribe();
  }
}