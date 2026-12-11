'use client';

import { useLayoutEffect, type RefObject } from 'react';
import { placeList } from './placeList';

/**
 * Lifts an open list above everything, so a short dialog neither cuts it nor scrolls to show it.
 * Browsers without popovers keep the list where its classes put it.
 */
const useFloatingList = (anchor: RefObject<HTMLElement | null>, list: RefObject<HTMLElement | null>, open: boolean, minWidth = 0) => {
  useLayoutEffect(() => {
    const element = list.current;
    if (!open || !element?.showPopover) return;
    element.setAttribute('popover', 'manual');
    element.showPopover();

    const place = () => {
      const from = anchor.current?.getBoundingClientRect();
      if (!from) return;
      const visible = window.visualViewport;
      const top = visible?.offsetTop ?? 0;
      const view = { width: window.innerWidth, height: window.innerHeight, top, bottom: top + (visible?.height ?? window.innerHeight) };
      Object.assign(element.style, { position: 'fixed', margin: '0', right: 'auto', border: '0', ...placeList(from, view, minWidth) });
    };

    place();
    // Capture: what scrolls is the dialog around the field, not the page.
    window.addEventListener('scroll', place, true);
    window.addEventListener('resize', place);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('scroll', place, true);
      window.removeEventListener('resize', place);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [anchor, list, open, minWidth]);
};

export { useFloatingList };
