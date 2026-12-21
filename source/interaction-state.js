(function () {
  'use strict';
  // Arrival, cancellation and feedback have one owner; time is supplied by the scene.
  function create() {
    let state = { phase: 'idle', station: null, elapsed: 0, feedback: null, serial: 0 };
    const reset = (phase, station = null, feedback = null) =>
      (state = { phase, station, elapsed: 0, feedback, serial: state.serial + 1 });
    return {
      get state() {
        return { ...state };
      },
      select(id) {
        reset('walking', id);
      },
      cancel() {
        reset('idle');
      },
      arrive(id) {
        if (state.station !== id || state.phase !== 'walking') return false;
        reset('operating', id);
        return true;
      },
      replay(id) {
        if (state.station !== id || !['operating', 'ready', 'feedback'].includes(state.phase)) return false;
        reset('operating', id);
        return true;
      },
      feedback(id, kind) {
        if (state.station !== id || !['ready', 'operating', 'feedback'].includes(state.phase)) return false;
        reset('feedback', id, kind);
        return true;
      },
      update(dt) {
        if (!Number.isFinite(dt) || dt < 0) return false;
        state.elapsed += dt;
        if (state.phase === 'operating' && state.elapsed >= 4.2) {
          state.phase = 'ready';
          return true;
        }
        if (state.phase === 'feedback' && state.elapsed >= 4.2) state.phase = 'ready';
        return false;
      },
    };
  }
  window.InteractionState = { create };
})();
