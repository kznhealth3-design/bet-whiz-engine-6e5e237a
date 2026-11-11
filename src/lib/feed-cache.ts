export type FeedEntry = { at: number; data: unknown };

/** Request coalescing and persisted snapshots; successful empty feeds are cacheable. */
export class FeedCache {
  private entries = new Map<string, FeedEntry>();
  private pending = new Map<string, Promise<unknown>>();

  constructor(
    private read: (key: string) => Promise<FeedEntry | null>,
    private write: (key: string, data: unknown) => Promise<void>,
    private now = Date.now,
  ) {}

  has(key: string) { return this.entries.has(key); }

  prime(key: string, entry: FeedEntry) {
    if (this.entries.size >= 1000 && !this.entries.has(key)) {
      const oldest = this.entries.keys().next().value;
      if (oldest !== undefined) this.entries.delete(oldest);
    }
    this.entries.set(key, entry);
  }

  async get<T>(key: string, load: () => Promise<T>, ttl: number, maxStale = 30 * 60_000): Promise<T> {
    const hit = this.entries.get(key);
    if (hit && this.now() - hit.at < ttl) return hit.data as T;
    const running = this.pending.get(key);
    if (running) return running as Promise<T>;
    const job = this.load(key, load, ttl, maxStale);
    this.pending.set(key, job);
    try { return await job; }
    finally { this.pending.delete(key); }
  }

  private async load<T>(key: string, load: () => Promise<T>, ttl: number, maxStale: number): Promise<T> {
    // Recheck persistence on expiry: another instance may already have refreshed it.
    let previous = this.entries.get(key);
    const saved = await this.read(key).catch(() => null);
    if (saved && (!previous || saved.at > previous.at)) {
      previous = saved;
      this.prime(key, saved);
    }
    if (previous && this.now() - previous.at < ttl) return previous.data as T;
    try {
      const data = await load();
      this.prime(key, { at: this.now(), data });
      // Await writes: serverless instances may stop immediately after responding.
      await this.write(key, data).catch(() => undefined);
      return data;
    } catch (error) {
      if (previous && maxStale > 0 && this.now() - previous.at < maxStale) return previous.data as T;
      throw error;
    }
  }
}