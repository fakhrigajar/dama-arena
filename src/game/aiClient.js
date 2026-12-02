// Kompüterin gedişini fon axınında (Web Worker) hesablayır; mümkün olmasa, əsas axında hesablayır
import { findBestMove } from './ai.js';

let worker = null;
let workerFailed = false;
let seq = 0;
const pending = new Map();

function fallback(job) {
  setTimeout(() => {
    const move = findBestMove(job.board, job.side, job.variant, job.level);
    job.resolve(move ? move.path : null);
  }, 30);
}

function getWorker() {
  if (workerFailed) return null;
  if (worker) return worker;
  try {
    worker = new Worker(new URL('./ai.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const job = pending.get(e.data.id);
      if (!job) return;
      pending.delete(e.data.id);
      job.resolve(e.data.path);
    };
    worker.onerror = () => {
      workerFailed = true;
      worker = null;
      const jobs = [...pending.values()];
      pending.clear();
      jobs.forEach(fallback);
    };
  } catch {
    workerFailed = true;
    worker = null;
  }
  return worker;
}

export function requestAiMove(board, side, variant, level) {
  return new Promise((resolve) => {
    const job = { board: board.slice(), side, variant, level, resolve };
    const w = getWorker();
    if (!w) return fallback(job);
    const id = ++seq;
    pending.set(id, job);
    w.postMessage({ id, board: job.board, side, variant, level });
  });
}
