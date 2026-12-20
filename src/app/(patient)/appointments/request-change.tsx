import { useLocalSearchParams } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { AppointmentRequestForm } from '@/components/patient/AppointmentRequestForm';

export default function AppointmentChangeRequestScreen() {
  const { clinicId, patientRef, appointmentId, kind } = useLocalSearchParams<{ clinicId: string; patientRef: string; appointmentId: string; kind: 'cancellation' | 'reschedule' }>();
  const id = Number(clinicId); const appointment = Number(appointmentId);
  if (!Number.isSafeInteger(id) || id < 1 || !patientRef || !Number.isSafeInteger(appointment) || appointment < 1 || !['cancellation','reschedule'].includes(kind)) return <ScrollView contentContainerStyle={{ padding: 24 }}><Text accessibilityRole="alert">This appointment link is invalid.</Text></ScrollView>;
  return <AppointmentRequestForm clinicId={id} patientRef={patientRef} appointmentId={appointment} kind={kind} />;
}
