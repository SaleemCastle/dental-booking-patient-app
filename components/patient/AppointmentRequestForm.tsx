import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError, getPatientPractitioners, submitAppointmentRequest, type PatientPractitioner } from '@/src/api/client';
import { formatJamaicaDay, jamaicaDateAfter, toJamaicaIso } from '@/src/utils/jamaicaTime';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

type Props = { clinicId: number; patientRef: string; kind: 'booking' | 'cancellation' | 'reschedule'; appointmentId?: number };
export function AppointmentRequestForm({ clinicId, patientRef, kind, appointmentId }: Props) {
  const { token, logout } = usePatientSession();
  const [practitioners, setPractitioners] = useState<PatientPractitioner[]>([]); const [selectedPractitioner, setSelectedPractitioner] = useState<number | null>(null);
  const [date, setDate] = useState(jamaicaDateAfter(2)); const [time, setTime] = useState('10:00');
  const [busy, setBusy] = useState(kind === 'booking'); const [saving, setSaving] = useState(false); const [error, setError] = useState(''); const [submitted, setSubmitted] = useState(false);
  const loadPractitioners = useCallback(async () => {
    if (!token) return;
    try { const result = await getPatientPractitioners(token, clinicId, patientRef); setPractitioners(result.practitioners ?? []); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else if (e instanceof ApiError && e.status === 422) setError('This clinic has not enabled appointment requests for patient accounts.'); else setError('Practitioner choices could not be loaded. Please retry.'); }
    finally { setBusy(false); }
  }, [clinicId, logout, patientRef, token]);
  useEffect(() => { if (kind === 'booking') { const timer = setTimeout(() => void loadPractitioners(), 0); return () => clearTimeout(timer); } }, [kind, loadPractitioners]);
  const submit = async () => {
    if (!token) return;
    setSaving(true); setError('');
    try {
      let input;
      if (kind === 'cancellation') {
        if (!appointmentId) throw new Error('This appointment link is invalid.');
        input = { kind, appointment_id: appointmentId } as const;
      } else {
        const requestedAt = toJamaicaIso(date.trim(), time.trim());
        if (Date.parse(requestedAt) <= Date.now()) throw new Error('Choose a future date and time in Jamaica time.');
        if (kind === 'booking') {
          if (!selectedPractitioner) throw new Error('Choose a preferred practitioner.');
          input = { kind, preferred_dentist_id: selectedPractitioner, requested_at: requestedAt } as const;
        } else {
          if (!appointmentId) throw new Error('This appointment link is invalid.');
          input = { kind, appointment_id: appointmentId, requested_at: requestedAt } as const;
        }
      }
      await submitAppointmentRequest(token, clinicId, patientRef, input);
      setSubmitted(true);
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else if (e instanceof ApiError && e.status === 422) setError('The clinic could not accept this request. Its scheduling policy, appointment status, or notice window may not allow this change.');
      else setError(e instanceof Error ? e.message : 'Your request could not be submitted. Check your connection and retry.');
    } finally { setSaving(false); }
  };
  const dateChoices = Array.from({ length: 14 }, (_, index) => jamaicaDateAfter(index + 1));
  if (submitted) return <View style={s.success}><Text accessibilityRole="header" style={s.title}>Request sent</Text><Text style={s.body}>Your request is pending clinic review. Your appointment is not booked or changed until the clinic confirms it.</Text><Pressable accessibilityRole="button" onPress={() => router.replace({ pathname: '/(patient)/appointments', params: { clinicId: String(clinicId), patientRef } })} style={s.button}><Text style={s.buttonText}>Return to appointments</Text></Pressable></View>;
  if (busy) return <View style={s.center}><ActivityIndicator accessibilityLabel="Loading practitioners" /></View>;
  return <View style={s.form}>
    <Text accessibilityRole="header" style={s.title}>{kind === 'booking' ? 'Request an appointment' : kind === 'cancellation' ? 'Request cancellation' : 'Request another time'}</Text>
    <Text style={s.body}>Requests are reviewed by the clinic. Nothing is confirmed until the clinic approves your request. Times use Jamaica time.</Text>
    {kind === 'booking' ? <><Text style={s.label}>Preferred practitioner</Text>{practitioners.length === 0 ? <Text style={s.body}>No practitioner choices are available for patient requests at this clinic.</Text> : practitioners.map(item => <Pressable key={item.practitioner_id} accessibilityRole="button" accessibilityState={{ selected: selectedPractitioner === item.practitioner_id }} onPress={() => setSelectedPractitioner(item.practitioner_id)} style={[s.option, selectedPractitioner === item.practitioner_id && s.selected]}><Text style={s.optionName}>{item.name}</Text>{item.specialization ? <Text style={s.body}>{item.specialization}</Text> : null}</Pressable>)}</> : null}
    {kind !== 'cancellation' ? <><Text style={s.label}>Requested date in Jamaica time</Text><ScrollView horizontal accessibilityLabel="Choose a requested date" showsHorizontalScrollIndicator={false} contentContainerStyle={s.dateStrip}>{dateChoices.map(day => <Pressable key={day} accessibilityRole="button" accessibilityLabel={`Request ${formatJamaicaDay(day)}`} accessibilityState={{ selected: date === day }} onPress={() => setDate(day)} style={[s.dateChoice, date === day && s.selected]}><Text style={s.dateText}>{formatJamaicaDay(day)}</Text></Pressable>)}</ScrollView><TextInput accessibilityLabel="Requested date, YYYY-MM-DD" value={date} onChangeText={setDate} keyboardType="numeric" placeholder="YYYY-MM-DD" maxLength={10} style={s.input} /><Text style={s.label}>Requested time</Text><TextInput accessibilityLabel="Requested time in Jamaica time, 24 hour format" value={time} onChangeText={setTime} keyboardType="numeric" placeholder="HH:MM (24-hour)" maxLength={5} style={s.input} /><Text style={s.note}>Choose a date or enter another date. The choices above are calendar dates, not available slots. The clinic checks its schedule and booking rules.</Text></> : null}
    {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || (kind === 'booking' && practitioners.length === 0) }} disabled={saving || (kind === 'booking' && practitioners.length === 0)} onPress={() => void submit()} style={s.button}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Send request</Text>}</Pressable>
  </View>;
}
const s=StyleSheet.create({form:{padding:24,backgroundColor:'#f7f8fb',flexGrow:1},success:{flex:1,padding:24,justifyContent:'center',backgroundColor:'#f7f8fb'},center:{flex:1,alignItems:'center',justifyContent:'center'},title:{fontSize:27,fontWeight:'700',color:'#18233a'},body:{fontSize:15,lineHeight:22,color:'#526078',marginTop:9,marginBottom:16},label:{fontSize:14,fontWeight:'700',color:'#27344b',marginTop:14,marginBottom:7},option:{padding:13,backgroundColor:'#fff',borderWidth:1,borderColor:'#d7deea',borderRadius:10,marginBottom:8},selected:{borderColor:'#176b87',backgroundColor:'#eaf5f8'},optionName:{fontWeight:'700',color:'#27344b'},dateStrip:{gap:8,marginBottom:10},dateChoice:{minHeight:44,justifyContent:'center',paddingHorizontal:12,borderWidth:1,borderColor:'#ccd3df',borderRadius:9,backgroundColor:'#fff'},dateText:{color:'#27344b',fontWeight:'600'},input:{minHeight:48,borderWidth:1,borderColor:'#ccd3df',borderRadius:10,paddingHorizontal:12,backgroundColor:'#fff',fontSize:16,color:'#18233a'},note:{fontSize:13,lineHeight:19,color:'#617087',marginTop:10},error:{color:'#a32222',marginTop:12},button:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12,marginTop:18},buttonText:{color:'#fff',fontWeight:'700'}});
