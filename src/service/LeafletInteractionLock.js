export function setupMapScrollGuard(L, map, containerEl, { onLockChange } = {}) {
  if (!map || !containerEl) return () => {};

  const lock = () => {
    map.dragging?.disable();
    map.scrollWheelZoom?.disable();
    map.touchZoom?.disable();
    map.doubleClickZoom?.disable();
    map.boxZoom?.disable();
    map.keyboard?.disable();
    containerEl.dataset.mapInteractive = 'locked';
    onLockChange?.(false);
  };

  const unlock = () => {
    map.dragging?.enable();
    map.scrollWheelZoom?.enable();
    map.touchZoom?.enable();
    map.doubleClickZoom?.enable();
    map.boxZoom?.enable();
    map.keyboard?.enable();
    containerEl.dataset.mapInteractive = 'unlocked';
    onLockChange?.(true);
  };

  lock();

  const onOutsidePointerDown = (e) => {
    if (!containerEl.contains(e.target)) {
      lock();
    }
  };
  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      lock();
    }
  };

  document.addEventListener('pointerdown', onOutsidePointerDown, { passive: true });
  document.addEventListener('keydown', onKeyDown);

  return {
    lock,
    unlock,
    cleanup() {
      document.removeEventListener('pointerdown', onOutsidePointerDown);
      document.removeEventListener('keydown', onKeyDown);
    },
  };
}
