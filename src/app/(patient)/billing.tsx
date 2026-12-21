import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { ApiError, createPatientCheckout, getPatientInvoices, getPatientReceipts, type PatientInvoice, type PatientReceipt } from '@/src/api/client';
import { usePatientSession } from '@/src/auth/PatientSessionProvider';

export default function BillingScreen() {
  const params = useLocalSearchParams<{ clinicId: string; patientRef: string }>();
  const clinicId = Number(params.clinicId);
  const { token, logout } = usePatientSession();
  const [invoices, setInvoices] = useState<PatientInvoice[]>([]);
  const [receipts, setReceipts] = useState<PatientReceipt[]>([]);
  const [busy, setBusy] = useState(true);
  const [checkoutRef, setCheckoutRef] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const checkoutAttempt = useRef(0);
  const valid = Number.isSafeInteger(clinicId) && clinicId > 0 && !!params.patientRef;

  const load = useCallback(async () => {
    if (!token || !valid || !params.patientRef) return;
    try {
      const [invoiceData, receiptData] = await Promise.all([
        getPatientInvoices(token, clinicId, params.patientRef),
        getPatientReceipts(token, clinicId, params.patientRef),
      ]);
      setInvoices(invoiceData.invoices ?? []);
      setReceipts(receiptData.receipts ?? []);
      setError('');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setError(e instanceof ApiError && e.status === 403
        ? 'This patient relationship does not have verified financial access.'
        : 'Billing information could not be loaded. Check your connection and retry.');
    } finally { setBusy(false); }
  }, [clinicId, logout, params.patientRef, token, valid]);

  useEffect(() => { const timer = setTimeout(() => void load(), 0); return () => clearTimeout(timer); }, [load]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') void load();
    });
    return () => subscription.remove();
  }, [load]);

  const startCheckout = async (invoice: PatientInvoice) => {
    if (!token || !params.patientRef || checkoutRef !== null) return;
    setCheckoutRef(invoice.invoice_ref);
    setNotice('');
    try {
      checkoutAttempt.current += 1;
      const result = await createPatientCheckout(token, clinicId, params.patientRef, invoice.invoice_ref, `patient-${invoice.invoice_ref}-${checkoutAttempt.current}`);
      const checkout = result.checkout;
      if (!checkout.checkout_url || !checkout.checkout_url.startsWith('https://')) {
        setNotice('A hosted checkout is not available for this invoice right now.');
      } else {
        await Linking.openURL(checkout.checkout_url);
        setNotice('When you return, we’ll refresh the invoice status. Payment is confirmed only after the clinic’s payment provider verifies it.');
      }
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) await logout();
      else setNotice('Checkout could not be opened. Your invoice has not been marked as paid. Please retry or contact your clinic.');
    } finally { setCheckoutRef(null); }
  };

  if (!valid) return <View style={s.page}><Text accessibilityRole="alert" style={s.error}>Choose a linked clinic and patient first.</Text></View>;
  return <ScrollView contentContainerStyle={s.page}>
    <Text accessibilityRole="header" style={s.title}>Billing</Text>
    <Text style={s.help}>Review clinic issued invoices and verified receipts. Amounts are shown in the currency provided by your clinic.</Text>
    <Pressable accessibilityRole="button" onPress={() => { setBusy(true); void load(); }} style={s.refresh}><Text style={s.refreshText}>Refresh billing</Text></Pressable>
    {busy ? <ActivityIndicator accessibilityLabel="Loading billing information" /> : error ? <Text accessibilityRole="alert" style={s.error}>{error}</Text> : <>
      <Text accessibilityRole="header" style={s.section}>Invoices and balances</Text>
      {invoices.length === 0 ? <View style={s.card}><Text style={s.cardTitle}>No invoices available</Text><Text style={s.help}>Invoices shared by your clinic will appear here.</Text></View> : invoices.map(invoice => <View key={invoice.invoice_ref} style={s.card}>
        <Text style={s.cardTitle}>Invoice {invoice.invoice_number}</Text>
        <Text style={s.amount}>Balance: {invoice.currency} {invoice.balance}</Text>
        <Text style={s.body}>Total {invoice.currency} {invoice.amount_due} · Paid {invoice.currency} {invoice.amount_paid}</Text>
        {invoice.due_date ? <Text style={s.body}>Due {invoice.due_date}</Text> : null}
        <Text style={s.status}>{invoice.status === 'paid' ? 'Paid' : invoice.status === 'partially_paid' ? 'Partially paid' : 'Payment due'}</Text>
        {invoice.items.map((item, index) => <Text key={`${invoice.invoice_ref}-${index}`} style={s.body}>{item.description} · {item.quantity} × {invoice.currency} {item.unit_price} · {invoice.currency} {item.line_total}</Text>)}
        {invoice.balance !== '0.00' ? <Pressable accessibilityRole="button" accessibilityLabel={`Pay invoice ${invoice.invoice_number} using the clinic’s secure hosted checkout`} disabled={checkoutRef !== null} onPress={() => void startCheckout(invoice)} style={[s.primary, checkoutRef !== null && s.disabled]}>
          <Text style={s.primaryText}>{checkoutRef === invoice.invoice_ref ? 'Preparing secure checkout…' : 'Continue to secure checkout'}</Text>
        </Pressable> : null}
      </View>)}
      {notice ? <Text accessibilityRole="alert" style={s.notice}>{notice}</Text> : null}
      <Text accessibilityRole="header" style={s.section}>Receipts</Text>
      {receipts.length === 0 ? <View style={s.card}><Text style={s.help}>Verified receipts will appear here after the payment provider confirms a payment.</Text></View> : receipts.map((receipt, index) => <View key={`${receipt.receipt_number}-${index}`} style={s.card}>
        <Text style={s.cardTitle}>Receipt {receipt.receipt_number}</Text>
        <Text style={s.body}>{receipt.currency} {receipt.amount}{receipt.invoice_number ? ` · Invoice ${receipt.invoice_number}` : ''}</Text>
        {receipt.paid_at ? <Text style={s.body}>Paid {new Date(receipt.paid_at).toLocaleDateString()}</Text> : null}
      </View>)}
    </>}
  </ScrollView>;
}

const s = StyleSheet.create({
  page: { padding: 24, paddingBottom: 40, backgroundColor: '#f7f8fb', flexGrow: 1 },
  title: { fontSize: 28, fontWeight: '700', color: '#18233a' },
  help: { fontSize: 14, lineHeight: 21, color: '#526078', marginTop: 7, marginBottom: 12 },
  refresh: { alignSelf: 'flex-start', paddingVertical: 10, paddingHorizontal: 14, marginBottom: 10 },
  refreshText: { color: '#176b87', fontWeight: '700' },
  section: { fontSize: 20, fontWeight: '700', color: '#27344b', marginTop: 20, marginBottom: 10 },
  card: { padding: 16, borderRadius: 12, backgroundColor: '#fff', marginBottom: 10 },
  cardTitle: { fontSize: 16, fontWeight: '700', color: '#27344b' },
  amount: { fontSize: 18, fontWeight: '700', color: '#176b87', marginTop: 8 },
  body: { fontSize: 14, color: '#526078', marginTop: 7, lineHeight: 20 },
  status: { fontSize: 13, fontWeight: '700', color: '#176b87', marginTop: 8 },
  primary: { minHeight: 48, borderRadius: 10, backgroundColor: '#176b87', alignItems: 'center', justifyContent: 'center', padding: 12, marginTop: 14 },
  primaryText: { color: '#fff', fontWeight: '700', textAlign: 'center' },
  disabled: { opacity: 0.6 },
  notice: { color: '#3d4b60', marginVertical: 10, lineHeight: 20 },
  error: { color: '#a32222', padding: 12 },
});
