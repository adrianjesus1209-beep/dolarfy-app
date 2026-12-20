import { APP_VERSION } from '../constants.js';

const LICENSE_TEXTS = {
  MIT: (holder) => `MIT License

Copyright (c) ${holder}

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.`,

  ISC: (holder) => `ISC License

Copyright (c) ${holder}

Permission to use, copy, modify, and/or distribute this software for any purpose with or without fee is hereby granted, provided that the above copyright notice and this permission notice appear in all copies.

THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT, NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE OF THIS SOFTWARE.`,

  'Apache-2.0': (holder) => `Apache License, Version 2.0

Copyright ${holder}

Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at:

http://www.apache.org/licenses/LICENSE-2.0

Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.`,

  'OFL-1.1': (holder) => `SIL Open Font License, Version 1.1

Copyright ${holder}

This Font Software is licensed under the SIL Open Font License, Version 1.1. Permission is hereby granted, free of charge, to any person obtaining a copy of the Font Software, to use, study, copy, merge, embed, modify, redistribute, and sell modified and unmodified copies of the Font Software, subject to the conditions of the SIL Open Font License 1.1:

https://openfontlicense.org`
};

const OPEN_SOURCE_PACKAGES = [
  { name: '@capacitor/android', version: '8.6.0', spdx: 'MIT', holder: 'Ionic / Drifty Co.' },
  { name: '@capacitor/core', version: '8.6.0', spdx: 'MIT', holder: 'Ionic / Drifty Co.' },
  { name: '@svgdotjs/svg.js', version: '3.x', spdx: 'MIT', holder: '2016-2019 Wout Fierens' },
  { name: 'androidx.activity', version: '1.11.0', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.appcompat', version: '1.7.1', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.coordinatorlayout', version: '1.3.0', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.core', version: '1.17.0', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.core:core-splashscreen', version: '1.2.0', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.fragment', version: '1.8.9', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.webkit', version: '1.14.0', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'androidx.work:work-runtime', version: '2.9.1', spdx: 'Apache-2.0', holder: 'The Android Open Source Project' },
  { name: 'apexcharts', version: '3.49.1', spdx: 'MIT', holder: '2018-2024 ApexCharts' },
  { name: 'firebase-messaging (firebase-bom)', version: '33.7.0', spdx: 'Apache-2.0', holder: 'Google LLC' },
  { name: 'lucide', version: '1.43.0', spdx: 'ISC', holder: 'Lucide Contributors' },
  { name: 'org.apache.cordova:framework', version: '14.0.1', spdx: 'Apache-2.0', holder: 'The Apache Software Foundation' },
  { name: 'Plus Jakarta Sans', version: '2.x', spdx: 'OFL-1.1', holder: 'Tokotype' },
  { name: 'tailwindcss', version: '3.4.10', spdx: 'MIT', holder: 'Tailwind Labs, Inc.' }
];

export class LicensesModal {
  constructor() {
    this.modalEl = null;
    this.selectedPkg = null;
  }

  init() {
    let container = document.getElementById('licenses-modal-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'licenses-modal-container';
      document.body.appendChild(container);
    }
    this.modalEl = container;
  }

  open() {
    this.selectedPkg = null;
    this.init();
    this.render();
    if (window.lucide) window.lucide.createIcons();
  }

  close() {
    this.selectedPkg = null;
    if (this.modalEl) {
      this.modalEl.innerHTML = '';
    }
  }

  render() {
    if (!this.modalEl) return;

    const isDetail = Boolean(this.selectedPkg);
    const title = isDetail ? this.selectedPkg.name : 'Licencias';

    const listBody = `
      <div class="flex-1 overflow-y-auto px-5 pb-10">
        <!-- Cabecera centrada estilo LicensePage -->
        <div class="py-8 text-center space-y-1">
          <h2 class="text-2xl font-extrabold text-white tracking-tight">Dolarfy</h2>
          <p class="text-xs font-medium text-gray-400">${APP_VERSION}</p>
          <p class="text-xs font-medium text-gray-400 pt-2">Dolarfy Mobile</p>
          <p class="text-xs font-semibold text-gray-300 pt-3">Powered by Capacitor</p>
        </div>

        <!-- Listado de librerías -->
        <div class="max-w-md mx-auto divide-y divide-white/5">
          ${OPEN_SOURCE_PACKAGES.map((pkg, idx) => `
            <button type="button" data-license-idx="${idx}" class="w-full py-4 px-2 flex items-center justify-between text-left hover:bg-white/5 rounded-xl transition-colors cursor-pointer group">
              <div>
                <div class="text-sm font-semibold text-white group-hover:text-cyan-400 transition-colors">${pkg.name}</div>
                <div class="text-xs text-gray-400 mt-0.5">1 licencia &middot; ${pkg.spdx} &middot; v${pkg.version}</div>
              </div>
              <i data-lucide="chevron-right" class="w-4 h-4 text-gray-500 group-hover:text-cyan-400 shrink-0 transition-colors"></i>
            </button>
          `).join('')}
        </div>
      </div>
    `;

    const detailBody = isDetail ? `
      <div class="flex-1 overflow-y-auto px-5 py-6">
        <div class="max-w-md mx-auto space-y-4">
          <div class="bg-[#111622] border border-white/10 rounded-2xl p-4">
            <span class="text-[11px] font-semibold text-cyan-400 uppercase tracking-wider">${this.selectedPkg.spdx} &middot; v${this.selectedPkg.version}</span>
            <h3 class="text-base font-extrabold text-white mt-0.5">${this.selectedPkg.name}</h3>
            <p class="text-xs text-gray-400 mt-1">${this.selectedPkg.holder}</p>
          </div>
          <pre class="text-[11px] text-gray-300 leading-relaxed whitespace-pre-wrap font-sans bg-black/40 border border-white/5 rounded-2xl p-4">${LICENSE_TEXTS[this.selectedPkg.spdx](this.selectedPkg.holder)}</pre>
        </div>
      </div>
    ` : '';

    this.modalEl.innerHTML = `
      <div id="licenses-modal-screen" class="fixed inset-0 z-[120] bg-[#0B0E14] flex flex-col animate-fade-in">
        <!-- Top Bar -->
        <div id="licenses-topbar" class="safe-top sticky top-0 z-10 bg-[#0B0E14]/95 backdrop-blur-xl border-b border-white/10 px-4 py-3.5 flex items-center space-x-3">
          <button id="licenses-back-btn" type="button" aria-label="Volver" class="p-1.5 -ml-1.5 rounded-xl text-white hover:bg-white/10 transition-colors cursor-pointer active:scale-95">
            <i data-lucide="arrow-left" class="w-5 h-5"></i>
          </button>
          <h3 class="text-base font-extrabold text-white tracking-tight truncate">${title}</h3>
        </div>

        ${isDetail ? detailBody : listBody}
      </div>
    `;

    this.attachEvents();
  }

  attachEvents() {
    const backBtn = document.getElementById('licenses-back-btn');
    backBtn?.addEventListener('click', () => {
      if (this.selectedPkg) {
        this.selectedPkg = null;
        this.render();
        if (window.lucide) window.lucide.createIcons();
      } else {
        this.close();
      }
    });

    const items = this.modalEl?.querySelectorAll('[data-license-idx]');
    items?.forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-license-idx'));
        if (!Number.isNaN(idx) && OPEN_SOURCE_PACKAGES[idx]) {
          this.selectedPkg = OPEN_SOURCE_PACKAGES[idx];
          this.render();
          if (window.lucide) window.lucide.createIcons();
        }
      });
    });
  }
}

export const licensesModal = new LicensesModal();
