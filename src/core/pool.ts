/** Limits how many sub-agents talk to a provider at the same time. */
export class Semaphore {
  private active = 0;
  private waiters: (() => void)[] = [];

  constructor(private limit: number) {}

  setLimit(limit: number) {
    this.limit = Math.max(1, limit);
    this.drain();
  }

  get running() {
    return this.active;
  }

  get waiting() {
    return this.waiters.length;
  }

  acquire(signal?: AbortSignal): Promise<() => void> {
    return new Promise((resolve, reject) => {
      if (signal?.aborted) return reject(new DOMException("Cancelado", "AbortError"));
      const grant = () => {
        this.active++;
        let released = false;
        resolve(() => {
          if (released) return;
          released = true;
          this.active--;
          this.drain();
        });
      };
      if (this.active < this.limit) return grant();
      const waiter = () => {
        signal?.removeEventListener("abort", onAbort);
        grant();
      };
      const onAbort = () => {
        this.waiters = this.waiters.filter((w) => w !== waiter);
        reject(new DOMException("Cancelado", "AbortError"));
      };
      signal?.addEventListener("abort", onAbort, { once: true });
      this.waiters.push(waiter);
    });
  }

  private drain() {
    while (this.active < this.limit && this.waiters.length) {
      this.waiters.shift()!();
    }
  }
}
