import { useLocalSearchParams } from 'expo-router';
import { ScrollView, Text } from 'react-native';
import { AppointmentRequestForm } from '@/components/patient/AppointmentRequestForm';

export default function BookingRequestScreen() {
  const { clinicId, patientRef } = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const id = Number(clinicId);
  if (!Number.isSafeInteger(id) || id < 1 || !patientRef) return <ScrollView contentContainerStyle={{ padding: 24 }}><Text accessibilityRole="alert">Choose a linked clinic and patient first.</Text></ScrollView>;
  return <AppointmentRequestForm clinicId={id} patientRef={patientRef} kind="booking" />;
}
