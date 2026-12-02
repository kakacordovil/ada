import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { CONFIG, type Level } from '../config';
import { clearAllAdaData, readJson, readRaw, remove, writeJson } from '../lib/storage';

export interface A11yPrefs {
  theme: 'auto' | 'light' | 'dark';
  contrast: boolean;
  reduceMotion: boolean;
  /** Percentagem do tamanho base: 100–200. */
  textScale: number;
}

export interface Consent {
  /** Aceitou que as perguntas sejam enviadas ao fornecedor externo de IA. */
  ai: boolean;
  /** Aceitou guardar o histórico da conversa neste dispositivo. */
  history: boolean;
}

const DEFAULT_A11Y: A11yPrefs = { theme: 'auto', contrast: false, reduceMotion: false, textScale: 100 };
const DEFAULT_CONSENT: Consent = { ai: false, history: false };

interface PrefsCtx {
  a11y: A11yPrefs;
  setA11y: (p: Partial<A11yPrefs>) => void;
  resetA11y: () => void;
  consent: Consent;
  setConsent: (c: Partial<Consent>) => void;
  level: Level;
  setLevel: (l: Level) => void;
  /** Apaga todos os dados locais e repõe as predefinições. */
  eraseAll: () => void;
}

const Ctx = createContext<PrefsCtx | null>(null);

export function applyA11y(p: A11yPrefs): void {
  const d = document.documentElement;
  const theme =
    p.theme === 'auto'
      ? window.matchMedia?.('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : p.theme;
  d.dataset.theme = theme;
  if (p.contrast) d.dataset.contrast = 'high';
  else delete d.dataset.contrast;
  if (p.reduceMotion) d.dataset.motion = 'reduce';
  else delete d.dataset.motion;
  d.style.fontSize = `${p.textScale}%`;
}

export function PrefsProvider({ children }: { children: ReactNode }) {
  const [a11y, setA11yState] = useState<A11yPrefs>(() => readJson(CONFIG.storageKeys.a11y, DEFAULT_A11Y));
  const [consent, setConsentState] = useState<Consent>(() => readJson(CONFIG.storageKeys.consent, DEFAULT_CONSENT));
  const [level, setLevelState] = useState<Level>(() => {
    const v = readRaw(CONFIG.storageKeys.level);
    return v === 'intermedio' || v === 'avancado' ? v : 'iniciante';
  });

  useEffect(() => {
    applyA11y(a11y);
    writeJson(CONFIG.storageKeys.a11y, a11y);
  }, [a11y]);

  // Em modo "auto", acompanhar mudanças do sistema.
  useEffect(() => {
    if (a11y.theme !== 'auto' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const on = () => applyA11y(a11y);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [a11y]);

  const setA11y = useCallback((p: Partial<A11yPrefs>) => setA11yState((s) => ({ ...s, ...p })), []);
  const resetA11y = useCallback(() => setA11yState(DEFAULT_A11Y), []);

  const setConsent = useCallback((c: Partial<Consent>) => {
    setConsentState((s) => {
      const next = { ...s, ...c };
      writeJson(CONFIG.storageKeys.consent, next);
      // Retirar consentimento de histórico apaga o histórico guardado.
      if (!next.history) remove(CONFIG.storageKeys.history);
      return next;
    });
  }, []);

  const setLevel = useCallback((l: Level) => {
    setLevelState(l);
    try {
      localStorage.setItem(CONFIG.storageKeys.level, l);
    } catch {
      /* ignorar */
    }
  }, []);

  const eraseAll = useCallback(() => {
    clearAllAdaData();
    setConsentState(DEFAULT_CONSENT);
    setLevelState('iniciante');
    setA11yState(DEFAULT_A11Y);
    // O efeito acima volta a gravar as predefinições de acessibilidade (preferência funcional, sem dados pessoais).
    remove(CONFIG.storageKeys.a11y);
  }, []);

  const value = useMemo(
    () => ({ a11y, setA11y, resetA11y, consent, setConsent, level, setLevel, eraseAll }),
    [a11y, setA11y, resetA11y, consent, setConsent, level, setLevel, eraseAll],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePrefs(): PrefsCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error('usePrefs fora de PrefsProvider');
  return v;
}
