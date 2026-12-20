import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, getInsurance, type InsuranceSummary } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function InsuranceScreen() {
  const { clinicId, patientRef } = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const { token, logout } = usePatientSession(); const id = Number(clinicId);
  const [items, setItems] = useState<InsuranceSummary[]>([]); const [busy, setBusy] = useState(true); const [error, setError] = useState('');
  const load = useCallback(async () => { if (!token || !patientRef || !Number.isSafeInteger(id) || id < 1) return; try { const result = await getInsurance(token, id, patientRef); setItems(result.insurance ?? []); } catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized for the selected clinic.' : 'Coverage could not be loaded. Check your connection and retry.'); } finally { setBusy(false); } }, [id, logout, patientRef, token]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  return <ScrollView contentContainerStyle={s.page}><Text accessibilityRole="header" style={s.title}>Insurance coverage</Text><Text style={s.help}>Read-only information provided by your clinic. Coverage details do not confirm payment or guarantee benefits.</Text>
    {busy ? <ActivityIndicator accessibilityLabel="Loading insurance" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : items.length === 0 ? <View style={s.card}><Text style={s.name}>No coverage information</Text><Text style={s.body}>Your clinic has not added an insurance association for this patient.</Text></View> : items.map((item, index) => <View key={`${item.insurer_name ?? 'coverage'}-${index}`} style={s.card}>
      <Text style={s.name}>{item.insurer_name || 'Insurance provider'}</Text><Text style={s.badge}>{item.provider_information_status === 'catalog_reference' ? 'Provider listed in clinic catalog' : 'Provider name not verified'}</Text>
      <Text style={s.body}>Status: {item.active ? 'Active association' : 'Inactive association'}</Text><Text style={s.body}>Priority: {item.coverage_priority}</Text>
      {item.effective_date ? <Text style={s.body}>Effective: {item.effective_date}</Text> : null}{item.expiry_date ? <Text style={s.body}>Expires: {item.expiry_date}</Text> : null}
      <Text style={s.body}>Verification: {item.verification ? item.verification.outcome.replaceAll('_', ' ') : 'Not available'}</Text>
    </View>)}
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1},title:{fontSize:28,fontWeight:'700',color:'#18233a'},help:{fontSize:15,lineHeight:22,color:'#526078',marginTop:10,marginBottom:18},card:{padding:18,backgroundColor:'#fff',borderRadius:12,marginBottom:12},name:{fontSize:18,fontWeight:'700',color:'#27344b'},badge:{color:'#176b87',fontWeight:'600',marginTop:7,marginBottom:10},body:{fontSize:14,lineHeight:21,color:'#526078',marginTop:5},error:{color:'#a32222',padding:12}});
