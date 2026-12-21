import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ApiError, getPatientTreatmentPlans, type PatientTreatmentPlan } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function TreatmentPlansScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const clinicId = Number(params.clinicId);
  const { token, logout } = usePatientSession();
  const [plans, setPlans] = useState<PatientTreatmentPlan[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !params.patientRef || !valid) return;
    try { const data = await getPatientTreatmentPlans(token, clinicId, params.patientRef); setPlans(data.treatment_plans ?? []); setError(''); }
    catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized to view clinical content.' : 'Treatment plans could not be loaded. Check your connection and retry.');
    } finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}>
    <Text accessibilityRole="header" style={s.title}>Treatment plans</Text>
    <Text style={s.help}>Plans shown here were shared with you by your clinic. Drafts and private clinical notes are not included.</Text>
    {busy ? <ActivityIndicator accessibilityLabel="Loading treatment plans" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : plans.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>No shared treatment plans</Text><Text style={s.help}>Your clinic’s approved plans will appear here.</Text></View> : plans.map(plan => <View key={plan.publication_ref} style={s.card}>
      <Text style={s.cardTitle}>{plan.title}</Text><Text style={s.status}>{plan.status} · Version {plan.version}</Text>
      {plan.published_at ? <Text style={s.body}>Shared {new Date(plan.published_at).toLocaleDateString()}</Text> : null}
      {plan.items.map((item, index) => <View key={`${plan.publication_ref}-${item.sequence}-${index}`} style={s.item}>
        <Text style={s.itemTitle}>{item.treatment}</Text>{item.tooth_context ? <Text style={s.body}>{item.tooth_context}</Text> : null}
        {item.estimated_price ? <Text style={s.body}>Estimated {item.estimated_price}</Text> : null}
        <Text style={s.body}>{item.priority} · {item.status}</Text>
      </View>)}
    </View>)}
  </ScrollView>;
}

const s = StyleSheet.create({ page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1}, title:{fontSize:28,fontWeight:'700',color:'#18233a'}, help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:7,marginBottom:12}, card:{padding:16,borderRadius:12,backgroundColor:'#fff',marginBottom:12}, cardTitle:{fontSize:17,fontWeight:'700',color:'#27344b'}, status:{fontSize:13,fontWeight:'700',color:'#176b87',marginTop:8}, body:{fontSize:14,color:'#526078',marginTop:5,lineHeight:20}, item:{borderTopWidth:1,borderTopColor:'#e5e9ef',paddingTop:12,marginTop:12}, itemTitle:{fontSize:15,fontWeight:'600',color:'#27344b'}, error:{color:'#a32222',padding:12} });
