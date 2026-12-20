import * as SecureStore from 'expo-secure-store';

const SESSION_KEY = 'patient.session.v1';
export const tokenStorage = {
  read: () => SecureStore.getItemAsync(SESSION_KEY),
  write: (token: string) => SecureStore.setItemAsync(SESSION_KEY, token, { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY }),
  clear: () => SecureStore.deleteItemAsync(SESSION_KEY),
};
