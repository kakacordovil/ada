/** Utilitários de texto (português europeu). */

const STOPWORDS = new Set(
  (
    'a o as os um uma uns umas de do da dos das em no na nos nas por para com sem sobre entre ate ' +
    'e ou mas que se como qual quais quando onde quem porque ao aos ha ser sao foi esta estao este ' +
    'esta estes estas isso isto aquilo eu tu ele ela nos eles elas me te lhe meu teu seu minha tua ' +
    'sua mais menos muito pouco ja nao sim pode posso podes fazer faco tenho tem ter preciso ' +
    'quero queria gostaria diz explica explicar significa num numa serve servem existem funciona'
  ).split(' '),
);

/** Remove acentos, passa a minúsculas. */
export function fold(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/** Tokeniza e remove palavras vazias. */
export function tokenize(text: string): string[] {
  return fold(text)
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length > 1 && !STOPWORDS.has(t));
}

/** Stemming muito leve (plurais e sufixos comuns) para melhorar a correspondência lexical. */
export function stem(token: string): string {
  let t = token;
  if (t.length > 5 && t.endsWith('mente')) t = t.slice(0, -5);
  if (t.length > 4 && t.endsWith('coes')) t = t.slice(0, -4) + 'cao';
  else if (t.length > 4 && t.endsWith('oes')) t = t.slice(0, -3) + 'ao';
  else if (t.length > 4 && t.endsWith('ens')) t = t.slice(0, -3) + 'em';
  else if (t.length > 4 && t.endsWith('ais')) t = t.slice(0, -3) + 'al';
  else if (t.length > 4 && t.endsWith('eis')) t = t.slice(0, -3) + 'el';
  else if (t.length > 3 && t.endsWith('s')) t = t.slice(0, -1);
  return t;
}

export function terms(text: string): string[] {
  return tokenize(text).map(stem);
}

/** Normaliza input do utilizador: remove caracteres de controlo e limita o tamanho. */
export function cleanUserInput(text: string, maxChars: number): string {
  return text
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxChars);
}
