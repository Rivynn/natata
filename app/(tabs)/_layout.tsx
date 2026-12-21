import { Tabs } from 'expo-router/js-tabs';

import { NatataTabBar } from '@/components/NatataTabBar';
import { QuickActionModal } from '@/components/QuickActionModal';
import { useUiStore } from '@/store/uiStore';

export default function TabsLayout() {
  const quickAction = useUiStore(state => state.quickAction);
  const openQuickAction = useUiStore(state => state.openQuickAction);
  const closeQuickAction = useUiStore(state => state.closeQuickAction);

  return (
    <>
      <Tabs
        tabBar={props => (
          <NatataTabBar
            {...props}
            onSelectQuickAction={action => {
              if (action) openQuickAction(action);
            }}
          />
        )}
        screenOptions={{
          headerShown: false,
          animation: 'shift',
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Beranda' }} />
        <Tabs.Screen name="classes" options={{ title: 'Kelas' }} />
        <Tabs.Screen name="history" options={{ title: 'Riwayat' }} />
        <Tabs.Screen name="profile" options={{ title: 'Akun' }} />
      </Tabs>

      <QuickActionModal action={quickAction} onClose={closeQuickAction} />
    </>
  );
}
