import { mockEngine } from '../mockData.js';
import { formatCurrency, formatPercentage, formatTime, escapeHtml, getNextBusinessDayName, isPredictionRead, markPredictionRead } from '../utils/formatters.js';
import { showToast } from '../utils/toast.js';

export class DashboardView {
  constructor(containerId) {
    this.container = document.getElementById(containerId);
    this.unsubscribe = null;
    this.selectedDay = 'hoy'; // 'hoy' | 'manana'
  }

  getNextDayLabel(rates) {
    return getNextBusinessDayName(rates || mockEngine.getRates());
  }

  hasNextDayRate(rates) {
    if (!rates) rates = mockEngine.getRates();
    if (!rates || typeof rates !== 'object') return false;

    // Solo considerar pronósticos cuya Fecha Valor corresponda realmente a un día futuro (VET)
    const now = new Date();
    const vetOffsetMs = -4 * 60 * 60 * 1000;
    const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
    const todayIso = new Date(utcMs + vetOffsetMs).toISOString().split('T')[0];

    return Object.values(rates).some(r =>
      r && r.nextDay && r.nextDay.published && typeof r.nextDay.value === 'number' && r.nextDay.value > 0 &&
      (!r.nextDay._iso || String(r.nextDay._iso) > todayIso)
    );
  }

  cleanText(str) {
    if (!str || typeof str !== 'string') return str || '';
    return str.replace(/Fecha\s+Valor\s*:?\s*/gi, '').trim();
  }

  formatSourceTime(ts) {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit', hour12: true });
  }

  getSourceLabel(rates) {
    const meta = (rates && rates._meta) || {};
    const src = meta.source || 'live';
    const time = this.formatSourceTime(meta.cachedAt || meta.fetchedAt);

    switch (src) {
      case 'stale':
        return `<span class="text-[10px] text-amber-400 font-semibold" title="Dato almacenado">Última: ${time}</span>`;
      case 'cache':
        return `<span class="text-[10px] text-gray-400 font-medium" title="Dato almacenado">Caché ${time}</span>`;
      case 'placeholder':
        return `<span class="text-[10px] text-cyan-400/80 font-semibold" title="Estableciendo conexión con las fuentes">Conectando...</span>`;
      case 'offline':
        return `<span class="text-[10px] text-red-400 font-semibold" title="Sin conexión activa">Sin conexión${time ? ` · ${time}` : ''}</span>`;
      default:
        return `<span class="text-[10px] text-emerald-400 font-semibold"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400 inline-block mr-1"></span>En Vivo</span>`;
    }
  }

  _computeBanner(rates) {
    const currentCountry = mockEngine.getCurrentCountry();
    const rateKeys = Object.keys(rates || {}).filter(k => k !== '_meta');
    const mainRate = rates[currentCountry.defaultRateId] || rates[rateKeys[0]] || { name: 'Dólar Oficial (BCV)', currency: 'VES', value: 0 };
    const secondRate = rateKeys.length > 1 ? rates[rateKeys[1]] : null;

    const isManana = this.selectedDay === 'manana' && this.hasNextDayRate(rates);
    const nextDayLabel = this.getNextDayLabel(rates);

    const mainVal = (isManana && mainRate && mainRate.nextDay && mainRate.nextDay.value) ? mainRate.nextDay.value : (mainRate ? mainRate.value : null);
    const secondVal = (secondRate && isManana && secondRate.nextDay && secondRate.nextDay.value) ? secondRate.nextDay.value : (secondRate ? secondRate.value : null);

    let bannerTag = isManana
      ? `Fecha Valor · ${nextDayLabel}`
      : 'Resumen del Día';
    let bannerText = '';
    let bannerSub = '';

    if (isManana) {
      bannerText = (mainVal !== null && mainVal !== undefined && mainVal > 0)
        ? `${this.cleanText(mainRate.name)} (${nextDayLabel}): ${formatCurrency(mainVal, mainRate.currency, 2)}`
        : `${nextDayLabel}: --:--`;
      bannerSub = `Cotización oficial del Banco Central de Venezuela publicada para ${nextDayLabel}.`;
    } else {
      const hasMain = mainVal !== null && mainVal !== undefined && mainVal > 0;
      const isOffline = rates?._meta?.networkStatus === 'offline';
      bannerText = hasMain
        ? `${this.cleanText(mainRate.name)}: ${formatCurrency(mainVal, mainRate.currency, 2)}`
        : `${this.cleanText(mainRate.name)}: --:--`;
      bannerSub = hasMain
        ? `Tasas de referencia actualizadas desde bcv.org.ve.`
        : (isOffline
          ? 'Sin conexión. Conéctate para obtener la primera cotización.'
          : 'Sincronizando tasas oficiales del BCV...');

      if (secondVal && mainVal && mainRate.currency === secondRate.currency) {
        const diff = Math.abs(secondVal - mainVal);
        const gapPercent = ((diff / Math.min(mainVal, secondVal)) * 100).toFixed(1);
        const diffText = formatCurrency(diff, mainRate.currency, 2);
        bannerSub = `Diferencia entre ${mainRate.name} y ${secondRate.name}: ${gapPercent}% (${diffText}).`;
      }
    }

    return { bannerTag, bannerText, bannerSub, isManana, nextDayLabel };
  }

  render() {
    const currentCountry = mockEngine.getCurrentCountry();
    const rates = mockEngine.getRates();
    const rateKeys = Object.keys(rates).filter(k => k !== '_meta');

    const hasNextDay = this.hasNextDayRate(rates);
    this._lastHasNextDay = hasNextDay;
    const showRedDot = hasNextDay && !isPredictionRead(rates);

    const isNextDayDef = typeof localStorage !== 'undefined' && localStorage.getItem('dolarfy_next_day_default') === 'true';
    if (!this._userSelectedDay && isNextDayDef && hasNextDay) {
      this.selectedDay = 'manana';
    } else if (!hasNextDay && this.selectedDay === 'manana') {
      this.selectedDay = 'hoy';
    }

    const { bannerTag, bannerText, bannerSub, isManana, nextDayLabel } = this._computeBanner(rates);

    this.container.innerHTML = `
      <div class="space-y-5 pb-24 animate-fade-in">
        <!-- Header status bar -->
        <div class="flex items-center justify-between bg-white/5 border border-white/10 backdrop-blur-md rounded-2xl p-4">
          <div class="flex items-center space-x-3">
            <span class="relative flex h-3 w-3">
              <span class="relative inline-flex rounded-full h-3 w-3 bg-emerald-500"></span>
            </span>
            <div>
              <p class="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1">
                <i data-lucide="landmark" class="w-3.5 h-3.5 text-emerald-400"></i>
                <span>Monitoreo Oficial BCV (bcv.org.ve)</span>
              </p>
              <p class="text-[11px] text-gray-300 font-semibold mt-0.5">${currentCountry.officialSchedule || 'Cierre Banco Central'}</p>
            </div>
          </div>
          <div id="dash-country-badge" class="text-xs font-bold px-3 py-1.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 flex items-center space-x-1.5">
            <img src="${currentCountry.flagUrl}" alt="${currentCountry.name}" class="w-4 h-4 rounded-full object-cover border border-cyan-500/30">
            <span>${currentCountry.name}</span>
          </div>
        </div>

        <!-- Banner Promocional / Alerta de Mercado -->
        <div class="relative overflow-hidden rounded-2xl bg-gradient-to-r from-cyan-900/40 via-blue-900/30 to-purple-900/40 p-5 border border-white/10">
          <div class="relative z-10">
            <span id="dash-banner-tag" class="bg-cyan-500/20 text-cyan-300 text-xs px-2.5 py-0.5 rounded-full font-semibold">${bannerTag}</span>
            <h3 id="dash-banner-text" class="text-lg font-bold text-white mt-2">${bannerText}</h3>
            <p id="dash-banner-sub" class="text-xs text-gray-300 mt-1">${bannerSub}</p>
          </div>
        </div>

        <!-- Encabezado de Tasas y Selector 'Hoy' / 'Mañana' -->
        <div>
          <div class="flex justify-between items-center mb-3">
            <div>
              <h2 class="text-xs font-bold uppercase tracking-wider text-gray-400">Tasas Principales ${currentCountry.name}</h2>
              <span class="text-xs font-bold text-cyan-400">${currentCountry.currency.code}</span>
            </div>

            <div class="bg-[#131924] border border-white/10 p-1 rounded-2xl flex items-center space-x-1 shadow-inner">
              <button type="button" data-day="hoy" class="dash-day-btn relative px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${this.selectedDay === 'hoy' ? 'bg-cyan-500/20 text-emerald-400 border border-cyan-500/40 shadow-sm' : 'text-gray-400 hover:text-white'}">
                Hoy
              </button>
              <button type="button" data-day="manana" ${!hasNextDay ? 'disabled="disabled"' : ''} class="dash-day-btn relative px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${!hasNextDay ? 'opacity-40 cursor-not-allowed text-gray-500 bg-transparent' : (this.selectedDay === 'manana' ? 'bg-cyan-500/20 text-emerald-400 border border-cyan-500/40 shadow-sm cursor-pointer' : 'text-gray-400 hover:text-white cursor-pointer')}">
                ${showRedDot ? `
                  <span id="dash-red-dot" class="relative flex h-2 w-2">
                    <span class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                    <span class="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                  </span>
                ` : ''}
                <span id="dash-nextday-label">${nextDayLabel}</span>
              </button>
            </div>
          </div>

          <!-- Contenido de Cotizaciones segun la pestaña activa -->
          ${this.renderContentSection(rates, rateKeys, currentCountry, isManana, nextDayLabel)}
        </div>
      </div>
    `;

    this.attachEventListeners();
    this.subscribeToUpdates();
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }

  renderContentSection(rates, rateKeys, currentCountry, isManana, nextDayLabel) {
    if (isManana) {
      return `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in">
          ${rateKeys.map(key => this.renderNextDayRateCard(rates[key], nextDayLabel)).join('')}
        </div>
      `;
    }

    // Modo 'hoy' por defecto
    return `
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-fade-in">
        ${rateKeys.map(key => this.renderRateCard(rates[key], rates)).join('')}
      </div>
    `;
  }

  renderRateCard(rate, rates) {
    if (!rate) return '';
    const hasChange = typeof rate.change === 'number' && !isNaN(rate.change);
    const isPositive = hasChange ? rate.change >= 0 : true;
    const badgeBg = !hasChange
      ? 'bg-white/5 text-gray-400 border-white/10'
      : (isPositive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20');
    const trendIcon = !hasChange ? 'minus' : (isPositive ? 'trending-up' : 'trending-down');
    const pctDisplay = hasChange ? formatPercentage(rate.change) : '--';

    const isLoaded = typeof rate.value === 'number' && !isNaN(rate.value) && rate.value > 0;
    const valueDisplay = isLoaded
      ? formatCurrency(rate.value, rate.currency, rate.value < 10 ? 4 : 2)
      : `<span class="text-white/40 tracking-widest font-mono text-xl">--:--</span>`;

    return `
      <div id="card-${rate.id}" data-calc-rate="${rate.id}" data-calc-day="hoy" class="dash-rate-card glass-card-interactive rounded-2xl p-4 relative overflow-hidden transition-all duration-300 cursor-pointer" title="Toca para calcular con esta tasa">
        <div class="flex justify-between items-start">
          <div class="flex items-center space-x-3">
            <div class="p-2.5 rounded-xl bg-white/5 border border-white/10 text-cyan-400">
              <i data-lucide="${rate.icon || 'coins'}" class="w-5 h-5"></i>
            </div>
            <div>
              <h4 class="font-bold text-gray-100 text-sm">${rate.name}</h4>
              <p class="text-xs text-gray-400">${rate.code}</p>
            </div>
          </div>
          <div class="flex items-center space-x-1.5">
            <span id="badge-${rate.id}" class="inline-flex items-center space-x-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeBg}">
              <i data-lucide="${trendIcon}" class="w-3.5 h-3.5"></i>
              <span>${pctDisplay}</span>
            </span>
            <button type="button" data-copy-rate="${rate.id}" data-copy-day="hoy" title="Copiar tasa" class="dash-copy-rate-btn p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-cyan-400 transition-all active:scale-95 cursor-pointer">
              <i data-lucide="copy" class="w-3.5 h-3.5"></i>
            </button>
          </div>
        </div>

        <div class="mt-4 flex justify-between items-end">
          <p class="text-2xl font-extrabold text-white tracking-tight" id="val-${rate.id}">
            ${valueDisplay}
          </p>
        </div>
      </div>
    `;
  }

  renderNextDayRateCard(rate, nextDayLabel = 'Mañana') {
    if (!rate) return '';

    // Manejo especial para USDT / Crypto (Mercado 24/7 en tiempo real)
    if (rate.id === 'paralelo' || rate.type === 'crypto') {
      const liveVal = rate.value;
      const valueDisplay = typeof liveVal === 'number' && !isNaN(liveVal) && liveVal > 0
        ? formatCurrency(liveVal, rate.currency, 2)
        : `<span class="text-white/40 tracking-widest font-mono text-xl">--:--</span>`;

      return `
        <div id="card-next-${rate.id}" data-calc-rate="${rate.id}" data-calc-day="hoy" class="dash-rate-card glass-card-interactive rounded-2xl p-4 relative overflow-hidden transition-all duration-300 border-yellow-500/30 cursor-pointer" title="Toca para calcular con esta tasa">
          <div class="flex justify-between items-start">
            <div class="flex items-center space-x-3">
              <div class="p-2.5 rounded-xl bg-yellow-500/10 border border-yellow-500/30 text-yellow-300">
                <i data-lucide="${rate.icon || 'coins'}" class="w-5 h-5"></i>
              </div>
              <div>
                <h4 class="font-bold text-gray-100 text-sm">${rate.name}</h4>
                <span class="text-[10px] bg-yellow-500/20 text-yellow-300 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1">
                  <i data-lucide="zap" class="w-3 h-3 text-yellow-400"></i> Binance P2P
                </span>
              </div>
            </div>
            <div class="flex items-center space-x-1.5">
              <span class="inline-flex items-center space-x-1 text-xs font-semibold px-2.5 py-1 rounded-full border bg-emerald-500/10 text-emerald-400 border-emerald-500/20">
                <i data-lucide="trending-up" class="w-3.5 h-3.5"></i>
                <span>En Vivo</span>
              </span>
              <button type="button" data-copy-rate="${rate.id}" data-copy-day="hoy" title="Copiar tasa" class="dash-copy-rate-btn p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-cyan-400 transition-all active:scale-95 cursor-pointer">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </div>

          <div class="mt-4 flex justify-between items-end">
            <div>
              <p id="val-${rate.id}" class="text-2xl font-extrabold text-amber-400 tracking-tight">
                ${valueDisplay}
              </p>
              <p class="text-[11px] text-gray-300 font-medium mt-0.5">Mercado 24/7 en Tiempo Real</p>
            </div>
            <span class="text-[10px] text-yellow-400 font-bold">Sin Cierre</span>
          </div>
        </div>
      `;
    }

    const hasOfficialNextDay = rate.nextDay && rate.nextDay.value && rate.nextDay.published;
    const nextDay = hasOfficialNextDay ? rate.nextDay : null;

    const val = nextDay ? nextDay.value : null;
    const isPositive = nextDay ? nextDay.change >= 0 : true;
    const badgeBg = isPositive ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-red-500/10 text-red-400 border-red-500/20';
    const trendIcon = isPositive ? 'trending-up' : 'trending-down';

    const valueDisplay = val !== null && val !== undefined && !isNaN(val)
      ? formatCurrency(val, rate.currency, val < 10 ? 4 : 2)
      : `<span class="text-white/40 tracking-widest font-mono text-xl">--:--</span>`;

    const badgeTag = hasOfficialNextDay
      ? '<span class="text-[10px] bg-emerald-500/20 text-emerald-300 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"><i data-lucide="check-circle" class="w-3 h-3 text-emerald-400"></i> Oficial BCV</span>'
      : '<span class="text-[10px] bg-amber-500/20 text-amber-300 font-semibold px-2 py-0.5 rounded-full flex items-center gap-1"><i data-lucide="clock" class="w-3 h-3 text-amber-400"></i> Pendiente BCV</span>';

    const dateSubtitle = hasOfficialNextDay
      ? escapeHtml(this.cleanText(nextDay.date)) || `Oficial ${nextDayLabel}`
      : `Pendiente por publicación del BCV`;

    return `
      <div id="card-next-${rate.id}" data-calc-rate="${rate.id}" data-calc-day="prediccion" class="dash-rate-card glass-card-interactive rounded-2xl p-4 relative overflow-hidden transition-all duration-300 border-cyan-500/30 cursor-pointer" title="Toca para calcular con esta tasa">
        <div class="flex justify-between items-start">
          <div class="flex items-center space-x-3">
            <div class="p-2.5 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-300">
              <i data-lucide="${rate.icon || 'coins'}" class="w-5 h-5"></i>
            </div>
            <div>
              <h4 class="font-bold text-gray-100 text-sm">${rate.name}</h4>
              ${badgeTag}
            </div>
          </div>
          <div class="flex items-center space-x-1.5">
            ${hasOfficialNextDay ? `
              <span id="badge-next-${rate.id}" class="inline-flex items-center space-x-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${badgeBg}">
                <i data-lucide="${trendIcon}" class="w-3.5 h-3.5"></i>
                <span>${formatPercentage(nextDay.change)}</span>
              </span>
              <button type="button" data-copy-rate="${rate.id}" data-copy-day="prediccion" title="Copiar tasa" class="dash-copy-rate-btn p-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-gray-400 hover:text-cyan-400 transition-all active:scale-95 cursor-pointer">
                <i data-lucide="copy" class="w-3.5 h-3.5"></i>
              </button>` : `
              <span class="inline-flex items-center space-x-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border bg-white/5 text-gray-400 border-white/10">
                <span>Pendiente</span>
              </span>`}
          </div>
        </div>

        <div class="mt-4 flex justify-between items-end">
          <div>
            <p id="val-${rate.id}" class="text-2xl font-extrabold text-emerald-400 tracking-tight">
              ${valueDisplay}
            </p>
            <p id="date-next-${rate.id}" class="text-[11px] text-gray-300 font-medium mt-0.5">${dateSubtitle}</p>
          </div>
          <span id="ref-next-${rate.id}" class="text-[10px] text-cyan-400 font-bold">Ref. ${nextDayLabel}</span>
        </div>
      </div>
    `;
  }

  attachEventListeners() {
    const dayBtns = this.container.querySelectorAll('.dash-day-btn');
    const rates = mockEngine.getRates();
    dayBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.hasAttribute('disabled') || btn.disabled) return;
        const day = btn.getAttribute('data-day');
        if (day) {
          this._userSelectedDay = true;
          if (day === 'manana') {
            markPredictionRead(rates);
          }
          if (day !== this.selectedDay) {
            this.selectedDay = day;
            this.render();
          }
        }
      });
    });

    const copyBtns = this.container.querySelectorAll('.dash-copy-rate-btn');
    copyBtns.forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.preventDefault();
        e.stopPropagation();
        const rateId = btn.getAttribute('data-copy-rate');
        const copyDay = btn.getAttribute('data-copy-day');
        const currentRates = mockEngine.getRates();
        const r = currentRates[rateId];
        if (!r) return;
        const val = (copyDay === 'prediccion' && r.nextDay && r.nextDay.published && r.nextDay.value)
          ? r.nextDay.value
          : r.value;
        if (typeof val !== 'number' || isNaN(val)) return;
        const formatted = val.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(formatted);
          }
        } catch (err) {}
        showToast(`${r.name}: Bs. ${formatted} copiado`, 'Tasa Copiada', 'check-circle');
      });
    });

    const cards = this.container.querySelectorAll('.dash-rate-card');
    cards.forEach(card => {
      card.addEventListener('click', (e) => {
        if (e.target.closest('.dash-copy-rate-btn')) return;
        const rateId = card.getAttribute('data-calc-rate');
        const day = card.getAttribute('data-calc-day') || 'hoy';
        if (rateId && typeof window !== 'undefined' && window.dolarfyApp) {
          window.__dolarfyCalcPreset = { rateId, day };
          window.dolarfyApp.navigateTo('calculator', true);
        }
      });
    });
  }

  subscribeToUpdates() {
    if (this.unsubscribe) this.unsubscribe();

    this.unsubscribe = mockEngine.subscribe((rates, updatedId, action) => {
      if (action === 'rates_refreshed') {
        const hasNextDay = this.hasNextDayRate(rates);
        // Solo reconstruir el DOM cuando cambia la disponibilidad de la publicación del BCV.
        // En flujo normal ('hoy' o 'mañana') se actualizan los nodos en sitio (sin re-render).
        if (hasNextDay !== this._lastHasNextDay) {
          this._lastHasNextDay = hasNextDay;
          this.render();
        } else {
          this._patchRates(rates);
        }
      }
    });
  }

  _patchRates(rates) {
    if (!rates || typeof rates !== 'object') return;
    const rateKeys = Object.keys(rates).filter(k => k !== '_meta');
    const isManana = this.selectedDay === 'manana';
    let iconsChanged = false;

    for (const key of rateKeys) {
      const r = rates[key];
      if (!r || typeof r !== 'object') continue;

      // En modo 'Mañana' las tarjetas oficiales muestran la Fecha Valor publicada;
      // las tarjetas crypto (paralelo) siempre muestran el mercado en vivo.
      const isCrypto = r.id === 'paralelo' || r.type === 'crypto';
      const display = (isManana && !isCrypto && r.nextDay && r.nextDay.published)
        ? r.nextDay
        : r;

      const valEl = document.getElementById(`val-${key}`);
      if (valEl) {
        const val = typeof display.value === 'number' && !isNaN(display.value) && display.value > 0 ? display.value : null;
        const text = val !== null
          ? formatCurrency(val, r.currency, val < 10 ? 4 : 2)
          : '--:--';
        if (valEl.dataset.last !== text) {
          valEl.dataset.last = text;
          if (val !== null) {
            valEl.textContent = text;
          } else {
            valEl.innerHTML = `<span class="text-white/40 tracking-widest font-mono text-xl">--:--</span>`;
          }
        }
      }

      const badgeEl = document.getElementById(isManana ? `badge-next-${key}` : `badge-${key}`);
      if (badgeEl) {
        const hasChange = typeof display.change === 'number' && !isNaN(display.change);
        const isPositive = hasChange ? display.change >= 0 : true;
        const pctText = hasChange ? formatPercentage(display.change) : '--';
        const txtEl = badgeEl.querySelector('span');
        if (txtEl && txtEl.textContent !== pctText) txtEl.textContent = pctText;

        const iconEl = badgeEl.querySelector('i');
        const nextIcon = !hasChange ? 'minus' : (isPositive ? 'trending-up' : 'trending-down');
        if (iconEl && iconEl.getAttribute('data-lucide') !== nextIcon) {
          iconEl.setAttribute('data-lucide', nextIcon);
          iconsChanged = true;
        }

        const nextBadgeClasses = !hasChange
          ? 'bg-white/5 text-gray-400 border-white/10'
          : (isPositive
            ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
            : 'bg-red-500/10 text-red-400 border-red-500/20');
        badgeEl.className = `inline-flex items-center space-x-1 text-xs font-semibold px-2.5 py-1 rounded-full border ${nextBadgeClasses}`;
      }

      if (isManana && !isCrypto && r.nextDay && r.nextDay.published) {
        const nextLabel = this.getNextDayLabel(rates);
        const dateEl = document.getElementById(`date-next-${key}`);
        const newDateText = this.cleanText(r.nextDay.date) || `Oficial ${nextLabel}`;
        if (dateEl && dateEl.textContent !== newDateText) {
          dateEl.textContent = newDateText;
        }
        const refEl = document.getElementById(`ref-next-${key}`);
        const newRefText = `Ref. ${nextLabel}`;
        if (refEl && refEl.textContent !== newRefText) {
          refEl.textContent = newRefText;
        }
      }
    }

    const nextDayBtnLabel = document.getElementById('dash-nextday-label');
    const currentNextLabel = this.getNextDayLabel(rates);
    if (nextDayBtnLabel && nextDayBtnLabel.textContent !== currentNextLabel) {
      nextDayBtnLabel.textContent = currentNextLabel;
    }

    // Banner
    const banner = this._computeBanner(rates);
    const tagEl = document.getElementById('dash-banner-tag');
    const textEl = document.getElementById('dash-banner-text');
    const subEl = document.getElementById('dash-banner-sub');
    if (tagEl && tagEl.textContent !== banner.bannerTag) tagEl.textContent = banner.bannerTag;
    if (textEl && textEl.textContent !== banner.bannerText) textEl.textContent = banner.bannerText;
    if (subEl && subEl.textContent !== banner.bannerSub) subEl.textContent = banner.bannerSub;

    if (iconsChanged && window.lucide) window.lucide.createIcons();
  }

  destroy() {
    if (this.unsubscribe) {
      this.unsubscribe();
    }
  }
}
