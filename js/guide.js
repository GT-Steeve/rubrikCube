/**
 * guide.js
 * Guide interactif : montre sur le cube (flèches) le prochain mouvement à faire,
 * attend que l'utilisateur le fasse, et continue jusqu'à la fin de l'étape.
 *
 * Si l'utilisateur fait un autre mouvement, la solution est recalculée depuis
 * le nouvel état : on ne peut pas « se perdre ».
 * Pour une suite fixée (figures), un mauvais mouvement est simplement à défaire.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { solveUpTo } = RC;
const { isRotation, invertMove } = RC;
const { stepStatuses } = RC;

class Guide {
  constructor(app) {
    this.app = app;
    this.active = false;
    this.step = -1;
    this.moves = [];
    this.index = 0;
    this.auto = false; // vrai pendant un retournement automatique du cube
    this.listeners = new Set();
    app.view.onChange((event) => this.onCubeChange(event));
  }

  get current() {
    return this.moves[this.index] || null;
  }

  /** Lance le guide pour l'étape `stepIndex` (0 à 6). */
  start(stepIndex) {
    this.active = true;
    this.step = stepIndex;
    this.fixed = null;
    this.recompute();
  }

  /**
   * Lance le guide sur une suite de mouvements donnée (figures).
   * @param {Function} onDone  appelée quand tous les mouvements ont été faits
   */
  startMoves(moves, onDone) {
    this.active = true;
    this.step = -1;
    this.fixed = { onDone };
    this.moves = moves.slice();
    this.index = 0;
    this.show();
  }

  stop() {
    if (!this.active) return;
    this.active = false;
    this.moves = [];
    this.index = 0;
    this.app.view.setGuide(null);
    this.emit();
  }

  recompute() {
    try {
      this.moves = solveUpTo(this.app.model, this.step);
    } catch (err) {
      console.error(err);
      this.app.toast('Le guide n’a pas trouvé de solution 😕');
      this.stop();
      return;
    }
    this.index = 0;
    this.show();
  }

  /** Affiche le mouvement courant (et fait tout seul les retournements du cube). */
  show() {
    if (!this.active) return;
    const move = this.current;
    if (!move) {
      this.finish();
      return;
    }
    this.app.view.setGuide(move);
    this.emit();

    // Les rotations du cube entier (x, y, z) ne se font pas au doigt :
    // on les joue automatiquement, avec une petite pause pour qu'on les voie.
    if (isRotation(move)) {
      this.auto = true;
      setTimeout(async () => {
        if (!this.active || this.current !== move) return;
        await this.app.view.turn(move);
        this.auto = false;
        this.index++;
        this.show();
      }, 900);
    }
  }

  finish() {
    if (this.fixed) {
      const { onDone } = this.fixed;
      this.stop();
      if (onDone) onDone();
      return;
    }
    const done = stepStatuses(this.app.model)[this.step];
    this.stop();
    if (done) this.app.toast('✔ Étape terminée, bravo !');
  }

  /** Appelé après chaque mouvement du cube. */
  onCubeChange(event) {
    if (!this.active || this.auto) return;
    if (event.type !== 'move') {
      this.stop(); // mélange, remise à zéro... : le guide s'arrête
      return;
    }
    const expected = this.current;
    const got = event.move;
    if (expected && got.name === expected.name) {
      const bothHalf = Math.abs(expected.amount) === 2 && Math.abs(got.amount) === 2;
      if (got.amount === expected.amount || bothHalf) {
        this.index++; // bon mouvement (R2 et R2' sont identiques)
        this.show();
        return;
      }
      if (Math.abs(expected.amount) === 2 && Math.abs(got.amount) === 1) {
        // Moitié d'un demi-tour : il reste un quart de tour dans le même sens
        this.moves[this.index] = { name: expected.name, amount: got.amount };
        this.show();
        return;
      }
    }
    if (this.fixed) {
      // Suite fixée : il suffit de défaire le mauvais mouvement
      this.moves.splice(this.index, 0, invertMove(got));
      this.show();
      return;
    }
    this.recompute(); // autre mouvement : nouvelle solution depuis l'état actuel
  }

  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  emit() {
    for (const cb of this.listeners) cb(this);
  }
}

Object.assign(RC, { Guide });
})();
