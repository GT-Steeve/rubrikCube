/**
 * version.js
 * Version du projet : à mettre à jour à chaque nouvelle version
 * (penser aussi au README et à patchNote.txt).
 */
(() => {
'use strict';
const RC = (window.RC = window.RC || {});

const VERSION = 'v0.01.2';

const REPO_URL = 'https://github.com/GT-Steeve/rubrikCube';

Object.assign(RC, { VERSION, REPO_URL });
})();
