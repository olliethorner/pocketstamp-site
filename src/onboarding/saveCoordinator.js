// Both revision domains share the backend write quota, but retain separate queues.
export function createSaveCoordinator({
  intervalMs = 3000,
  now = Date.now,
} = {}) {
  let tail = Promise.resolve(),
    last = 0,
    active = true;
  return {
    write(operation) {
      const pending = tail.then(async () => {
        const wait = Math.max(0, intervalMs - (now() - last));
        if (wait) await new Promise((resolve) => setTimeout(resolve, wait));
        if (!active)
          throw Object.assign(new Error("unauthorized"), {
            code: "unauthorized",
          });
        last = now();
        return operation();
      });
      tail = pending.catch(() => {});
      return pending;
    },
    stop() {
      active = false;
    },
    start() {
      active = true;
    },
  };
}
