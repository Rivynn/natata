import { create } from 'zustand';

import type { QuickActionType } from '@/components/QuickActionModal';

export type WorkspaceSectionKey =
  | 'dashboard'
  | 'attendance'
  | 'schedule'
  | 'assessments'
  | 'evaluations'
  | 'certificate'
  | 'alumni';

export interface PopupNotificationPayload {
  id: string;
  title: string;
  message: string;
  variant?: 'info' | 'success' | 'warning';
  route?: string;
  badgeLabel?: string;
}

export type AlertDialogVariant = 'success' | 'error' | 'warning' | 'info' | 'confirm';

export interface AlertDialogPayload {
  title: string;
  message: string;
  variant?: AlertDialogVariant;
  confirmText?: string;
  cancelText?: string;
  destructive?: boolean;
  onConfirm?: () => void;
  onCancel?: () => void;
}

interface UiState {
  quickAction: QuickActionType;
  openQuickAction: (action: Exclude<QuickActionType, null>) => void;
  closeQuickAction: () => void;

  activeWorkspaceTrainingId: string | null;
  activeWorkspaceSection: WorkspaceSectionKey;
  setActiveWorkspaceTrainingId: (trainingId: string | null) => void;
  setActiveWorkspaceSection: (section: WorkspaceSectionKey) => void;
  openWorkspace: (trainingId: string, section?: WorkspaceSectionKey) => void;

  popupNotification: PopupNotificationPayload | null;
  showNotificationPopup: (payload: Omit<PopupNotificationPayload, 'id'>) => void;
  dismissNotificationPopup: () => void;

  alertDialog: AlertDialogPayload | null;
  showAlert: (payload: AlertDialogPayload) => void;
  hideAlert: () => void;
}

export const useUiStore = create<UiState>(set => ({
  quickAction: null,
  openQuickAction: action => set({ quickAction: action }),
  closeQuickAction: () => set({ quickAction: null }),

  activeWorkspaceTrainingId: null,
  activeWorkspaceSection: 'dashboard',
  setActiveWorkspaceTrainingId: trainingId => set({ activeWorkspaceTrainingId: trainingId }),
  setActiveWorkspaceSection: section => set({ activeWorkspaceSection: section }),
  openWorkspace: (trainingId, section = 'dashboard') =>
    set({
      activeWorkspaceTrainingId: trainingId,
      activeWorkspaceSection: section,
    }),

  popupNotification: null,
  showNotificationPopup: payload =>
    set({
      popupNotification: {
        ...payload,
        id: `popup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      },
    }),
  dismissNotificationPopup: () => set({ popupNotification: null }),

  alertDialog: null,
  showAlert: payload => set({ alertDialog: payload }),
  hideAlert: () => set({ alertDialog: null }),
}));

export const natataAlert = {
  success: (title: string, message: string, onConfirm?: () => void) =>
    useUiStore.getState().showAlert({
      title,
      message,
      variant: 'success',
      confirmText: 'Oke',
      onConfirm,
    }),
  error: (title: string, message: string, onConfirm?: () => void) =>
    useUiStore.getState().showAlert({
      title,
      message,
      variant: 'error',
      confirmText: 'Mengerti',
      onConfirm,
    }),
  warning: (title: string, message: string, onConfirm?: () => void) =>
    useUiStore.getState().showAlert({
      title,
      message,
      variant: 'warning',
      confirmText: 'Oke',
      onConfirm,
    }),
  info: (title: string, message: string, onConfirm?: () => void) =>
    useUiStore.getState().showAlert({
      title,
      message,
      variant: 'info',
      confirmText: 'Oke',
      onConfirm,
    }),
  confirm: (opts: {
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    destructive?: boolean;
    onConfirm: () => void;
    onCancel?: () => void;
  }) =>
    useUiStore.getState().showAlert({
      ...opts,
      variant: opts.destructive ? 'warning' : 'confirm',
      confirmText: opts.confirmText || 'Ya, Lanjutkan',
      cancelText: opts.cancelText || 'Batal',
    }),
};
