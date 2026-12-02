import { findBestMove } from './ai.js';

self.onmessage = (e) => {
  const { id, board, side, variant, level } = e.data;
  let path = null;
  try {
    const move = findBestMove(board, side, variant, level);
    path = move ? move.path : null;
  } catch (err) {
    path = null;
  }
  self.postMessage({ id, path });
};
