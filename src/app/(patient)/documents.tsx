import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import { ApiError, downloadPatientDocument, getPatientDocuments, type PatientDocumentGrant } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function DocumentsScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const clinicId = Number(params.clinicId);
  const { token, logout } = usePatientSession();
  const [documents, setDocuments] = useState<PatientDocumentGrant[]>([]);
  const [busy, setBusy] = useState(true);
  const [opening, setOpening] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileRef = useRef<File | null>(null);
  const nameSequence = useRef(0);
  const wasBackgrounded = useRef(false);
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && !!params.patientRef;
  const clearCached = useCallback(() => {
    const file = fileRef.current;
    fileRef.current = null;
    if (file?.exists) { try { file.delete(); } catch { /* Cache cleanup is best effort on unmount. */ } }
  }, []);
  const load = useCallback(async () => {
    if (!token || !params.patientRef || !valid) return;
    try { const data = await getPatientDocuments(token, clinicId, params.patientRef); setDocuments(data.documents ?? []); setError(''); }
    catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setError(e instanceof ApiError && e.status === 403 ? 'This patient relationship is not authorized to access documents.' : 'Shared documents could not be loaded. Check your connection and retry.');
    } finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, token, valid]);
  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state !== 'active') wasBackgrounded.current = true;
      else if (wasBackgrounded.current) { wasBackgrounded.current = false; clearCached(); }
    });
    return () => { subscription.remove(); clearCached(); };
  }, [clearCached]);
  useFocusEffect(useCallback(() => () => clearCached(), [clearCached]));

  const openDocument = async (document: PatientDocumentGrant) => {
    if (!token || !params.patientRef || opening || document.size_bytes > 20 * 1024 * 1024) {
      if (document.size_bytes > 20 * 1024 * 1024) setNotice('This document is too large to preview securely on this device. Contact your clinic for help.');
      return;
    }
    setOpening(document.document_ref); setNotice(''); clearCached();
    try {
      const downloaded = await downloadPatientDocument(token, clinicId, params.patientRef, document.document_ref);
      if (downloaded.bytes.byteLength > 20 * 1024 * 1024) throw new Error('The document is too large to preview securely on this device.');
      const suffix = downloaded.mimeType === 'application/pdf' ? 'pdf' : downloaded.mimeType === 'image/png' ? 'png' : 'jpg';
      nameSequence.current += 1;
      const file = new File(Paths.cache, `patient-document-${nameSequence.current}.${suffix}`);
      await file.write(downloaded.bytes);
      fileRef.current = file;
      if (!await File.canPreview(file, { mimeType: downloaded.mimeType })) throw new Error('No secure document viewer is available on this device.');
      await File.preview(file, { title: document.file_name, mimeType: downloaded.mimeType });
      setNotice('The encrypted app cache will be cleared when you return to the patient portal.');
    } catch (e) {
      clearCached();
      if (e instanceof ApiError && e.status === 401) await logout();
      else if (e instanceof ApiError && [403, 404, 410, 419].includes(e.status)) setNotice('This document link expired or access changed. Refresh the list and ask your clinic to share it again if needed.');
      else setNotice(e instanceof Error ? e.message : 'This document could not be opened securely.');
    } finally { setOpening(null); }
  };

  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}>
    <Text accessibilityRole="header" style={s.title}>Shared documents</Text>
    <Text style={s.help}>Only clinic-approved documents explicitly shared with this patient are listed. Secure links expire quickly.</Text>
    {busy ? <ActivityIndicator accessibilityLabel="Loading shared documents" /> : error ? <Pressable accessibilityRole="button" onPress={() => { setBusy(true); void load(); }}><Text accessibilityRole="alert" style={s.error}>{error} Tap to retry.</Text></Pressable> : documents.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>No shared documents</Text><Text style={s.help}>Documents your clinic shares with you will appear here.</Text></View> : documents.map(document => <View key={document.document_ref} style={s.card}>
      <Text style={s.cardTitle}>{document.file_name}</Text>
      <Text style={s.body}>{formatSize(document.size_bytes)} · Available until {new Date(document.expires_at).toLocaleDateString()}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={`Open shared document ${document.file_name}`} disabled={opening !== null} onPress={() => void openDocument(document)} style={[s.primary, opening !== null && s.disabled]}>
        {opening === document.document_ref ? <ActivityIndicator color="#fff" accessibilityLabel="Opening document" /> : <Text style={s.primaryText}>Open secure preview</Text>}
      </Pressable>
    </View>)}
    {notice ? <Text accessibilityRole="alert" style={s.notice}>{notice}</Text> : null}
  </ScrollView>;
}

function formatSize(size: number) { return size < 1024 * 1024 ? `${Math.max(1, Math.round(size / 1024))} KB` : `${(size / (1024 * 1024)).toFixed(1)} MB`; }
const s = StyleSheet.create({ page:{padding:24,paddingBottom:40,backgroundColor:'#f7f8fb',flexGrow:1}, title:{fontSize:28,fontWeight:'700',color:'#18233a'}, help:{fontSize:14,lineHeight:21,color:'#526078',marginTop:7,marginBottom:12}, card:{padding:16,borderRadius:12,backgroundColor:'#fff',marginBottom:10}, cardTitle:{fontSize:16,fontWeight:'700',color:'#27344b'}, body:{fontSize:14,color:'#526078',marginTop:7,lineHeight:20}, primary:{minHeight:48,borderRadius:10,backgroundColor:'#176b87',alignItems:'center',justifyContent:'center',padding:12,marginTop:14}, primaryText:{color:'#fff',fontWeight:'700',textAlign:'center'}, disabled:{opacity:0.55}, notice:{color:'#3d4b60',marginVertical:10,lineHeight:20}, error:{color:'#a32222',padding:12} });
