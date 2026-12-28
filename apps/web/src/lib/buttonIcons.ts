import {
  ArrowRightLeft, Ban, CalendarPlus, Check, CheckCheck, ChevronUp, ClipboardCheck, Copy, Download, Eye, FileSpreadsheet, Flag, KeyRound, ListFilter, Lock, LockOpen,
  LogOut, Megaphone, Minus, Pencil, Plus, Reply, RotateCcw, Save, Send, Trash2, TriangleAlert, Undo2, Upload, UserCheck, UserCog, UserMinus, UserPlus, X,
} from '@lucide/vue';

/** One picture per kind of action, so the same action looks the same on every page. */
export const buttonIcons = {
  add: Plus, addPerson: UserPlus, edit: Pencil, assign: UserCog, delete: Trash2, detach: Minus, removePerson: UserMinus, withdraw: LogOut,
  save: Save, send: Send, reply: Reply, confirm: Check, readAll: CheckCheck, close: X, refuse: Ban, warning: TriangleAlert,
  activate: UserCheck, lock: Lock, unlock: LockOpen, password: KeyRound, copy: Copy, view: Eye, collapse: ChevronUp, showAll: ListFilter,
  upload: Upload, download: Download, excel: FileSpreadsheet, publish: Megaphone, finish: Flag, switch: ArrowRightLeft,
  sendBack: Undo2, reset: RotateCcw, extend: CalendarPlus, attendance: ClipboardCheck,
} as const;
export type ButtonIcon = keyof typeof buttonIcons;
