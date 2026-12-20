import { APP_VERSION } from '../constants.js';
import { showDialogModal } from '../utils/toast.js';

export class AboutModal {
  constructor() {
    this.modalEl = null;
  }

  init() {
    let container = document.getElementById('about-modal-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'about-modal-container';
      document.body.appendChild(container);
    }
    this.modalEl = container;
  }

  open() {
    this.init();
    this.render();
    if (window.lucide) window.lucide.createIcons();
  }

  close() {
    if (this.modalEl) {
      this.modalEl.innerHTML = '';
    }
  }

  render() {
    this.modalEl.innerHTML = `
      <div id="about-modal-backdrop" class="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
        <div class="w-full max-w-sm bg-[#111622] border border-cyan-500/20 rounded-3xl shadow-2xl overflow-hidden flex flex-col animate-scale-up">
          
          <!-- Header -->
          <div class="p-5 pb-3 flex items-center space-x-3">
            <img src="assets/img/logo-sin-fondo.webp" alt="Dolarfy Logo" class="w-8 h-8 object-contain">
            <div>
              <h3 class="text-xl font-extrabold text-white tracking-tight">Acerca de la app</h3>
              <span class="text-[10px] text-gray-400 font-semibold">Dolarfy Mobile</span>
            </div>
          </div>

          <!-- Content -->
          <div class="px-5 space-y-4 text-xs">
            
            <!-- Desarrollador -->
            <div class="flex items-center space-x-3 border-b border-white/5 pb-3">
              <i data-lucide="code-2" class="w-5 h-5 text-white shrink-0"></i>
              <div>
                <span class="text-[11px] font-semibold text-gray-400 block">Desarrollador</span>
                <span class="text-xs font-extrabold text-white block mt-0.5">Adrian Bello</span>
              </div>
            </div>

            <!-- Fuente de datos -->
            <div class="flex items-center space-x-3 border-b border-white/5 pb-3">
              <i data-lucide="layers" class="w-5 h-5 text-white shrink-0"></i>
              <div>
                <span class="text-[11px] font-semibold text-gray-400 block">Fuente de datos</span>
                <a href="https://www.bcv.org.ve" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold text-cyan-400 hover:underline flex items-center gap-1 mt-0.5">
                  <span>Tasa oficial BCV</span>
                  <i data-lucide="external-link" class="w-3 h-3"></i>
                </a>
              </div>
            </div>

            <!-- Política de privacidad -->
            <div class="flex items-center space-x-3 border-b border-white/5 pb-3">
              <i data-lucide="shield-check" class="w-5 h-5 text-white shrink-0"></i>
              <div>
                <span class="text-[11px] font-semibold text-gray-400 block">Política de privacidad</span>
                <a href="https://adrianjesus1209-beep.github.io/dolarfy-app/privacidad.html" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold text-cyan-400 hover:underline flex items-center gap-1 mt-0.5">
                  <span>Ver</span>
                  <i data-lucide="external-link" class="w-3 h-3"></i>
                </a>
              </div>
            </div>

            <!-- Condiciones de servicio -->
            <div class="flex items-center space-x-3 border-b border-white/5 pb-3">
              <i data-lucide="gavel" class="w-5 h-5 text-white shrink-0"></i>
              <div>
                <span class="text-[11px] font-semibold text-gray-400 block">Condiciones de servicio</span>
                <a href="https://adrianjesus1209-beep.github.io/dolarfy-app/condiciones.html" target="_blank" rel="noopener noreferrer" class="text-xs font-extrabold text-cyan-400 hover:underline flex items-center gap-1 mt-0.5">
                  <span>Ver</span>
                  <i data-lucide="external-link" class="w-3 h-3"></i>
                </a>
              </div>
            </div>

            <!-- Aviso legal -->
            <div class="space-y-1.5 bg-black/40 p-3.5 rounded-2xl border border-white/5">
              <h4 class="text-xs font-extrabold text-white">Aviso legal:</h4>
              <p class="text-[10px] text-gray-400 leading-relaxed">
                Esta aplicación NO representa a ninguna entidad gubernamental ni bancaria. No tenemos afiliación con el Banco Central de Venezuela. Los datos son obtenidos a través de una API que consulta la página oficial del BCV. El uso de la información es responsabilidad exclusiva del usuario.
              </p>
            </div>

            <!-- Licencias de código abierto -->
            <div class="text-center pt-1">
              <button id="about-open-source-btn" type="button" class="text-xs font-extrabold text-emerald-400 hover:underline flex items-center justify-center gap-1.5 mx-auto cursor-pointer">
                <i data-lucide="file-text" class="w-3.5 h-3.5"></i>
                <span>Licencias de código abierto</span>
              </button>
              <p class="text-[10px] text-gray-500 font-semibold mt-2">Versión ${APP_VERSION}</p>
            </div>

          </div>

          <!-- Footer / Actions -->
          <div class="p-4 pt-2 text-right">
            <button id="close-about-modal-btn" type="button" class="text-xs font-extrabold text-cyan-400 hover:text-cyan-300 px-4 py-2 rounded-xl transition-all cursor-pointer active:scale-95">
              Cerrar
            </button>
          </div>

        </div>
      </div>
    `;

    this.attachEvents();
  }

  attachEvents() {
    const backdrop = document.getElementById('about-modal-backdrop');
    const closeBtn = document.getElementById('close-about-modal-btn');
    const openSourceBtn = document.getElementById('about-open-source-btn');

    backdrop?.addEventListener('click', (e) => {
      if (e.target === backdrop) this.close();
    });

    closeBtn?.addEventListener('click', () => this.close());

    openSourceBtn?.addEventListener('click', () => {
      showDialogModal({
        title: 'Licencias de Código Abierto',
        body: 'Dolarfy hace uso de librerías de código abierto incluyendo Lucide Icons, ApexCharts, TailwindCSS y bibliotecas de utilidades bajo licencia MIT.',
        icon: 'file-text'
      });
    });
  }
}

export const aboutModal = new AboutModal();
