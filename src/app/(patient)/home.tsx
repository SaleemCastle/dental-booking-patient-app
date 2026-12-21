import { useLocalSearchParams, router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function PatientHome() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const { logout } = usePatientSession();
  const target = (pathname: '/(patient)/profile' | '/(patient)/insurance' | '/(patient)/preferences' | '/(patient)/billing') => router.push({ pathname, params });
  return <ScrollView contentContainerStyle={s.page}>
    <Text accessibilityRole="header" style={s.title}>Your patient account</Text>
    <Text style={s.copy}>View and update information for the patient relationship selected by your clinic.</Text>
    <View style={s.group}>
      <Pressable accessibilityRole="button" onPress={() => target('/(patient)/profile')} style={s.item}><View><Text style={s.itemTitle}>Profile</Text><Text style={s.itemCopy}>Review address details and request a contact change</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => target('/(patient)/insurance')} style={s.item}><View><Text style={s.itemTitle}>Insurance coverage</Text><Text style={s.itemCopy}>Read coverage information shared by your clinic</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => target('/(patient)/preferences')} style={s.item}><View><Text style={s.itemTitle}>Consent & preferences</Text><Text style={s.itemCopy}>Review optional communication choices</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/appointments', params })} style={s.item}><View><Text style={s.itemTitle}>Appointments</Text><Text style={s.itemCopy}>View visits and send requests to your clinic</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/conversations', params })} style={s.item}><View><Text style={s.itemTitle}>Messages</Text><Text style={s.itemCopy}>Private conversations with your clinic</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => target('/(patient)/billing')} style={s.item}><View><Text style={s.itemTitle}>Billing</Text><Text style={s.itemCopy}>Review invoices, balances and verified receipts</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/treatment-plans', params })} style={s.item}><View><Text style={s.itemTitle}>Treatment plans</Text><Text style={s.itemCopy}>View approved plans shared by your clinic</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/intake', params })} style={s.item}><View><Text style={s.itemTitle}>Patient intake</Text><Text style={s.itemCopy}>Submit care information and consent to share it</Text></View><Text style={s.chevron}>›</Text></Pressable>
      <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(patient)/documents', params })} style={s.item}><View><Text style={s.itemTitle}>Shared documents</Text><Text style={s.itemCopy}>Open documents your clinic shared with this patient</Text></View><Text style={s.chevron}>›</Text></Pressable>
    </View>
    <Pressable accessibilityRole="button" onPress={() => router.replace('/(patient)/clinic-select')} style={s.switch}><Text style={s.switchText}>Switch patient or clinic</Text></Pressable>
    <Pressable accessibilityRole="button" onPress={() => void logout()} style={s.logout}><Text style={s.logoutText}>Sign out</Text></Pressable>
  </ScrollView>;
}
const s=StyleSheet.create({page:{flexGrow:1,padding:24,backgroundColor:'#f7f8fb'},title:{fontSize:28,fontWeight:'700',color:'#18233a'},copy:{fontSize:16,lineHeight:24,color:'#526078',marginTop:10,marginBottom:22},group:{gap:10},item:{backgroundColor:'#fff',padding:17,borderRadius:12,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},itemTitle:{fontSize:17,fontWeight:'700',color:'#27344b'},itemCopy:{fontSize:13,lineHeight:19,color:'#617087',marginTop:4,flexShrink:1},chevron:{fontSize:25,color:'#176b87',paddingLeft:10},switch:{backgroundColor:'#176b87',padding:15,borderRadius:12,alignItems:'center',marginTop:24},switchText:{color:'#fff',fontWeight:'700'},logout:{padding:16,alignItems:'center',marginTop:'auto'},logoutText:{color:'#176b87',fontWeight:'700'}});
