import { Redirect, Stack } from 'expo-router';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';
export default function PatientLayout(){const {status}=usePatientSession();if(status==='loading')return null;if(status!=='authenticated')return <Redirect href="/(auth)/sign-in"/>;return <Stack screenOptions={{headerShown:true}}><Stack.Screen name="clinic-select" options={{title:'Choose a clinic'}}/><Stack.Screen name="patient-select" options={{title:'Choose a patient'}}/><Stack.Screen name="home" options={{title:'Patient portal'}}/></Stack>;}
