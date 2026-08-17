/**
 * GSAP (~70 KB) only drives the two search↔tracked transitions and the details-panel
 * stagger, so it is loaded on demand instead of shipping in the initial bundle.
 */
let promise = null;

export function loadGsap() {
  promise ??= import('gsap').then(mod => mod.gsap);
  return promise;
}

/** Warm the chunk on user intent (search submit) so a transition never waits on it. */
export function prefetchGsap() {
  loadGsap().catch(() => {});
}
