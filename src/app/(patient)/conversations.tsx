import { useCallback, useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { ApiError, getPatientThreads, type PatientConversationThread } from '@/src/api/client';
import { formatJamaicaDateTime } from '@/src/utils/jamaicaTime';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function ConversationsScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>(); const clinicId = Number(params.clinicId);
  const { token, logout } = usePatientSession(); const [threads, setThreads] = useState<PatientConversationThread[]>([]); const [busy, setBusy] = useState(true); const [error, setError] = useState('');
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !valid || !params.patientRef) return;
    try { const result = await getPatientThreads(token, clinicId, params.patientRef); setThreads(result.threads ?? []); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized for the selected clinic.' : 'Conversations could not be loaded. Check your connection and retry.'); }
    finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}><Text accessibilityRole="header" style={s.title}>Messages</Text><Text style={s.help}>Private conversations with your clinic. Messages appear only after you sign in.</Text>
    {busy ? <ActivityIndicator accessibilityLabel="Loading conversations" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : threads.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>No conversations yet</Text><Text style={s.help}>When your clinic starts a conversation, it will appear here.</Text></View> : threads.map(thread => <Pressable key={thread.thread_id} accessibilityRole="button" style={s.card} onPress={() => router.push({ pathname: '/(patient)/conversations/[threadId]', params: { ...params, threadId: String(thread.thread_id) } })}>
      <Text style={s.cardTitle}>{thread.subject}</Text><Text style={s.body}>{thread.status.replaceAll('_',' ')}</Text>{thread.staff.length ? <Text style={s.body}>Clinic: {thread.staff.map(person => person.name).join(', ')}</Text> : null}{thread.last_activity_at ? <Text style={s.body}>Updated {formatJamaicaDateTime(thread.last_activity_at)}</Text> : null}
    </Pressable>)}
    <Text style={s.privacy}>Push notifications are deferred because delivery is not enabled by the current backend. No message text is sent to the device lock screen.</Text>
  </ScrollView>;
}
const s=StyleSheet.create({page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1},title:{fontSize:28,fontWeight:'700',color:'#18233a'},help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:7,marginBottom:14},card:{padding:16,borderRadius:12,backgroundColor:'#fff',marginBottom:10},cardTitle:{fontSize:16,fontWeight:'700',color:'#27344b'},body:{fontSize:14,color:'#526078',marginTop:7},privacy:{fontSize:13,lineHeight:19,color:'#617087',marginTop:20},error:{color:'#a32222',padding:12}});
