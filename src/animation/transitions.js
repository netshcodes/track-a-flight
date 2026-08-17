/**
 * The two screen transitions.
 *
 * GSAP is prefetched when the search is submitted, so by the time these run the chunk is
 * warm and the timeline still starts in the same frame. If the chunk fails to load we
 * must still run onDone — it is what unmounts or reveals the next screen.
 */
import { loadGsap } from './gsapLoader.js';

function timeline(build, onDone) {
  loadGsap()
    .then(gsap => build(gsap.timeline({ onComplete: onDone })))
    .catch(() => onDone());
}

/** Search → tracked. The overlays are already hidden by React before this runs. */
export function animateToTracked(onDone) {
  timeline(tl => {
    tl.from('#navbar',        { y: -60, duration: 0.4,  ease: 'expo.out' }, 0);
    tl.from('#details-panel', { x: 80,  duration: 0.55, ease: 'expo.out' }, 0.15);
  }, onDone);
}

/** Tracked → search. Slides the chrome out, then onDone unmounts it. */
export function animateToSearch(onDone) {
  timeline(tl => {
    tl.to('#details-panel', { x: 80, duration: 0.3,  ease: 'power2.in' }, 0);
    tl.to('#navbar',        { y: -60, duration: 0.25, ease: 'power2.in' }, 0);
  }, onDone);
}

/** Stagger the details-panel rows in on mount / flight change. */
export function animatePanelRows(elements) {
  loadGsap()
    .then(gsap => gsap.from(elements, {
      x: 20, duration: 0.4, ease: 'expo.out', stagger: 0.04, delay: 0.1,
    }))
    .catch(() => {});
}
