import { Stack, Redirect } from 'expo-router';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';
export default function AuthLayout() {
  const { status } = usePatientSession();
  if (status === 'loading') return null;
  if (status === 'authenticated') return <Redirect href="/(patient)/clinic-select" />;
  return <Stack screenOptions={{ headerShown: true, title: 'Patient access' }}><Stack.Screen name="sign-in" options={{title:'Sign in'}}/><Stack.Screen name="recover" options={{title:'Account recovery'}}/><Stack.Screen name="enroll" options={{title:'Enrollment'}}/></Stack>;
}
