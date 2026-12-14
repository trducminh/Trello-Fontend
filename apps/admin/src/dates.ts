import { addDays, format, startOfDay } from 'date-fns';

export const fmtTime = (d: string) => format(new Date(d), 'dd/MM/yyyy HH:mm');

/** Date inputs (yyyy-MM-dd, local) to an ISO range whose end includes the whole last day. */
export const fromIso = (v: string) => (v ? startOfDay(new Date(`${v}T00:00`)).toISOString() : undefined);
export const toIso = (v: string) => (v ? addDays(startOfDay(new Date(`${v}T00:00`)), 1).toISOString() : undefined);
