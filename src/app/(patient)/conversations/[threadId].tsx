import { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { ApiError, getPatientMessages, getPatientThread, sendPatientMessage, type PatientConversationMessage, type PatientConversationThread } from '@/src/api/client';
import { formatJamaicaDateTime } from '@/src/utils/jamaicaTime';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function ConversationDetailScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string; threadId: string }>(); const clinicId = Number(params.clinicId); const threadId = Number(params.threadId);
  const { token, logout } = usePatientSession(); const [thread, setThread] = useState<PatientConversationThread | null>(null); const [messages, setMessages] = useState<PatientConversationMessage[]>([]);
  const [draft, setDraft] = useState(''); const [idempotencyKey, setIdempotencyKey] = useState(''); const [busy, setBusy] = useState(true); const [sending, setSending] = useState(false); const [error, setError] = useState('');
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && Number.isSafeInteger(threadId) && threadId > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !valid || !params.patientRef) return;
    try {
      const [threadResult, messageResult] = await Promise.all([
        getPatientThread(token, clinicId, params.patientRef, threadId), getPatientMessages(token, clinicId, params.patientRef, threadId),
      ]);
      setThread(threadResult.thread); setMessages(messageResult.messages ?? []);
    } catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else setError(e instanceof ApiError && e.status === 404 ? 'This conversation is not available for the selected patient.' : 'Conversation could not be loaded. Check your connection and retry.'); }
    finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, threadId, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  const send = async () => {
    if (!token || !params.patientRef || !draft.trim() || draft.length > 10000 || !thread) return;
    setSending(true); setError(''); const key = idempotencyKey || `patient-app-${Date.now()}-${Math.random().toString(36).slice(2)}`; setIdempotencyKey(key);
    try { await sendPatientMessage(token, clinicId, params.patientRef, threadId, draft.trim(), key); setDraft(''); setIdempotencyKey(''); await load(); }
    catch (e) { if (e instanceof ApiError && e.status === 401) await logout(); else if (e instanceof ApiError && e.status === 409) setError('This conversation is closed or no clinic recipient is available.'); else if (e instanceof ApiError && e.status === 429) setError('Please wait a moment before sending another message.'); else setError('Message could not be sent. Retry to safely check the same message again.'); }
    finally { setSending(false); }
  };
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>This conversation link is invalid.</Text></View>;
  if (busy) return <View style={s.center}><ActivityIndicator accessibilityLabel="Loading conversation" /></View>;
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    {error && !thread ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); setError(''); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : <>
      <View style={s.heading}><Text accessibilityRole="header" style={s.title}>{thread?.subject || 'Conversation'}</Text><Text style={s.help}>{thread?.status.replaceAll('_',' ')}</Text></View>
      <ScrollView contentContainerStyle={s.messages}>{messages.length === 0 ? <Text style={s.empty}>No messages yet.</Text> : messages.map(message => <View key={message.message_id} style={[s.bubble,message.from === 'you' ? s.own : s.clinic]}><Text style={s.sender}>{message.from === 'you' ? 'You' : 'Clinic'}</Text>{message.redacted || message.body === null ? <Text style={s.body}>This message is hidden by the clinic’s privacy policy.</Text> : <Text style={s.body}>{message.body}</Text>}{message.created_at ? <Text style={s.time}>{formatJamaicaDateTime(message.created_at)}</Text> : null}</View>)}</ScrollView>
      {thread?.status === 'archived' ? <Text style={s.help}>This conversation is closed. You can read the messages, but cannot reply.</Text> : <View style={s.composer}><TextInput accessibilityLabel="Message to clinic" value={draft} onChangeText={setDraft} multiline maxLength={10000} placeholder="Write a message" style={s.input} editable={!sending} /><Pressable accessibilityRole="button" accessibilityState={{ disabled: sending || !draft.trim() }} disabled={sending || !draft.trim()} onPress={() => void send()} style={[s.send,sending && s.disabled]}>{sending ? <ActivityIndicator color="#fff" /> : <Text style={s.sendText}>Send</Text>}</Pressable></View>}
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Text style={s.privacy}>Messages stay inside the signed-in app. Message content is never included in push notifications.</Text>
    </>}
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({page:{flex:1,padding:18,backgroundColor:'#f7f8fb'},center:{flex:1,alignItems:'center',justifyContent:'center'},heading:{paddingHorizontal:6,paddingBottom:10},title:{fontSize:22,fontWeight:'700',color:'#18233a'},help:{fontSize:13,color:'#526078',marginTop:5},messages:{paddingVertical:12,gap:10,flexGrow:1,justifyContent:'flex-end'},empty:{color:'#617087',textAlign:'center',padding:20},bubble:{maxWidth:'88%',padding:13,borderRadius:12},own:{alignSelf:'flex-end',backgroundColor:'#d9eef4'},clinic:{alignSelf:'flex-start',backgroundColor:'#fff'},sender:{fontSize:12,fontWeight:'700',color:'#176b87'},body:{fontSize:15,lineHeight:21,color:'#27344b',marginTop:4},time:{fontSize:11,color:'#617087',marginTop:7},composer:{flexDirection:'row',alignItems:'flex-end',gap:8,paddingTop:10},input:{flex:1,maxHeight:120,minHeight:46,borderWidth:1,borderColor:'#ccd3df',borderRadius:12,paddingHorizontal:12,paddingVertical:10,backgroundColor:'#fff',fontSize:16,color:'#18233a'},send:{minHeight:46,minWidth:68,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:10},sendText:{color:'#fff',fontWeight:'700'},disabled:{opacity:.6},privacy:{fontSize:12,lineHeight:17,color:'#617087',marginTop:9},error:{color:'#a32222',paddingVertical:8}});
