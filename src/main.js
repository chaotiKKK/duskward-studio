import '@fontsource-variable/inter';
import './styles.css';
import AnimalWorker from './animal.worker.js?worker';
import { setWorkerFactory } from '../vendor/procedural-animals/src/index.js';
import { App } from './App.js';

try {
  setWorkerFactory(() => new AnimalWorker());
} catch (err) {
  console.warn('Worker factory unavailable, builds will run on the main thread.', err);
}

const app = new App(document.getElementById('app'));
window.__duskward = app;
