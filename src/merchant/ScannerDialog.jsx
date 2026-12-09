import { useLayoutEffect, useRef } from 'react';

// Native modal semantics make the background inert. The visual viewport also
// keeps the header and footer in reach when a mobile keyboard reduces the view.
export default function ScannerDialog({ open, title, titleId, onClose, dismissDisabled = false, closeLabel = 'Close', children, footer, className = '', returnFocusSelector }) {
  const dialog = useRef(null);
  const opener = useRef(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!open) return;
    opener.current = document.activeElement;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const viewport = window.visualViewport;
    const resize = () => {
      element.style.setProperty('--scanner-view-height', `${viewport?.height ?? window.innerHeight}px`);
      element.style.setProperty('--scanner-view-top', `${viewport?.offsetTop ?? 0}px`);
    };
    resize();
    viewport?.addEventListener('resize', resize);
    viewport?.addEventListener('scroll', resize);
    window.addEventListener('resize', resize);
    if (!element.open) element.showModal();
    element.querySelector('[data-dialog-close]')?.focus({ preventScroll: true });
    return () => {
      viewport?.removeEventListener('resize', resize);
      viewport?.removeEventListener('scroll', resize);
      window.removeEventListener('resize', resize);
      if (element.open) element.close();
      document.documentElement.style.overflow = previousOverflow;
      if (opener.current?.isConnected && !opener.current.disabled && opener.current.getClientRects().length) opener.current.focus({ preventScroll: true });
      else if (returnFocusSelector) document.querySelector(returnFocusSelector)?.focus({ preventScroll: true });
    };
  }, [open, returnFocusSelector]);

  function containTab(event) {
    if (event.key !== 'Tab') return;
    const items = [...dialog.current.querySelectorAll('button, input, select, textarea, a[href], summary, [tabindex="0"]')]
      .filter(node => !node.disabled && node.tabIndex >= 0 && node.getClientRects().length && getComputedStyle(node).visibility !== 'hidden')
      .filter(node => !node.closest('details:not([open])') || node === node.closest('details:not([open])').querySelector('summary'));
    if (!items.length) { event.preventDefault(); dialog.current.focus(); return; }
    // Safari's default tab policy can skip buttons. Advance explicitly so every
    // essential action participates, including the last-to-first boundary.
    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    const next = current < 0 ? (event.shiftKey ? items.length - 1 : 0) : (current + (event.shiftKey ? -1 : 1) + items.length) % items.length;
    items[next].focus();
  }

  return <dialog ref={dialog} tabIndex="-1" className={`ps-scanner-dialog ${className}`} aria-labelledby={titleId} onKeyDown={containTab}
    onCancel={event => { event.preventDefault(); if (!dismissDisabled) onClose(); }}>
    <header className="ps-scanner-dialog-heading">
      <h2 id={titleId}>{title}</h2>
      <button type="button" data-dialog-close disabled={dismissDisabled} onClick={onClose}>{closeLabel}</button>
    </header>
    <div className="ps-scanner-dialog-body">{open && children}</div>
    {footer && <footer className="ps-scanner-dialog-footer">{footer}</footer>}
  </dialog>;
}
