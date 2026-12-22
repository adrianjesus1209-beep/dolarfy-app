/**
 * Motor de tasas de cambio de Dolarfy
 * Gestiona el ciclo de vida de los datos: caché, sincronización y suscripciones.
 */

import { COUNTRIES_DATA } from './countriesData.js';
import { apiService } from './apiService.js';
import { RATES_CACHE_KEY_PREFIX } from './constants.js';

const POLL_INTERVAL_MS = 15 * 1000; // Base de polling; cada fuente gestiona su propia cadencia/TTL

class RatesEngine {
  constructor() {
    this.countries = COUNTRIES_DATA;
    this.listeners = [];
    this._timer = null;
    this._hydrateCacheSync();
    this._bindNativeBridge();
    this._bindAsyncApiUpdates();
    this._bindNetworkEvents();
    this.syncRealRates(false);
    this._startPolling();
  }

  _bindAsyncApiUpdates() {
    apiService.onAsyncUpdate = (updatedRates) => {
      if (!updatedRates) return;
      const current = this.getCurrentCountry();
      const changed = this.hasRatesChanged(current.rates, updatedRates);
      current.rates = updatedRates;
      if (changed) {
        this._notify(null, 'rates_refreshed');
      }
    };
  }

  _bindNativeBridge() {
    if (typeof window !== 'undefined') {
      window.__onDolarfyNativeSync = () => {
        const current = this.getCurrentCountry();
        const oldRates = JSON.parse(JSON.stringify(current.rates));
        const hydrated = apiService.hydrateFromNativeSync(current);
        if (hydrated) {
          const changed = this.hasRatesChanged(oldRates, hydrated);
          current.rates = hydrated;
          if (changed) {
            this._notify(null, 'rates_refreshed');
          }
        }
        // Si tras hidratar desde el puente nativo aún falta alguna tasa de Hoy o USDT, forzar complemento rápido
        const needsComplement = !current.rates?.bcv?.value || !current.rates?.euro?.value || !current.rates?.paralelo?.value;
        if (needsComplement) {
          this.syncRealRates(true);
        }
      };
    }
  }

  _bindNetworkEvents() {
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        const current = this.getCurrentCountry();
        if (current.rates?._meta) {
          current.rates._meta.networkStatus = 'connecting';
        }
        this._notify(null, 'network_status');
        this.syncRealRates(true);
      });
      window.addEventListener('offline', () => {
        const current = this.getCurrentCountry();
        if (current.rates?._meta) {
          current.rates._meta.networkStatus = 'offline';
        }
        this._notify(null, 'network_status');
      });
    }
  }

  _hydrateCacheSync() {
    const current = this.getCurrentCountry();
    const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
    try {
      if (typeof localStorage !== 'undefined') {
        const cacheKey = `${RATES_CACHE_KEY_PREFIX}_${current.id}`;

        // Limpiar entradas de versiones anteriores del caché
        const toRemove = [];
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('dolarfy_rates_cache_') && key !== cacheKey) {
            toRemove.push(key);
          }
        }
        toRemove.forEach(k => { try { localStorage.removeItem(k); } catch {} });

        const raw = localStorage.getItem(cacheKey);
        let cachedTs = 0;
        if (raw) {
          const parsed = JSON.parse(raw);
          const data = parsed.data || parsed;
          const hasValidRates = data && typeof data === 'object' &&
            Object.values(data).some(r => r && typeof r === 'object' && (
              (typeof r.value === 'number' && !isNaN(r.value) && r.value > 0) ||
              (r.nextDay && r.nextDay.published && typeof r.nextDay.value === 'number' && !isNaN(r.nextDay.value) && r.nextDay.value > 0)
            ));

          if (hasValidRates) {
            cachedTs = typeof parsed.timestamp === 'number' ? parsed.timestamp : 0;

            // Fecha de hoy en VET (UTC-4)
            const now = new Date();
            const vetOffsetMs = -4 * 60 * 60 * 1000;
            const utcMs = now.getTime() + (now.getTimezoneOffset() * 60000);
            const todayIso = new Date(utcMs + vetOffsetMs).toISOString().split('T')[0];

            Object.keys(data).forEach(k => {
              const item = data[k];
              if (item && typeof item === 'object') {
                if (item.nextDay && (!item.nextDay.value || item.nextDay.value <= 0)) {
                  item.nextDay = null;
                }
                if (item.nextDay && /^Oficial BCV \((Lunes|Martes|Mi[ée]rcoles|Jueves|Viernes)\)$/i.test(String(item.nextDay.date || ''))) {
                  item.nextDay = null;
                }
                if (item.nextDay && item.nextDay._iso && String(item.nextDay._iso) <= todayIso) {
                  item.nextDay = null;
                }
              }
            });

            current.rates = { ...this.countries[0].rates, ...data };
            apiService._lastRates = JSON.parse(JSON.stringify(current.rates));
            if (cachedTs > 0) apiService._lastFetchedAt = cachedTs;
          }
        }

        // Si el puente nativo Android tiene datos más recientes (ej. por push FCM), hidratarlos en 0 ms
        const nativePayload = apiService._readNativePayloadOnly();
        const nativeTs = typeof nativePayload?.timestamp === 'number' ? nativePayload.timestamp : 0;
        if (nativePayload && (nativeTs > cachedTs || !apiService.hasValidRateValue(current.rates))) {
          const hydrated = apiService.hydrateFromNativeSync(current);
          if (hydrated) {
            current.rates = hydrated;
          }
        }
      }
    } catch (e) {
      console.warn('Error al cargar caché inicial:', e);
    } finally {
      if (!current.rates._meta) {
        const hasValid = apiService.hasValidRateValue(current.rates);
        current.rates._meta = {
          source: hasValid ? 'cache' : 'empty',
          networkStatus: isOffline ? 'offline' : 'connecting',
          fetchedAt: apiService._lastFetchedAt || 0
        };
      }
    }
  }

  hasRatesChanged(oldRates, newRates) {
    if (!oldRates || !newRates) return true;
    if ((oldRates._meta?.source || '') !== (newRates._meta?.source || '')) return true;
    if ((oldRates._meta?.networkStatus || '') !== (newRates._meta?.networkStatus || '')) return true;
    const keys = ['bcv', 'paralelo', 'euro'];
    for (const k of keys) {
      const o = oldRates[k];
      const n = newRates[k];
      if (!o || !n) return true;
      if (o.value !== n.value) return true;
      const oNext = o.nextDay ? o.nextDay.value : null;
      const nNext = n.nextDay ? n.nextDay.value : null;
      if (oNext !== nNext) return true;
      const oIso = o.nextDay ? o.nextDay._iso : null;
      const nIso = n.nextDay ? n.nextDay._iso : null;
      if (oIso !== nIso) return true;
    }
    return false;
  }

  async syncRealRates(force = false) {
    const current = this.getCurrentCountry();
    try {
      const oldRates = JSON.parse(JSON.stringify(current.rates));
      const cacheKey = `${RATES_CACHE_KEY_PREFIX}_${current.id}`;
      // _hydrateCacheSync ya cargó localStorage/DolarfyNative en 0 ms al arrancar;
      // aquí siempre consultamos fetchFreshRates para traer Hoy + Día Siguiente al instante sin promesas huérfanas.
      const rates = await apiService.fetchFreshRates(current, cacheKey, force);
      if (rates) {
        const netChanged = (oldRates._meta?.networkStatus || '') !== (rates._meta?.networkStatus || '');
        const changed = this.hasRatesChanged(oldRates, rates);
        current.rates = rates;
        if (changed || force) {
          this._notify(null, 'rates_refreshed');
        } else if (netChanged) {
          this._notify(null, 'network_status');
        }
      }
    } catch (e) {
      console.warn('Error al sincronizar tasas:', e);
    }
  }

  _startPolling() {
    // Polling en segundo plano; la cadencia real por fuente la controla ApiService
    this._startPollTimer();

    // Pausar mientras la app esté en segundo plano y reanudar al volver
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') {
          this._startPollTimer();
          this.syncRealRates(true);
        } else {
          this._stopPollTimer();
        }
      });
    }
  }

  _startPollTimer() {
    if (this._timer) return;
    this._timer = setInterval(() => this.syncRealRates(false), POLL_INTERVAL_MS);
  }

  _stopPollTimer() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
  }

  getCurrentCountry() {
    return this.countries[0];
  }

  getRates() {
    return { ...this.getCurrentCountry().rates };
  }

  subscribe(listener) {
    this.listeners.push(listener);
    return () => { this.listeners = this.listeners.filter(l => l !== listener); };
  }

  _notify(updatedRateId, action = 'update') {
    this.listeners.forEach(l => l(this.getRates(), updatedRateId, action));
  }


  // Alias público para compatibilidad interna
  notifyListeners(updatedRateId, action = 'update') {
    this._notify(updatedRateId, action);
  }
}

export const ratesEngine = new RatesEngine();

// Alias de compatibilidad — todos los componentes usan mockEngine
export const mockEngine = ratesEngine;
