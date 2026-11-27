import { describe, expect, it } from "vitest";
import { Semaphore } from "../src/core/pool";

describe("Semaphore", () => {
  it("never runs more than the limit at once", async () => {
    const sem = new Semaphore(3);
    let active = 0;
    let peak = 0;
    await Promise.all(
      Array.from({ length: 20 }, async () => {
        const release = await sem.acquire();
        active++;
        peak = Math.max(peak, active);
        await new Promise((r) => setTimeout(r, 2));
        active--;
        release();
      }),
    );
    expect(peak).toBe(3);
  });

  it("drops a waiter when its signal aborts", async () => {
    const sem = new Semaphore(1);
    const release = await sem.acquire();
    const ctrl = new AbortController();
    const waiting = sem.acquire(ctrl.signal);
    ctrl.abort();
    await expect(waiting).rejects.toThrow();
    expect(sem.waiting).toBe(0);
    release();
  });
});
