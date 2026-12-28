// navstack.js — tiny pure page-stack helpers for bot menu navigation (testable).
// Invariant: the last element is the page currently shown; empty stack means 'top'.

const CAP = 10;

/** Push a page onto the stack (capped), returns the new stack. */
export function push(st, page) {
  return [...(st || []), page].slice(-CAP);
}

/** Remove the current page, returns the new stack. */
export function pop(st) {
  const n = [...(st || [])];
  n.pop();
  return n;
}

/** The page currently shown (last element), or 'top' when empty. */
export function top(st) {
  return (st && st.length) ? st[st.length - 1] : 'top';
}