import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError, getPatientProfile, requestContactVerification, updatePatientProfile, type PatientProfile } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function ProfileScreen() {
  const { clinicId, patientRef } = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const { token, logout } = usePatientSession();
  const id = Number(clinicId);
  const valid = Number.isSafeInteger(id) && id > 0 && !!patientRef;
  const [patient, setPatient] = useState<PatientProfile | null>(null);
  const [address, setAddress] = useState(''); const [town, setTown] = useState(''); const [city, setCity] = useState('');
  const [contact, setContact] = useState(''); const [contactChannel, setContactChannel] = useState<'email' | 'sms'>('email');
  const [busy, setBusy] = useState(true); const [saving, setSaving] = useState(false); const [notice, setNotice] = useState(''); const [error, setError] = useState('');
  const load = useCallback(async () => {
    if (!token || !valid || !patientRef) return;
    try { const result = await getPatientProfile(token, id, patientRef); setPatient(result.patient); setAddress(result.patient.profile.street_address ?? ''); setTown(result.patient.profile.town ?? ''); setCity(result.patient.profile.city ?? ''); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized for the selected clinic.' : 'Profile could not be loaded. Check your connection and retry.'); }
    finally { setBusy(false); }
  }, [id, logout, patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  const save = async () => {
    if (!token || !patientRef) return;
    setSaving(true); setNotice(''); setError('');
    const current = patient?.profile;
    const fields = {
      ...(current && address.trim() && address.trim() !== current.street_address ? { street_address: address.trim() } : {}),
      ...(current && town.trim() && town.trim() !== current.town ? { town: town.trim() } : {}),
      ...(current && city.trim() && city.trim() !== current.city ? { city: city.trim() } : {}),
    };
    if (Object.keys(fields).length === 0) { setSaving(false); setNotice('There are no non-empty profile changes to save. Contact your clinic if you need an existing value removed.'); return; }
    try { const result = await updatePatientProfile(token, id, patientRef, fields); setPatient(result.patient); setNotice('Your profile changes were saved.'); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 422 ? 'Check the address, town and city fields and try again.' : 'Profile changes could not be saved.'); }
    finally { setSaving(false); }
  };
  const submitContact = async () => {
    if (!token || !patientRef || !contact.trim()) return;
    setSaving(true); setNotice(''); setError('');
    try { await requestContactVerification(token, id, patientRef, contactChannel, contact); setNotice('Contact submitted. Your clinic must verify it before it is treated as verified.'); setContact(''); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError('Contact could not be submitted. Check the format and try again.'); }
    finally { setSaving(false); }
  };
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  if (busy) return <View style={s.center}><ActivityIndicator accessibilityLabel="Loading profile" /></View>;
  return <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.title}>Profile</Text>
    {patient ? <Text style={s.subtitle}>{patient.profile.first_name} {patient.profile.last_name} · {patient.relationship === 'guardian' ? 'Dependent' : 'Your profile'}</Text> : null}
    {error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : null}{notice ? <Text accessibilityRole="status" style={s.notice}>{notice}</Text> : null}
    <Text style={s.section}>Address</Text>
    <Text style={s.label}>Street address</Text><TextInput accessibilityLabel="Street address" value={address} onChangeText={setAddress} style={s.input} maxLength={255} />
    <Text style={s.label}>Town</Text><TextInput accessibilityLabel="Town" value={town} onChangeText={setTown} style={s.input} maxLength={100} />
    <Text style={s.label}>City</Text><TextInput accessibilityLabel="City" value={city} onChangeText={setCity} style={s.input} maxLength={100} />
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving }} disabled={saving} onPress={() => void save()} style={s.button}>{saving ? <ActivityIndicator color="#fff" /> : <Text style={s.buttonText}>Save profile</Text>}</Pressable>
    <Text style={s.section}>Request a contact change</Text><Text style={s.help}>A new contact remains unverified until your clinic confirms it. Submitting also authorizes appointment confirmations and reminders to this new contact after verification.</Text>
    <View style={s.row}><Pressable accessibilityRole="button" accessibilityState={{ selected: contactChannel === 'email' }} onPress={() => setContactChannel('email')} style={[s.choice, contactChannel === 'email' && s.selected]}><Text style={s.choiceText}>Email</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{ selected: contactChannel === 'sms' }} onPress={() => setContactChannel('sms')} style={[s.choice, contactChannel === 'sms' && s.selected]}><Text style={s.choiceText}>Phone</Text></Pressable></View>
    <TextInput accessibilityLabel={contactChannel === 'email' ? 'New email address' : 'New phone number'} autoCapitalize="none" keyboardType={contactChannel === 'email' ? 'email-address' : 'phone-pad'} value={contact} onChangeText={setContact} style={s.input} placeholder={contactChannel === 'email' ? 'name@example.com' : '+15551234567'} />
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: saving || !contact.trim() }} disabled={saving || !contact.trim()} onPress={() => void submitContact()} style={[s.button, s.secondary]}><Text style={s.buttonText}>Submit for verification</Text></Pressable>
  </ScrollView>;
}
const s = StyleSheet.create({ page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1},center:{flex:1,alignItems:'center',justifyContent:'center'},title:{fontSize:28,fontWeight:'700',color:'#18233a'},subtitle:{fontSize:15,color:'#526078',marginTop:6,marginBottom:12},section:{fontSize:19,fontWeight:'700',color:'#27344b',marginTop:26,marginBottom:12},label:{fontSize:14,fontWeight:'600',color:'#27344b',marginBottom:6},input:{minHeight:48,borderWidth:1,borderColor:'#ccd3df',borderRadius:10,paddingHorizontal:12,backgroundColor:'#fff',fontSize:16,marginBottom:14,color:'#18233a'},button:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12,marginTop:4},secondary:{marginTop:12},buttonText:{color:'#fff',fontSize:15,fontWeight:'700'},help:{color:'#526078',lineHeight:21,marginBottom:12},row:{flexDirection:'row',gap:10,marginBottom:12},choice:{flex:1,alignItems:'center',padding:12,borderWidth:1,borderColor:'#ccd3df',borderRadius:10,backgroundColor:'#fff'},selected:{borderColor:'#176b87',backgroundColor:'#eaf5f8'},choiceText:{color:'#27344b',fontWeight:'600'},error:{color:'#a32222',paddingVertical:10},notice:{color:'#17643a',paddingVertical:10}});
