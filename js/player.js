/**
 * player.js
 * Lecture pas à pas d'un algorithme sur le cube : lecture, pause,
 * mouvement suivant / précédent, retour au début, aller à la fin.
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const { invertMove, invertAlgorithm } = RC;

class Player {
  constructor(view) {
    this.view = view;
    this.moves = [];
    this.index = 0; // nombre de mouvements déjà joués
    this.title = '';
    this.playing = false;
    this.current = null; // promesse du mouvement en cours
    this.listeners = new Set();
    this.finishListeners = new Set();
  }

  get loaded() {
    return this.moves.length > 0;
  }

  get done() {
    return this.index >= this.moves.length;
  }

  get busy() {
    return this.current !== null;
  }

  /** Charge un algorithme (sans le jouer). */
  load(moves, title = '') {
    this.playing = false;
    this.moves = moves;
    this.index = 0;
    this.title = title;
    this.emit();
  }

  clear() {
    this.load([], '');
  }

  /** Revient au début de l'algorithme sans toucher au cube. */
  restartIndex() {
    this.playing = false;
    this.index = 0;
    this.emit();
  }

  /** Lance une action qui modifie le cube, une seule à la fois. */
  async run(action) {
    if (this.current) await this.current;
    this.current = action();
    this.emit();
    try {
      await this.current;
    } finally {
      this.current = null;
      this.emit();
    }
  }

  async next() {
    if (this.busy || this.done) return;
    await this.run(async () => {
      await this.view.turn(this.moves[this.index]);
      this.index++;
    });
    if (this.done) this.emitFinish();
  }

  async prev() {
    if (this.busy || this.index === 0) return;
    await this.run(async () => {
      await this.view.turn(invertMove(this.moves[this.index - 1]));
      this.index--;
    });
  }

  async play() {
    if (this.playing || !this.loaded) return;
    if (this.done) return;
    this.playing = true;
    this.emit();
    while (this.playing && !this.done) {
      if (this.busy) await this.current;
      else await this.next();
    }
    this.playing = false;
    this.emit();
  }

  pause() {
    this.playing = false;
    this.emit();
  }

  toggle() {
    if (this.playing) this.pause();
    else this.play();
  }

  /** Annule instantanément les mouvements déjà joués. */
  async rewind() {
    this.pause();
    if (this.index === 0) return;
    await this.run(async () => {
      await this.view.applyInstant(invertAlgorithm(this.moves.slice(0, this.index)));
      this.index = 0;
    });
  }

  /** Joue instantanément les mouvements restants. */
  async finish() {
    this.pause();
    if (this.done) return;
    await this.run(async () => {
      await this.view.applyInstant(this.moves.slice(this.index));
      this.index = this.moves.length;
    });
    this.emitFinish();
  }

  onChange(callback) {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  }

  onFinish(callback) {
    this.finishListeners.add(callback);
    return () => this.finishListeners.delete(callback);
  }

  emit() {
    for (const cb of this.listeners) cb(this);
  }

  emitFinish() {
    for (const cb of this.finishListeners) cb(this);
  }
}

Object.assign(RC, { Player });
})();
