'use client';

import { create } from 'zustand';

export interface Toast {
  id: number;
  text: string;
  href?: string;
}

interface ToastState {
  toasts: Toast[];
  dismiss: (id: number) => void;
}

const TOAST_MS = 5000;
const MAX_TOASTS = 3;
let nextId = 1;

export const useToasts = create<ToastState>()((set) => ({
  toasts: [],
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

export function showToast(text: string, href?: string) {
  const id = nextId++;
  useToasts.setState((s) => ({ toasts: [...s.toasts, { id, text, href }].slice(-MAX_TOASTS) }));
  setTimeout(() => useToasts.getState().dismiss(id), TOAST_MS);
}
