import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, getPatientAppointment, type PatientAppointment } from '@/src/api/client';
import { formatJamaicaDateTime } from '@/src/utils/jamaicaTime';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function AppointmentDetailScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string; appointmentId: string }>();
  const id = Number(params.clinicId); const appointmentId = Number(params.appointmentId); const { token, logout } = usePatientSession();
  const [appointment, setAppointment] = useState<PatientAppointment | null>(null); const [busy, setBusy] = useState(true); const [error, setError] = useState('');
  const valid = Number.isSafeInteger(id) && id > 0 && Number.isSafeInteger(appointmentId) && appointmentId > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !valid || !params.patientRef) return;
    try { const result = await getPatientAppointment(token, id, params.patientRef, appointmentId); setAppointment(result.appointment); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 404 ? 'This appointment is not available for the selected patient.' : 'Appointment details could not be loaded.'); }
    finally { setBusy(false); }
  }, [appointmentId, id, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>This appointment link is invalid.</Text></View>;
  if (busy) return <View style={s.center}><ActivityIndicator accessibilityLabel="Loading appointment details" /></View>;
  return <ScrollView contentContainerStyle={s.page}><Text accessibilityRole="header" style={s.title}>Appointment details</Text>{error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : appointment ? <View style={s.card}>
    <Text style={s.name}>{appointment.service || 'Dental appointment'}</Text><Text style={s.body}>{formatJamaicaDateTime(appointment.starts_at)}</Text><Text style={s.body}>Ends {formatJamaicaDateTime(appointment.ends_at)}</Text><Text style={s.body}>Practitioner: {appointment.practitioner?.name || 'To be confirmed'}</Text><Text style={s.body}>Status: {appointment.status === 'scheduled' ? 'Confirmed' : appointment.status.replaceAll('_',' ')}</Text>
    {appointment.status === 'scheduled' ? <><Text style={s.help}>Changes are requests for clinic review. A cancellation or new time is not confirmed until the clinic approves it. Clinic notice windows apply.</Text><Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/appointments/request-change', params: { clinicId: params.clinicId, patientRef: params.patientRef, appointmentId: params.appointmentId, kind: 'cancellation' } })} style={s.button}><Text style={s.buttonText}>Request cancellation</Text></Pressable><Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/appointments/request-change', params: { clinicId: params.clinicId, patientRef: params.patientRef, appointmentId: params.appointmentId, kind: 'reschedule' } })} style={[s.button,s.secondary]}><Text style={s.buttonText}>Request another time</Text></Pressable></> : null}
  </View> : null}</ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,backgroundColor:'#f7f8fb',flexGrow:1},center:{flex:1,alignItems:'center',justifyContent:'center'},title:{fontSize:28,fontWeight:'700',color:'#18233a',marginBottom:16},card:{padding:18,borderRadius:12,backgroundColor:'#fff'},name:{fontSize:20,fontWeight:'700',color:'#27344b'},body:{fontSize:15,lineHeight:22,color:'#526078',marginTop:9},help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:20},button:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12,marginTop:14},secondary:{marginTop:9},buttonText:{color:'#fff',fontWeight:'700'},error:{color:'#a32222',padding:12}});
