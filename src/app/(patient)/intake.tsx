import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { ApiError, getPatientIntakeForm, getPatientIntakeHistory, submitPatientIntake, type PatientIntakeForm, type PatientIntakeSubmission } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

const listFields = ['allergies', 'medications'];
export default function IntakeScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const clinicId = Number(params.clinicId);
  const { token, logout } = usePatientSession();
  const [form, setForm] = useState<PatientIntakeForm | null>(null);
  const [history, setHistory] = useState<PatientIntakeSubmission[]>([]);
  const [responses, setResponses] = useState<Record<string, string>>({});
  const [consented, setConsented] = useState(false);
  const [busy, setBusy] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && !!params.patientRef;
  const load = useCallback(async () => {
    if (!token || !params.patientRef || !valid) return;
    try {
      const [formData, historyData] = await Promise.all([getPatientIntakeForm(token, clinicId, params.patientRef), getPatientIntakeHistory(token, clinicId, params.patientRef)]);
      setForm(formData.form); setHistory(historyData.intake_submissions ?? []); setError('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized to access intake information.' : 'Intake information could not be loaded. Check your connection and retry.');
    } finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  const submit = async () => {
    if (!form || !token || !params.patientRef || !consented || submitting) return;
    const payload: Record<string, unknown> = {};
    for (const field of form.fields) {
      const value = responses[field.name]?.trim() ?? '';
      if (!value) continue;
      payload[field.name] = listFields.includes(field.name) ? value.split('\n').map(item => item.trim()).filter(Boolean) : value;
    }
    if (Object.keys(payload).length === 0) { setNotice('Enter at least one response before submitting.'); return; }
    setSubmitting(true); setNotice('');
    try {
      const result = await submitPatientIntake(token, clinicId, params.patientRef, {
        consent_version: form.consent_version, consent_acknowledged: true,
        idempotency_key: `intake-${Crypto.randomUUID()}`, responses: payload,
      });
      setHistory(current => [result.submission, ...current]); setResponses({}); setConsented(false);
      setNotice('Your intake information was submitted securely. Your clinic can see this version.');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setNotice(e instanceof ApiError && e.status === 409 ? 'That submission key was already used for different answers. Please retry.' : 'Your intake could not be submitted. Your answers remain on this screen; please retry.');
    } finally { setSubmitting(false); }
  };
  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled">
    <Text accessibilityRole="header" style={s.title}>Patient intake</Text>
    <Text style={s.help}>Share information that may help your clinic plan your care. Only the fields listed below are sent.</Text>
    {busy ? <ActivityIndicator accessibilityLabel="Loading intake form" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : form ? <>
      {form.fields.map(field => <View key={field.name} style={s.field}>
        <Text accessibilityRole="header" style={s.label}>{label(field.name)}</Text>
        {listFields.includes(field.name) ? <Text style={s.hint}>Enter one item per line.</Text> : null}
        <TextInput accessibilityLabel={label(field.name)} value={responses[field.name] ?? ''} onChangeText={value => setResponses(current => ({ ...current, [field.name]: value }))}
          placeholder={field.type === 'phone' ? '+1 876 555 0100' : label(field.name)} placeholderTextColor="#78859b"
          keyboardType={field.type === 'phone' ? 'phone-pad' : 'default'} multiline={field.type === 'text' || listFields.includes(field.name)} maxLength={field.max_length ?? (listFields.includes(field.name) ? 5000 : 500)} style={[s.input, (field.type === 'text' || listFields.includes(field.name)) && s.multiline]} />
      </View>)}
      <View style={s.consentBox}><Text style={s.consentCopy}>{form.consent_text}</Text>
        <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: consented }} onPress={() => setConsented(value => !value)} style={s.checkbox}>
          <View style={[s.check, consented && s.checked]} /><Text style={s.consentLabel}>I agree to share these responses with this clinic.</Text>
        </Pressable>
      </View>
      {notice ? <Text accessibilityRole="alert" style={s.notice}>{notice}</Text> : null}
      <Pressable accessibilityRole="button" disabled={!consented || submitting} onPress={() => void submit()} style={[s.primary, (!consented || submitting) && s.disabled]}>
        <Text style={s.primaryText}>{submitting ? 'Submitting securely…' : 'Submit intake information'}</Text>
      </Pressable>
      <Text accessibilityRole="header" style={s.section}>Previous submissions</Text>
      {history.length === 0 ? <Text style={s.help}>You have no previous intake submissions.</Text> : history.map(item => <View key={item.submission_ref} style={s.history}>
        <Text style={s.historyTitle}>Submitted {item.submitted_at ? new Date(item.submitted_at).toLocaleDateString() : 'date unavailable'}</Text>
        <Text style={s.hint}>Form {item.form_version} · Consent {item.consent_version}</Text>
      </View>)}
    </> : null}
  </ScrollView>;
}

function label(name: string) { return ({ medical_conditions:'Medical conditions', allergies:'Allergies', medications:'Medications', dental_concerns:'Dental concerns', emergency_contact_name:'Emergency contact name', emergency_contact_phone:'Emergency contact phone' } as Record<string,string>)[name] ?? 'Response'; }
const s = StyleSheet.create({ page:{padding:24,paddingBottom:48,backgroundColor:'#f7f8fb',flexGrow:1}, title:{fontSize:28,fontWeight:'700',color:'#18233a'}, help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:7,marginBottom:14}, field:{marginBottom:16}, label:{fontSize:15,fontWeight:'700',color:'#27344b'}, hint:{fontSize:12,color:'#617087',marginTop:4}, input:{minHeight:48,backgroundColor:'#fff',borderWidth:1,borderColor:'#d8dee8',borderRadius:10,paddingHorizontal:12,paddingVertical:10,color:'#27344b',marginTop:7}, multiline:{minHeight:96,textAlignVertical:'top'}, consentBox:{backgroundColor:'#fff',borderRadius:12,padding:15,marginVertical:12}, consentCopy:{fontSize:14,lineHeight:21,color:'#3d4b60'}, checkbox:{flexDirection:'row',alignItems:'center',gap:10,marginTop:14,minHeight:44}, check:{width:22,height:22,borderWidth:2,borderColor:'#176b87',borderRadius:5}, checked:{backgroundColor:'#176b87'}, consentLabel:{flex:1,fontSize:14,color:'#27344b'}, primary:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12}, primaryText:{color:'#fff',fontWeight:'700',textAlign:'center'}, disabled:{opacity:0.55}, notice:{color:'#3d4b60',marginVertical:10,lineHeight:20}, section:{fontSize:20,fontWeight:'700',color:'#27344b',marginTop:24,marginBottom:10}, history:{padding:14,borderRadius:10,backgroundColor:'#fff',marginBottom:8}, historyTitle:{fontSize:15,fontWeight:'700',color:'#27344b'}, error:{color:'#a32222',padding:12} });
