import { DashboardView } from './components/dashboard.js';
import { CalculatorView } from './components/calculator.js';
import { AnalyticsView } from './components/analytics.js';
import { SettingsView } from './components/settings.js';
import { NotificationModal } from './components/notificationModal.js';
import { countryModal } from './components/countryModal.js';
import { notificationService } from './notificationService.js';
import { mockEngine } from './mockData.js';
import { themeService } from './themeService.js';
import { showToast } from './utils/toast.js';

class App {
  constructor() {
    this.currentView = null;
    this.activeTab = 'dashboard'; // 'dashboard', 'calculator', 'analytics', 'settings'
    this.notificationModal = new NotificationModal();
    this.init();
  }

  init() {
    themeService.init();
    if (window.lucide) window.lucide.createIcons();
    this.bindNavigation();
    this.bindNotificationBell();
    this.bindCountryButton();
    this.bindRefreshButton();
    this.updateHeaderBellUI();
    this.updateConnectionBadge(mockEngine.getRates());
    this.navigateTo(this.activeTab);

    // Programar recordatorio diario de la tasa BCV (17:00 VET) si las alertas están activas
    notificationService.scheduleDailyReminder();

    // Suscribir a cambios globales en mockEngine
    mockEngine.subscribe((rates, updatedRateId, action) => {
      if (action === 'rates_refreshed' || action === 'network_status') {
        this.updateConnectionBadge(rates);
      }
      if (action === 'rates_refreshed') {
        notificationService.checkDailyUpdate(mockEngine.getCurrentCountry(), rates);
      }
    });

    // Escuchar toggle de notificaciones
    document.addEventListener('dolarfy:notification_toggled', () => {
      this.updateHeaderBellUI();
    });

    // Escuchar cambios de tema
    document.addEventListener('dolarfy:theme_changed', () => {
      if (this.activeTab === 'analytics' && this.currentView) {
        this.navigateTo('analytics', true);
      }
    });

    // Manejador global para cerrar modales abiertos con tecla Escape o botón Atrás de Android
    window.__dolarfyCloseTopModal = () => {
      const containers = [
        '#licenses-modal-container',
        '#country-modal-container',
        '#notification-modal-container',
        '#about-modal-container',
        '#calc-history-modal-container',
        '#dialog-modal-container'
      ];
      for (const sel of containers) {
        const el = document.querySelector(sel);
        if (el && el.innerHTML.trim().length > 0) {
          el.innerHTML = '';
          return true;
        }
      }
      return false;
    };
    window.__handleAndroidBack = window.__dolarfyCloseTopModal;

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        window.__dolarfyCloseTopModal();
      }
    });
  }

  bindNotificationBell() {
    document.addEventListener('click', (e) => {
      const bellBtn = e.target.closest('#header-bell-btn');
      if (bellBtn) {
        e.preventDefault();
        e.stopPropagation();
        this.notificationModal.open();
      }
    });
  }

  bindCountryButton() {
    document.addEventListener('click', (e) => {
      const countryBtn = e.target.closest('#header-country-btn');
      if (countryBtn) {
        e.preventDefault();
        e.stopPropagation();
        countryModal.open();
      }
    });
  }

  bindRefreshButton() {
    document.addEventListener('click', async (e) => {
      const refreshBtn = e.target.closest('#header-refresh-btn');
      if (refreshBtn) {
        e.preventDefault();
        e.stopPropagation();
        const icon = refreshBtn.querySelector('i');
        if (icon) icon.classList.add('animate-spin');
        try {
          await mockEngine.syncRealRates(true);
          const rates = mockEngine.getRates();
          this.updateConnectionBadge(rates);
          if (rates?._meta?.networkStatus === 'offline') {
            showToast('Sin conexión. Mostrando últimos datos guardados', 'Desconectado', 'wifi-off');
          } else {
            showToast('Tasas actualizadas en tiempo real', 'Sincronizado', 'check-circle');
          }
        } catch (err) {
          this.updateConnectionBadge(mockEngine.getRates());
          showToast('No se pudo conectar a los servidores en vivo', 'Error de Conexión', 'alert-circle');
        } finally {
          setTimeout(() => {
            if (icon) icon.classList.remove('animate-spin');
          }, 600);
        }
      }
    });
  }

  updateHeaderBellUI() {
    const isEnabled = notificationService.isEnabled();
    const dotEl = document.getElementById('header-bell-dot');
    if (dotEl) {
      dotEl.style.display = isEnabled ? 'block' : 'none';
    }
  }

  updateConnectionBadge(rates) {
    const pill = document.getElementById('header-conn-status');
    const dot = document.getElementById('header-conn-dot');
    const text = document.getElementById('header-conn-text');
    if (!pill || !dot || !text) return;

    const isOfflineBrowser = typeof navigator !== 'undefined' && navigator.onLine === false;
    const netStatus = isOfflineBrowser ? 'offline' : (rates?._meta?.networkStatus || 'connecting');

    if (netStatus === 'online') {
      pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/25';
      dot.className = 'w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse';
      text.className = 'text-[9px] font-bold text-emerald-400 leading-none';
      text.textContent = 'En línea';
    } else if (netStatus === 'offline') {
      pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-red-500/10 border border-red-500/25';
      dot.className = 'w-1.5 h-1.5 rounded-full bg-red-400';
      text.className = 'text-[9px] font-bold text-red-400 leading-none';
      text.textContent = 'Desconectado';
    } else {
      pill.className = 'inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/25';
      dot.className = 'w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse';
      text.className = 'text-[9px] font-bold text-amber-400 leading-none';
      text.textContent = 'Conectando';
    }
  }

  bindNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      item.addEventListener('click', (e) => {
        e.preventDefault();
        const tab = item.getAttribute('data-tab');
        if (tab && tab !== this.activeTab) {
          this.navigateTo(tab);
        }
      });
    });
  }

  navigateTo(tab, forceReload = false) {
    if (!forceReload && this.activeTab === tab && this.currentView) {
      return;
    }

    if (this.currentView && typeof this.currentView.destroy === 'function') {
      this.currentView.destroy();
    }

    this.activeTab = tab;
    this.updateBottomNavUI(tab);

    const mainContainer = 'app-view-container';
    
    switch (tab) {
      case 'dashboard':
        this.currentView = new DashboardView(mainContainer);
        break;
      case 'calculator':
        this.currentView = new CalculatorView(mainContainer);
        break;
      case 'analytics':
        this.currentView = new AnalyticsView(mainContainer);
        break;
      case 'settings':
        this.currentView = new SettingsView(mainContainer);
        break;
      default:
        this.currentView = new DashboardView(mainContainer);
    }

    this.currentView.render();
  }

  updateBottomNavUI(activeTab) {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
      const tab = item.getAttribute('data-tab');
      const label = item.querySelector('span');

      if (tab === activeTab) {
        item.className = 'nav-item flex flex-col items-center justify-center text-cyan-400 font-bold transition-all relative';
        if (label) label.className = 'text-[11px] font-bold mt-1 text-cyan-400';
      } else {
        item.className = 'nav-item flex flex-col items-center justify-center text-gray-500 hover:text-gray-300 font-medium transition-all';
        if (label) label.className = 'text-[11px] font-medium mt-1 text-gray-500';
      }
    });
  }
}

// Inicializar la aplicación de forma segura si el DOM ya está listo
const startApp = () => {
  // Registrar Service Worker (solo en contextos seguros / Capacitor)
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }

  if (!window.dolarfyApp) {
    window.dolarfyApp = new App();
  }
};

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startApp);
} else {
  startApp();
}
