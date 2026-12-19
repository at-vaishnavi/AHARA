/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import './ToastContext.css';

const ToastContext = createContext({
  showToast: () => {},
  success: () => {},
  error: () => {},
  warning: () => {},
  info: () => {},
  dismissToast: () => {},
});

const DURATION_BY_TYPE = {
  success: 3500,
  info: 3500,
  warning: 5000,
  error: 7500,
};

const ICON_BY_TYPE = {
  success: CheckCircle2,
  error: AlertCircle,
  warning: AlertTriangle,
  info: Info,
};

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timersRef = useRef(new Map());
  const prefersReduced = useReducedMotion();

  const dismissToast = useCallback((id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (type, message, customDuration) => {
      const cleanMessage = String(message || '').trim();
      if (!cleanMessage) return null;

      const safeType = ICON_BY_TYPE[type] ? type : 'info';
      const duration =
        typeof customDuration === 'number'
          ? customDuration
          : DURATION_BY_TYPE[safeType];

      let existingId = null;
      setToasts((prev) => {
        const dup = prev.find(
          (t) => t.type === safeType && t.message === cleanMessage
        );
        if (dup) {
          existingId = dup.id;
          return prev;
        }
        const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        existingId = id;
        return [...prev.slice(-3), { id, type: safeType, message: cleanMessage }];
      });

      const targetId = existingId;
      if (targetId && duration > 0) {
        const oldTimer = timersRef.current.get(targetId);
        if (oldTimer) clearTimeout(oldTimer);
        const timer = setTimeout(() => {
          dismissToast(targetId);
        }, duration);
        timersRef.current.set(targetId, timer);
      }

      return targetId;
    },
    [dismissToast]
  );

  const api = useMemo(
    () => ({
      showToast,
      success: (msg, duration) => showToast('success', msg, duration),
      error: (msg, duration) => showToast('error', msg, duration),
      warning: (msg, duration) => showToast('warning', msg, duration),
      info: (msg, duration) => showToast('info', msg, duration),
      dismissToast,
    }),
    [showToast, dismissToast]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="toast-viewport"
        aria-live="polite"
        aria-atomic="false"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const Icon = ICON_BY_TYPE[toast.type] || Info;
            return (
              <motion.div
                key={toast.id}
                role={toast.type === 'error' ? 'alert' : 'status'}
                className={`toast-item toast-${toast.type}`}
                initial={prefersReduced ? false : { opacity: 0, y: -12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.97 }}
                transition={{ duration: 0.2 }}
              >
                <Icon size={19} className="toast-icon" aria-hidden="true" />
                <span className="toast-message">{toast.message}</span>
                <button
                  type="button"
                  className="toast-close"
                  aria-label="Dismiss notification"
                  onClick={() => dismissToast(toast.id)}
                >
                  <X size={16} />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}
