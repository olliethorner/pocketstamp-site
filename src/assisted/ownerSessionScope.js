// A request may commit on the server after its browser session has ended.
// Never let that response (including recovery/error/finally) update a new session.
export function createOwnerSessionScope() {
  let mounted = false, generation = 0, owner = null, identity = '', request = 0;
  return {
    mount() { mounted = true; generation++; },
    unmount() { mounted = false; generation++; },
    bind(session) {
      const next = session?.user;
      const nextIdentity = next ? JSON.stringify([next.id, next.email, !!next.email_confirmed_at]) : '';
      if (identity === nextIdentity) return false;
      identity = nextIdentity;
      owner = next?.email_confirmed_at ? next.id : null;
      generation++;
      return true;
    },
    logout() { owner = null; identity = ''; generation++; },
    begin() {
      return mounted && owner ? { owner, generation, request: ++request } : null;
    },
    current(operation) {
      return !!operation && mounted && operation.owner === owner
        && operation.generation === generation && operation.request === request;
    },
    checkpoint() {
      const value = generation;
      return () => mounted && generation === value;
    },
  };
}
