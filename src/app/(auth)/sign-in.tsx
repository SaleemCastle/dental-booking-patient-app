import { useState } from 'react';
import { Link } from 'expo-router';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';
export default function SignInScreen() {
  const { login, error, clearError } = usePatientSession();
  const [email, setEmail] = useState(''); const [password, setPassword] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => { if (!email.trim() || !password) return; setBusy(true); try { await login(email, password); } catch { /* Error is shown below. */ } finally { setBusy(false); } };
  return <KeyboardAvoidingView style={s.page} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
    <View style={s.content}>
      <Text accessibilityRole="header" style={s.title}>Welcome back</Text><Text style={s.subtitle}>Sign in to your patient account.</Text>
      <Text style={s.label}>Email address</Text><TextInput accessibilityLabel="Email address" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" value={email} onChangeText={v=>{setEmail(v);clearError();}} style={s.input} returnKeyType="next" />
      <Text style={s.label}>Password</Text><TextInput accessibilityLabel="Password" autoCapitalize="none" autoComplete="current-password" secureTextEntry textContentType="password" value={password} onChangeText={v=>{setPassword(v);clearError();}} style={s.input} onSubmitEditing={submit} />
      {error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : null}
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} onPress={submit} disabled={busy} style={[s.button,busy&&s.disabled]}>{busy?<ActivityIndicator color="#fff"/>:<Text style={s.buttonText}>Sign in</Text>}</Pressable>
      <Link href="/(auth)/recover" style={s.link}>Forgot password?</Link>
      <Link href="/(auth)/enroll" style={s.link}>I have a clinic invitation</Link>
      <Text style={s.note}>Enrollment is started by your clinic. Contact your clinic if you need an invitation.</Text>
    </View>
  </KeyboardAvoidingView>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#f7f8fb'},content:{flex:1,justifyContent:'center',padding:24},title:{fontSize:30,fontWeight:'700',color:'#18233a'},subtitle:{fontSize:16,color:'#526078',marginTop:8,marginBottom:32},label:{fontSize:14,fontWeight:'600',marginBottom:8,color:'#27344b'},input:{height:52,borderWidth:1,borderColor:'#ccd3df',borderRadius:12,paddingHorizontal:14,backgroundColor:'#fff',marginBottom:18,fontSize:16},button:{height:52,borderRadius:12,backgroundColor:'#176b87',justifyContent:'center',alignItems:'center',marginTop:8},buttonText:{color:'#fff',fontWeight:'700',fontSize:16},disabled:{opacity:.6},link:{textAlign:'center',padding:18,color:'#176b87',fontWeight:'600'},note:{textAlign:'center',color:'#617087',lineHeight:21,marginTop:12},error:{color:'#a32222',marginBottom:12}});
