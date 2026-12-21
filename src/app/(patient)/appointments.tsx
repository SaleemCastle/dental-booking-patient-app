import { useCallback, useEffect, useMemo, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, getPatientAppointmentRequests, getPatientAppointments, type PatientAppointment, type PatientAppointmentRequest } from '@/src/api/client';
import { formatJamaicaDateTime } from '@/src/utils/jamaicaTime';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

type Filter = 'upcoming' | 'past';
export default function AppointmentsScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const id = Number(params.clinicId); const { token, logout } = usePatientSession();
  const [appointments, setAppointments] = useState<PatientAppointment[]>([]); const [requests, setRequests] = useState<PatientAppointmentRequest[]>([]);
  const [filter, setFilter] = useState<Filter>('upcoming'); const [busy, setBusy] = useState(true); const [error, setError] = useState(''); const [now, setNow] = useState<number | null>(null);
  const valid = Number.isSafeInteger(id) && id > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !valid || !params.patientRef) return;
    try {
      const [appointmentResult, requestResult] = await Promise.all([
        getPatientAppointments(token, id, params.patientRef), getPatientAppointmentRequests(token, id, params.patientRef),
      ]);
      setAppointments(appointmentResult.appointments ?? []); setRequests(requestResult.requests ?? []);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized for the selected clinic.' : 'Appointments could not be loaded. Check your connection and retry.');
    } finally { setBusy(false); }
  }, [id, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  useEffect(() => { const timer = setTimeout(() => setNow(Date.now()), 0); return () => clearTimeout(timer); }, []);
  const visible = useMemo(() => appointments.filter(item => {
    const future = now === null || new Date(item.starts_at).getTime() >= now;
    return filter === 'upcoming' ? future && item.status === 'scheduled' : !future || item.status !== 'scheduled';
  }).sort((a,b) => (filter === 'upcoming' ? 1 : -1) * (new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime())), [appointments, filter, now]);
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}>
    <Text accessibilityRole="header" style={s.title}>Appointments</Text><Text style={s.help}>All times are shown in Jamaica time.</Text>
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/appointments/request', params })} style={s.primary}><Text style={s.primaryText}>Request an appointment</Text></Pressable>
    <View style={s.tabs}><Pressable accessibilityRole="button" accessibilityState={{ selected: filter === 'upcoming' }} onPress={() => setFilter('upcoming')} style={[s.tab, filter === 'upcoming' && s.selected]}><Text style={s.tabText}>Upcoming</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{ selected: filter === 'past' }} onPress={() => setFilter('past')} style={[s.tab, filter === 'past' && s.selected]}><Text style={s.tabText}>Past & other</Text></Pressable></View>
    {busy ? <ActivityIndicator accessibilityLabel="Loading appointments" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : visible.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>{filter === 'upcoming' ? 'No upcoming appointments' : 'No past appointments'}</Text><Text style={s.help}>Your clinic appointment information will appear here.</Text></View> : visible.map(item => <Pressable key={item.appointment_id} accessibilityRole="button" style={s.card} onPress={() => router.push({ pathname: '/(patient)/appointments/[appointmentId]', params: { ...params, appointmentId: String(item.appointment_id) } })}>
      <Text style={s.cardTitle}>{item.service || 'Dental appointment'}</Text><Text style={s.body}>{formatJamaicaDateTime(item.starts_at)}</Text><Text style={s.body}>{item.practitioner?.name || 'Practitioner to be confirmed'} · {item.duration_minutes} min</Text><Text style={s.status}>{item.status === 'scheduled' ? 'Confirmed' : item.status.replaceAll('_',' ')}</Text>
    </Pressable>)}
    {!busy && !error ? <><Text style={s.section}>Requests</Text>{requests.length === 0 ? <Text style={s.help}>You have no appointment requests.</Text> : requests.slice(0,10).map(item => <View key={item.request_ref} style={s.request}><Text style={s.cardTitle}>{item.kind[0].toUpperCase()+item.kind.slice(1)} request</Text><Text style={s.body}>Status: {item.status === 'pending' ? 'Waiting for clinic review' : item.status}</Text>{item.requested_at ? <Text style={s.body}>Requested time: {formatJamaicaDateTime(item.requested_at)}</Text> : null}</View>)}</> : null}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1},title:{fontSize:28,fontWeight:'700',color:'#18233a'},help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:7,marginBottom:12},primary:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12},primaryText:{color:'#fff',fontWeight:'700'},tabs:{flexDirection:'row',gap:8,marginVertical:18},tab:{flex:1,alignItems:'center',padding:11,borderRadius:9,backgroundColor:'#e8ecf2'},selected:{backgroundColor:'#d9eef4'},tabText:{color:'#27344b',fontWeight:'600'},card:{padding:16,borderRadius:12,backgroundColor:'#fff',marginBottom:10},request:{padding:14,borderRadius:10,backgroundColor:'#fff',marginBottom:8},cardTitle:{fontSize:16,fontWeight:'700',color:'#27344b'},body:{fontSize:14,color:'#526078',marginTop:6,lineHeight:20},status:{fontSize:13,fontWeight:'700',color:'#176b87',marginTop:8},section:{fontSize:20,fontWeight:'700',color:'#27344b',marginTop:24,marginBottom:8},error:{color:'#a32222',padding:12}});
