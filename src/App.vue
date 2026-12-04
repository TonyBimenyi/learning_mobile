<template>
  <!-- Splash Screen Overlay -->
  <transition name="splash-fade">
    <div v-if="showSplash" class="splash-screen" role="status" aria-label="MenyAcademy is loading">
      <img class="splash-logo" :src="logoDark" alt="MenyAcademy — Learn. Know. Grow." />

      <div class="splash-footer">
        <div class="splash-loader">
          <span class="splash-loader__bar"></span>
        </div>
        <div class="splash-loader__caption">{{ t('preparingSpace') }}</div>
      </div>
    </div>
  </transition>

  <!-- Exit Prompt Toast -->
  <transition name="toast-fade">
    <div v-if="showExitToast" class="exit-toast">
      <span>{{ t('pressBackAgain') }}</span>
    </div>
  </transition>

  <RouterView />

  <!-- Global picture-in-picture mini player: survives route changes so a
       lesson keeps playing after you go back from the video page. -->
  <MiniVideoPlayer />

  <!-- Global action toast -->
  <AppToast />
</template>

<script>
import { App as CapApp } from '@capacitor/app';
import { SplashScreen } from '@capacitor/splash-screen';
import { useRouter } from 'vue-router';
import { onMounted, ref, watch } from 'vue';
import AppToast from '@/components/AppToast.vue';
import MiniVideoPlayer from '@/components/MiniVideoPlayer.vue';
import { stopMiniPlayer } from '@/services/miniPlayer';
import logoDark from '@/assets/logo-dark.svg';

export default {
  name: 'AppRoot',
  components: { AppToast, MiniVideoPlayer },
  setup() {
    const router = useRouter();
    const showSplash = ref(true);
    const showExitToast = ref(false);
    let lastBackPressTime = 0;
    let toastTimeout = null;

    // Whenever a full lesson page opens, the floating video is done: the user
    // is about to play a (possibly different) video in the main player.
    watch(
      () => router.currentRoute.value,
      (to) => {
        if (to.name === 'course-details') {
          stopMiniPlayer();
        }
      }
    );

    onMounted(async () => {
      // ── Hide native Capacitor splash screen smoothly ──
      try {
        await SplashScreen.hide();
      } catch (_) {
        // Not on native device – ignore
      }

      // ── Show animated branding splash for 2 seconds ──
      setTimeout(() => {
        showSplash.value = false;
      }, 2000);

      // ── Android hardware / gesture back button handler ──
      try {
        await CapApp.addListener('backButton', () => {
          const currentPath = router.currentRoute.value.path;

          // 1. If currently on a sub-page or detail page (not home and not login)
          if (currentPath !== '/home' && currentPath !== '/' && currentPath !== '/login') {
            // Check if there is history in Vue router
            if (window.history.state && window.history.state.back) {
              router.back();
            } else {
              // Fallback: If no back history exists, always go to home
              router.replace('/home');
            }
            return;
          }

          // 2. If already on Home (or Login) page:
          const now = Date.now();
          if (now - lastBackPressTime < 2000) {
            // Second back press within 2s -> exit / minimize app
            showExitToast.value = false;
            CapApp.exitApp().catch(() => {});
          } else {
            // First back press -> prompt user with toast
            lastBackPressTime = now;
            showExitToast.value = true;
            if (toastTimeout) clearTimeout(toastTimeout);
            toastTimeout = setTimeout(() => {
              showExitToast.value = false;
            }, 2000);
          }
        });
      } catch (_) {
        // Not on native – ignore
      }

      // ── Deep link from the AfriPay return page ────────────────────────────
      // soma://open/course/<id>?afripay=...&message=... -> /course/<id>?...
      const handleDeepLink = (urlString) => {
        try {
          const url = new URL(urlString);
          if (url.protocol === 'soma:' && url.hostname === 'open') {
            const target = url.pathname + url.search;
            if (target.startsWith('/course/')) {
              router.push(target);
            }
          }
        } catch (_) {
          // Ignore malformed URLs
        }
      };

      try {
        await CapApp.addListener('appUrlOpen', (event) => handleDeepLink(event.url));
        // Cold start: the link may have launched the app before listeners existed.
        const launch = await CapApp.getLaunchUrl();
        if (launch && launch.url) handleDeepLink(launch.url);
      } catch (_) {
        // Not on native – ignore
      }
    });

    return {
      showSplash,
      showExitToast,
      logoDark,
    };
  },
};
</script>

<style>
/* ── Splash Screen ── */
.splash-screen {
  position: fixed;
  inset: 0;
  z-index: 99999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: calc(env(safe-area-inset-top, 0px) + 32px) 24px calc(env(safe-area-inset-bottom, 0px) + 40px);
  overflow: hidden;
  background: #14234b;
  color: #f4eee3;
  isolation: isolate;
}

/* Faint film grain so the flat brand navy doesn't band. */
.splash-screen::before {
  content: '';
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
  opacity: 0.5;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='160' height='160' filter='url(%23n)' opacity='.045'/%3E%3C/svg%3E");
}

/* The actual MenyAcademy lockup */
.splash-logo {
  display: block;
  width: min(74vw, 312px);
  height: auto;
  animation: splashLogoIn 0.65s cubic-bezier(0.22, 0.9, 0.3, 1) both;
}

@keyframes splashLogoIn {
  from { opacity: 0; transform: translateY(10px) scale(0.985); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}

.splash-footer {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 56px);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  animation: splashFooterIn 0.6s ease-out 0.35s both;
}

@keyframes splashFooterIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}

.splash-loader {
  width: 124px;
  height: 3px;
  border-radius: 3px;
  background: rgba(244, 238, 227, 0.15);
  overflow: hidden;
}

.splash-loader__bar {
  display: block;
  width: 42%;
  height: 100%;
  border-radius: 3px;
  background: #f5a623;
  animation: splash-load 1.5s cubic-bezier(0.55, 0.1, 0.45, 0.9) infinite;
}

@keyframes splash-load {
  0%   { transform: translateX(-55%); }
  100% { transform: translateX(190%); }
}

.splash-loader__caption {
  max-width: min(84vw, 340px);
  text-align: center;
  line-height: 1.5;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: rgba(244, 238, 227, 0.5);
}

/* Fade-out transition for splash */
.splash-fade-leave-active {
  transition: opacity 0.45s ease;
}
.splash-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .splash-logo,
  .splash-footer,
  .splash-loader__bar {
    animation: none !important;
  }
}

/* ── Exit Toast ── */
.exit-toast {
  position: fixed;
  bottom: 80px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(15, 23, 42, 0.92);
  border: 1px solid rgba(255, 255, 255, 0.15);
  backdrop-filter: blur(12px);
  color: #f1f5f9;
  font-size: 0.9rem;
  font-weight: 500;
  padding: 10px 20px;
  border-radius: 9999px;
  box-shadow: 0 8px 30px rgba(0, 0, 0, 0.4);
  z-index: 99999;
  pointer-events: none;
  white-space: nowrap;
}

.toast-fade-enter-active,
.toast-fade-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.toast-fade-enter-from,
.toast-fade-leave-to {
  opacity: 0;
  transform: translate(-50%, 10px);
}
</style>
