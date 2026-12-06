import type { Settings } from '../types';
import { PRESETS } from './backends';
import { detectLang } from './i18n';

const KEY = 'moolvy.settings.v1';

export function defaultSettings(): Settings {
  return {
    backend: 'ollama',
    baseUrl: PRESETS.ollama.baseUrl,
    model: '',
    theme: 'dark',
    lang: detectLang(),
    temperature: 0.7,
    systemPrompt: '',
    manualContext: 0,
  };
}

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaultSettings(), ...JSON.parse(raw) };
  } catch {
    /* ignore */
  }
  return defaultSettings();
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* ignore */
  }
}
