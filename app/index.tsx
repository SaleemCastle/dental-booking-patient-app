import { Redirect } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function IndexRoute() {
  const { status } = usePatientSession();
  if (status === 'loading') return <View style={styles.loading}><ActivityIndicator accessibilityLabel="Restoring session" /></View>;
  return <Redirect href={status === 'authenticated' ? '/(patient)/clinic-select' : '/(auth)/sign-in'} />;
}

const styles = StyleSheet.create({ loading: { flex: 1, alignItems: 'center', justifyContent: 'center' } });
