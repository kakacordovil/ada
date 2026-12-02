/**
 * Limitador simples (janela deslizante) em memória do isolate.
 * É uma defesa de 1.ª linha: em produção combine com o binding nativo de rate limiting da Cloudflare (ver wrangler.toml).
 */
export class SlidingWindowLimiter {
  private hits = new Map<string, number[]>();
  constructor(
    private max: number,
    private windowMs: number,
  ) {}

  allow(key: string, now = Date.now()): boolean {
    const from = now - this.windowMs;
    const arr = (this.hits.get(key) ?? []).filter((t) => t > from);
    if (arr.length >= this.max) {
      this.hits.set(key, arr);
      return false;
    }
    arr.push(now);
    this.hits.set(key, arr);
    // Evita crescimento ilimitado do mapa.
    if (this.hits.size > 5_000) {
      for (const [k, v] of this.hits) if (v.every((t) => t <= from)) this.hits.delete(k);
    }
    return true;
  }
}
