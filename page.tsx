"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Activity, ArrowRight, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, CreditCard, FileText, HeartPulse, Hospital, Languages, LogOut, MapPin, Mic2, ShieldCheck, Stethoscope, UserRound, Users, Video, WalletCards, X } from "lucide-react";
import VoiceAssistant from "@/components/VoiceAssistant";
import { api, API_URL } from "@/lib/api";
import { LANGUAGES, type LanguageCode } from "@/lib/languages";

type User = { id: string; full_name: string; email: string; role: "PATIENT" | "DOCTOR"; preferred_language: string };
type Doctor = { id: string; full_name: string; specialization: string; qualifications: string; experience_years: number; consultation_fee: number; rating: number; verification_status: string };
type Appointment = { id: string; patient_id: string; doctor_id: string; appointment_time: string; status: string; patient_symptoms: string; acceptance_deadline?: string | null; doctor_notes?: string | null };
type Report = { id: string; appointment_id?: string; report_status: string; locked?: boolean; message?: string; diagnosis?: string; conditions?: string; dosage_instructions?: string; pharmacy_details?: Record<string, string>; follow_up?: string; recommendations?: string; medications?: { name?: string; dosage?: string; frequency?: string; duration?: string; instructions?: string }[] };
type Tab = "overview" | "appointments" | "doctors" | "reports" | "emergency" | "ai-guidance" | "translation" | "education" | "profile" | "feedback";

const nav: { id: Tab; label: string; icon: typeof Activity }[] = [
  { id: "overview", label: "Overview", icon: Activity },
  { id: "appointments", label: "Appointments", icon: CalendarClock },
  { id: "doctors", label: "Find doctors", icon: Stethoscope },
  { id: "reports", label: "Medical reports", icon: FileText },
  { id: "emergency", label: "Emergency", icon: Hospital },
  { id: "ai-guidance", label: "AI health guidance", icon: HeartPulse },
  { id: "translation", label: "Live translation", icon: Languages },
  { id: "education", label: "Patient education", icon: Video },
  { id: "profile", label: "My profile", icon: UserRound },
  { id: "feedback", label: "Feedback", icon: HeartPulse },
];

function SectionTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle?: string }) {
  return <div className="mb-5"><p className="text-[10px] font-bold uppercase tracking-[.2em] text-sky-700">{eyebrow}</p><h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">{title}</h2>{subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}</div>;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<"PATIENT" | "DOCTOR">("PATIENT");
  const [language, setLanguage] = useState<LanguageCode>("en-IN");
  const [tab, setTab] = useState<Tab>("overview");
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reports, setReports] = useState<Report[]>([]);
  const [resources, setResources] = useState<any[]>([]);
  const [resourceAppointment, setResourceAppointment] = useState("");
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [doctorSearch, setDoctorSearch] = useState("");
  const [doctorSearchReason, setDoctorSearchReason] = useState("");
  const [appointmentTime, setAppointmentTime] = useState("");
  const [symptoms, setSymptoms] = useState("");
  const [reportTarget, setReportTarget] = useState("");
  const [diagnosis, setDiagnosis] = useState("");
  const [reportConditions, setReportConditions] = useState("");
  const [medicationName, setMedicationName] = useState("");
  const [medicationDosage, setMedicationDosage] = useState("");
  const [medicationFrequency, setMedicationFrequency] = useState("");
  const [medicationDuration, setMedicationDuration] = useState("");
  const [pharmacyName, setPharmacyName] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [recommendations, setRecommendations] = useState("");
  const [feedbackModule, setFeedbackModule] = useState("VOICE_ASSISTANT");
  const [feedbackText, setFeedbackText] = useState("");
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [sourceLanguage, setSourceLanguage] = useState<LanguageCode>("en-IN");
  const [targetLanguage, setTargetLanguage] = useState<LanguageCode>("kn-IN");
  const [translationText, setTranslationText] = useState("");
  const [translationResult, setTranslationResult] = useState("");
  const [guidanceQuestion, setGuidanceQuestion] = useState("");
  const [guidanceResult, setGuidanceResult] = useState<any>(null);
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [nearby, setNearby] = useState<any[]>([]);
  const [doctorProfile, setDoctorProfile] = useState<any>(null);
  const [doctorSpecialization, setDoctorSpecialization] = useState("General Practitioner");
  const [doctorQualifications, setDoctorQualifications] = useState("");
  const [doctorExperience, setDoctorExperience] = useState(0);
  const [doctorFee, setDoctorFee] = useState(0);

  const loadData = useCallback(async (activeUser: User) => {
    try {
      const doctorRows = await api<Doctor[]>("/doctors");
      setDoctors(doctorRows);
      const apptRows = await api<Appointment[]>("/appointments");
      setAppointments(apptRows);
      if (activeUser.role === "PATIENT") {
        const [reportRows, resourceRows] = await Promise.all([api<Report[]>("/reports"), api<any[]>("/recommendations/mine")]);
        setReports(reportRows);
        setResources(resourceRows);
      } else {
        const profile = await api<any>("/doctors/me");
        setDoctorProfile(profile);
        setDoctorSpecialization(profile.specialization || "General Practitioner");
        setDoctorQualifications(profile.qualifications || "");
        setDoctorExperience(profile.experience_years || 0);
        setDoctorFee(profile.consultation_fee || 0);
        const reportRows = await api<Report[]>("/reports");
        setReports(reportRows);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load your workspace.");
    }
  }, []);

  useEffect(() => {
    const token = localStorage.getItem("nlpulse_token");
    if (!token) return;
    api<User>("/auth/me", { token }).then((activeUser) => {
      setUser(activeUser);
      setLanguage((activeUser.preferred_language as LanguageCode) || "en-IN");
      void loadData(activeUser);
    }).catch(() => localStorage.removeItem("nlpulse_token"));
  }, [loadData]);

  async function authenticate(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setNotice("");
    try {
      const endpoint = authMode === "login" ? "/auth/login" : "/auth/register";
      const payload = authMode === "login" ? { email, password } : { full_name: name, email, password, role, preferred_language: language };
      const response = await api<{ access_token: string; user: User }>(endpoint, { method: "POST", body: JSON.stringify(payload), token: null });
      localStorage.setItem("nlpulse_token", response.access_token);
      setUser(response.user); setNotice("Welcome to NLPulse. Your workspace is ready.");
      await loadData(response.user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Authentication failed."); }
    finally { setBusy(false); }
  }

  function signOut() { localStorage.removeItem("nlpulse_token"); setUser(null); setDoctors([]); setAppointments([]); setReports([]); setTab("overview"); }

  async function recommendDoctor(event: FormEvent) {
    event.preventDefault(); setError(""); setDoctorSearchReason("");
    try {
      const result = await api<any>(`/doctors/recommend?symptom=${encodeURIComponent(doctorSearch)}`);
      setDoctors(result.doctors || []);
      setDoctorSearchReason(`${result.reason} ${result.disclaimer}`);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not recommend a specialty."); }
  }

  async function bookAppointment(event: FormEvent) {
    event.preventDefault(); if (!doctorId || !appointmentTime) return;
    setBusy(true); setError(""); setNotice("");
    try {
      await api("/appointments", { method: "POST", body: JSON.stringify({ doctor_id: doctorId, appointment_time: new Date(appointmentTime).toISOString(), patient_symptoms: symptoms }) });
      setNotice("Consultation request sent. The doctor has up to 36 hours to accept it."); setSymptoms(""); setAppointmentTime("");
      if (user) await loadData(user);
      setTab("appointments");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not book the appointment."); }
    finally { setBusy(false); }
  }

  async function clarifyAppointment(id: string) {
    const corrected = window.prompt("Please clarify your symptoms in more detail (at least 10 characters):");
    if (!corrected || corrected.trim().length < 10) return;
    try {
      await api(`/appointments/${id}/clarify`, { method: "PATCH", body: JSON.stringify({ patient_symptoms: corrected.trim() }) });
      setNotice("Your clarified request has been resubmitted to the doctor.");
      if (user) await loadData(user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not resubmit your clarification."); }
  }

  async function decideAppointment(id: string, action: "accept" | "decline" | "clarification") {
    setError(""); setNotice("");
    try {
      await api(`/appointments/${id}/decision`, { method: "PATCH", body: JSON.stringify({ action }) });
      setNotice(`Appointment ${action === "accept" ? "accepted" : action === "decline" ? "declined" : "returned for clarification"}.`);
      if (user) await loadData(user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not update appointment."); }
  }

  async function saveReport(event: FormEvent) {
    event.preventDefault(); if (!reportTarget) return;
    setBusy(true); setError("");
    try {
      await api("/reports", { method: "POST", body: JSON.stringify({ appointment_id: reportTarget, diagnosis, recommendations, conditions: reportConditions, medications: medicationName.trim() ? [{ name: medicationName, dosage: medicationDosage, frequency: medicationFrequency, duration: medicationDuration }] : [], dosage_instructions: medicationDosage, pharmacy_details: pharmacyName ? { name: pharmacyName } : {}, follow_up: followUp }) });
      setNotice("Draft report saved. Review it aloud before finalizing."); setDiagnosis(""); setRecommendations(""); setReportConditions(""); setMedicationName(""); setMedicationDosage(""); setMedicationFrequency(""); setMedicationDuration(""); setPharmacyName(""); setFollowUp("");
      if (user) await loadData(user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save the report."); }
    finally { setBusy(false); }
  }

  async function confirmReportFinalization(reportId: string) {
    const confirmed = window.confirm("Have you verified every clinical detail, medication, dose, frequency and follow-up instruction? Finalize this report only if it is correct.");
    if (!confirmed) return;
    try {
      await api(`/reports/${reportId}/finalize?doctor_confirmed=true`, { method: "POST" });
      setNotice("Report finalized. The patient can unlock it after verified payment.");
      if (user) await loadData(user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not finalize report."); }
  }

  function finalizeReport(reportId: string) {
    const report = reports.find((item) => item.id === reportId);
    if (!report) return;
    const medicationText = report.medications?.map((item) => `${item.name || "Medication"}, dosage ${item.dosage || "not entered"}, frequency ${item.frequency || "not entered"}, duration ${item.duration || "not entered"}`).join(". ") || "No medications entered";
    const spokenText = `Patient report review. Conditions: ${report.conditions || "Not entered"}. Clinical assessment: ${report.diagnosis || "Not entered"}. Medications: ${medicationText}. Dosage instructions: ${report.dosage_instructions || "Not entered"}. Pharmacy: ${report.pharmacy_details?.name || "Not entered"}. Recommendations: ${report.recommendations || "Not entered"}. Follow-up: ${report.follow_up || "Not entered"}.`;
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      utterance.lang = language;
      utterance.rate = 0.88;
      utterance.onend = () => { void confirmReportFinalization(reportId); };
      utterance.onerror = () => setError("The report could not be read aloud. Check the report manually before using the separate confirmation flow.");
      window.speechSynthesis.speak(utterance);
      setNotice("Reading the complete report aloud. Confirmation will appear after playback finishes.");
    } else {
      setError("Text-to-speech is unavailable. Review the complete report manually before finalizing.");
    }
  }

  async function payForReport(reportId: string) {
    setError(""); setNotice("");
    try {
      const order = await api<any>("/payments/report-order", { method: "POST", body: JSON.stringify({ report_id: reportId }) });
      if (order.already_paid) { setNotice("This report is already unlocked."); if (user) await loadData(user); return; }
      const w = window as any;
      if (!w.Razorpay) {
        const script = document.createElement("script"); script.src = "https://checkout.razorpay.com/v1/checkout.js"; script.async = true;
        await new Promise<void>((resolve, reject) => { script.onload = () => resolve(); script.onerror = () => reject(new Error("Payment checkout could not load")); document.body.appendChild(script); });
      }
      const checkout = new w.Razorpay({ key: order.key_id, amount: order.amount, currency: order.currency, name: "NLPulse", description: "Unlock finalized consultation report", order_id: order.order_id,
        handler: async (response: any) => {
          try { await api("/payments/verify", { method: "POST", body: JSON.stringify({ razorpay_order_id: response.razorpay_order_id, razorpay_payment_id: response.razorpay_payment_id, razorpay_signature: response.razorpay_signature }) });
            setNotice("Payment verified. Your report is unlocked."); if (user) await loadData(user);
          } catch (cause) { setError(cause instanceof Error ? cause.message : "Payment verification failed. Contact support before retrying."); }
        }, theme: { color: "#117fc1" } });
      checkout.open();
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not start payment."); }
  }

  async function saveEducationResource(event: FormEvent) {
    event.preventDefault();
    const appointment = appointments.find((item) => item.id === resourceAppointment);
    if (!appointment) return;
    setError("");
    try {
      await api("/recommendations", { method: "POST", body: JSON.stringify({ patient_id: appointment.patient_id, title: resourceTitle, url: resourceUrl }) });
      setNotice("Educational resource shared with the patient.");
      setResourceTitle(""); setResourceUrl("");
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not share educational resource."); }
  }

  async function saveDoctorProfile(event: FormEvent) {
    event.preventDefault(); setError("");
    try {
      const result = await api<any>("/doctors/me", { method: "PUT", body: JSON.stringify({ specialization: doctorSpecialization, qualifications: doctorQualifications, experience_years: doctorExperience, consultation_fee: doctorFee, availability: doctorProfile?.availability || {} }) });
      setNotice(result.message);
      if (user) await loadData(user);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not save professional profile."); }
  }

  async function submitFeedback(event: FormEvent) {
    event.preventDefault();
    try { await api("/feedback", { method: "POST", body: JSON.stringify({ module: feedbackModule, rating: feedbackRating, feedback: feedbackText }) }); setFeedbackText(""); setNotice("Thank you — your feedback has been submitted."); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Could not submit feedback."); }
  }

  async function locateHospitals() {
    setError(""); setNearby([]);
    if (!navigator.geolocation) { setError("Location services are not supported. Open the map and search manually."); return; }
    navigator.geolocation.getCurrentPosition(async (position) => {
      setLatitude(position.coords.latitude); setLongitude(position.coords.longitude);
      try { const result = await api<any>("/emergency/nearby", { method: "POST", body: JSON.stringify({ latitude: position.coords.latitude, longitude: position.coords.longitude }) }); setNearby(result.places || []); if (!result.configured) setNotice(result.message); }
      catch (cause) { setError(cause instanceof Error ? cause.message : "Nearby lookup failed. Use the direct map link."); }
    }, () => setError("Location permission was not granted. You can still call emergency services or search the map manually."), { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
  }

  async function askGuidance(event: FormEvent) {
    event.preventDefault(); setGuidanceResult(null); setError("");
    try {
      const result = await api<any>("/guidance", { method: "POST", body: JSON.stringify({ question: guidanceQuestion, language }) });
      setGuidanceResult(result);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Healthcare guidance is unavailable."); }
  }

  async function translateText(event: FormEvent) {
    event.preventDefault(); setTranslationResult(""); setError("");
    try { const result = await api<any>("/voice/translate", { method: "POST", body: JSON.stringify({ text: translationText, from_language: sourceLanguage, to_language: targetLanguage }) }); setTranslationResult(result.translated_text); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Translation needs an enabled provider."); }
  }

  const pendingCount = useMemo(() => appointments.filter((item) => item.status === "PENDING").length, [appointments]);
  const verifiedDoctors = useMemo(() => doctors.filter((doctor) => doctor.verification_status === "VERIFIED"), [doctors]);
  const selectedNav = nav.find((item) => item.id === tab);

  if (!user) return <main className="soft-grid flex min-h-screen items-center justify-center px-4 py-10">
    <div className="grid w-full max-w-5xl overflow-hidden rounded-[30px] bg-white shadow-[0_30px_90px_rgba(16,45,76,.12)] lg:grid-cols-[1.05fr_.95fr]">
      <div className="relative hidden min-h-[650px] flex-col justify-between overflow-hidden bg-[#0a2744] p-10 text-white lg:flex">
        <div className="absolute -right-32 top-20 h-96 w-96 rounded-full border border-cyan-200/10" /><div className="absolute -right-20 top-32 h-72 w-72 rounded-full border border-cyan-200/15" />
        <div className="relative z-10 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-cyan-300 text-slate-950"><HeartPulse /></div><div><p className="text-xl font-bold tracking-tight">NLPulse</p><p className="text-[10px] uppercase tracking-[.2em] text-cyan-100/60">Care that listens</p></div></div>
        <div className="relative z-10 max-w-md"><span className="rounded-full border border-cyan-100/20 bg-cyan-50/10 px-3 py-1.5 text-xs text-cyan-100">VOICE-FIRST HEALTHCARE</span><h1 className="mt-6 text-5xl font-semibold leading-[1.08] tracking-tight">Your health.<br /><span className="text-cyan-300">Your language.</span><br />Your voice.</h1><p className="mt-5 text-base leading-7 text-blue-100/70">A simpler way to navigate healthcare, connect with doctors and understand your next step — in the language that feels natural.</p>
          <div className="mt-9 grid grid-cols-3 gap-3">{["6 Indian languages", "Voice-led care", "Patient + doctor"].map((text) => <div key={text} className="rounded-2xl border border-white/10 bg-white/[.06] p-3 text-xs leading-5 text-blue-50/80">{text}</div>)}</div></div>
        <p className="relative z-10 text-xs text-blue-100/35">Healthcare information support · Not a replacement for medical care</p>
      </div>
      <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
        <div className="mb-8 flex items-center gap-3 lg:hidden"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pulse-600 text-white"><HeartPulse /></div><div><p className="font-bold">NLPulse</p><p className="text-[10px] uppercase tracking-[.18em] text-slate-400">Care that listens</p></div></div>
        <p className="text-xs font-bold uppercase tracking-[.2em] text-sky-700">Welcome to NLPulse</p><h2 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">{authMode === "login" ? "Sign in to continue" : "Create your account"}</h2><p className="mt-2 text-sm leading-6 text-slate-500">Access your personal healthcare workspace with a secure account.</p>
        <form onSubmit={authenticate} className="mt-7 space-y-4">
          {authMode === "register" && <><label className="block text-xs font-semibold text-slate-600">Full name<input required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className="field mt-1.5" placeholder="Your name" /></label><label className="block text-xs font-semibold text-slate-600">I am a<select value={role} onChange={(e) => setRole(e.target.value as any)} className="field mt-1.5"><option value="PATIENT">Patient</option><option value="DOCTOR">Doctor (demo registration)</option></select></label><label className="block text-xs font-semibold text-slate-600">Preferred language<select value={language} onChange={(e) => setLanguage(e.target.value as LanguageCode)} className="field mt-1.5">{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label></>}
          <label className="block text-xs font-semibold text-slate-600">Email address<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="field mt-1.5" placeholder="you@example.com" autoComplete="email" /></label>
          <label className="block text-xs font-semibold text-slate-600">Password<input required minLength={authMode === "register" ? 10 : 1} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="field mt-1.5" placeholder={authMode === "register" ? "At least 10 characters" : "Your password"} autoComplete={authMode === "login" ? "current-password" : "new-password"} /></label>
          {error && <p role="alert" className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700">{error}</p>}
          <button disabled={busy} className="btn-primary w-full !py-3.5">{busy ? "Please wait…" : authMode === "login" ? "Sign in" : "Create account"}<ArrowRight size={16} /></button>
        </form>
        <button onClick={() => { setAuthMode(authMode === "login" ? "register" : "login"); setError(""); }} className="mt-5 text-center text-sm text-slate-500 hover:text-sky-700">{authMode === "login" ? "New to NLPulse? Create an account" : "Already registered? Sign in"}</button>
        <p className="mt-7 text-center text-[11px] leading-5 text-slate-400"><ShieldCheck size={13} className="mr-1 inline" />Demo foundation. Do not enter real patient data.</p>
      </div>
    </div>
  </main>;

  return <main className="min-h-screen bg-[#f5f8fc]">
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-pulse-600 text-white shadow-lg shadow-sky-900/10"><HeartPulse size={21} /></div><div><p className="text-lg font-bold tracking-tight text-slate-900">NLPulse</p><p className="text-[9px] font-bold uppercase tracking-[.2em] text-sky-700">Care that listens</p></div></div>
        <div className="hidden items-center gap-2 rounded-full bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600 sm:flex"><span className="pulse-dot h-2 w-2 rounded-full bg-emerald-500" /> {user.role === "PATIENT" ? "Patient workspace" : "Doctor workspace"}</div>
        <div className="flex items-center gap-2"><div className="hidden text-right sm:block"><p className="text-xs font-semibold text-slate-800">{user.full_name}</p><p className="text-[10px] text-slate-400">{user.role.toLowerCase()}</p></div><button onClick={signOut} className="btn-muted !px-3" title="Sign out"><LogOut size={15} /><span className="hidden sm:inline">Sign out</span></button></div>
      </div>
    </header>

    <div className="mx-auto grid max-w-[1440px] gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[230px_1fr] lg:px-8">
      <aside className="lg:sticky lg:top-[82px] lg:h-[calc(100vh-104px)]">
        <div className="card flex gap-2 overflow-x-auto p-2 lg:flex-col lg:overflow-visible">
          {nav.filter((item) => user.role === "PATIENT" || ["overview", "appointments", "reports", "education", "profile", "feedback"].includes(item.id)).map((item) => { const Icon = item.icon; return <button key={item.id} onClick={() => { setTab(item.id); setError(""); }} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${tab === item.id ? "bg-pulse-50 text-pulse-700" : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"}`}><Icon size={16} /><span>{item.label}</span>{tab === item.id && <ChevronRight size={14} className="ml-auto hidden lg:block" />}</button>; })}
        </div>
        <div className="mt-4 hidden rounded-2xl border border-sky-100 bg-sky-50/80 p-4 lg:block"><div className="flex items-center gap-2 text-xs font-bold text-sky-900"><ShieldCheck size={15} /> Care reminder</div><p className="mt-2 text-xs leading-5 text-sky-800/70">NLPulse helps you navigate care. A qualified clinician must make all diagnosis and treatment decisions.</p></div>
      </aside>

      <section className="min-w-0">
        {notice && <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"><span>{notice}</span><button onClick={() => setNotice("")} aria-label="Dismiss"><X size={15} /></button></div>}
        {error && <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700"><span>{error}</span><button onClick={() => setError("")} aria-label="Dismiss"><X size={15} /></button></div>}

        {tab === "overview" && <>
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[.18em] text-sky-700">{user.role === "PATIENT" ? "Your care space" : "Clinical workspace"}</p><h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">Good day, {user.full_name.split(" ")[0]}</h1><p className="mt-1 text-sm text-slate-500">{user.role === "PATIENT" ? "Your healthcare journey, made easier to navigate." : "Your consultations and patient reports in one place."}</p></div><span className="rounded-full border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500">{new Intl.DateTimeFormat("en-IN", { dateStyle: "medium" }).format(new Date())}</span></div>
          {user.role === "PATIENT" ? <div className="space-y-6"><VoiceAssistant initialLanguage={language} onIntent={(intent) => { const mapping: Record<string, Tab> = { EMERGENCY: "emergency", BOOK_APPOINTMENT: "doctors", SHOW_REPORTS: "reports", TRANSLATION: "translation" }; if (mapping[intent]) setTab(mapping[intent]); }} /><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{[{label:"Appointments",value:appointments.length,icon:CalendarClock,tint:"bg-blue-50 text-blue-700",sub:"Your care schedule"},{label:"Available doctors",value:verifiedDoctors.length,icon:Stethoscope,tint:"bg-cyan-50 text-cyan-700",sub:"Verified profiles"},{label:"Reports",value:reports.filter((r) => !r.locked).length,icon:FileText,tint:"bg-violet-50 text-violet-700",sub:"Unlocked reports"},{label:"Voice languages",value:"06",icon:Languages,tint:"bg-emerald-50 text-emerald-700",sub:"Regional language options"}].map((item) => <div key={item.label} className="card p-4"><div className={`flex h-9 w-9 items-center justify-center rounded-xl ${item.tint}`}><item.icon size={17} /></div><p className="mt-3 text-2xl font-semibold text-slate-900">{item.value}</p><p className="text-xs font-semibold text-slate-700">{item.label}</p><p className="mt-1 text-[10px] text-slate-400">{item.sub}</p></div>)}</div><div className="grid gap-4 xl:grid-cols-[1.2fr_.8fr]"><div className="card p-5"><div className="flex items-center justify-between"><h3 className="font-semibold text-slate-900">Upcoming consultations</h3><button onClick={() => setTab("appointments")} className="text-xs font-semibold text-sky-700">View all</button></div>{appointments.filter((item) => ["PENDING", "ACCEPTED"].includes(item.status)).slice(0,3).map((item) => <div key={item.id} className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3"><div><p className="text-sm font-semibold text-slate-800">{doctors.find((d) => d.id === item.doctor_id)?.full_name || "Doctor consultation"}</p><p className="mt-1 text-xs text-slate-400">{new Date(item.appointment_time).toLocaleString()}</p></div><span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-bold text-amber-700">{item.status}</span></div>)}{appointments.length === 0 && <p className="mt-5 text-sm text-slate-400">No appointments yet. Find a doctor to get started.</p>}</div><div className="card bg-gradient-to-br from-[#103e62] to-[#0d2c49] p-5 text-white"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><Hospital size={19} /></div><h3 className="mt-4 text-lg font-semibold">Need urgent help?</h3><p className="mt-1 text-xs leading-5 text-blue-100/70">Find nearby hospitals and open direct calling options. Do not wait for the AI assistant in an emergency.</p><button onClick={() => setTab("emergency")} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-300 px-4 py-2.5 text-xs font-bold text-slate-950">Emergency assistance <ArrowRight size={14} /></button></div></div></div> : <div className="space-y-6"><div className="grid gap-3 sm:grid-cols-3">{[{label:"Pending requests",value:pendingCount,icon:CalendarClock},{label:"Appointments",value:appointments.length,icon:Users},{label:"Reports",value:reports.length,icon:ClipboardList}].map((item) => <div className="card p-4" key={item.label}><item.icon size={18} className="text-sky-700" /><p className="mt-3 text-2xl font-semibold">{item.value}</p><p className="text-xs text-slate-500">{item.label}</p></div>)}</div><div className="card p-5"><h3 className="font-semibold">Appointment requests</h3><p className="mt-1 text-xs text-slate-400">Review symptoms and accept, decline, or request clarification within 24–36 hours.</p>{appointments.filter((item) => item.status === "PENDING").slice(0,4).map((item) => <div className="mt-4 rounded-xl border border-slate-100 p-4" key={item.id}><div className="flex flex-wrap justify-between gap-2"><p className="text-sm font-semibold">Patient request · {new Date(item.appointment_time).toLocaleString()}</p><span className="text-[10px] font-bold text-amber-700">PENDING</span></div><p className="mt-2 text-sm text-slate-600">{item.patient_symptoms}</p><div className="mt-3 flex flex-wrap gap-2"><button className="btn-primary" onClick={() => decideAppointment(item.id,"accept")}>Accept</button><button className="btn-muted" onClick={() => decideAppointment(item.id,"clarification")}>Request clarification</button><button className="btn-muted" onClick={() => decideAppointment(item.id,"decline")}>Decline</button></div></div>)}{pendingCount === 0 && <p className="mt-5 text-sm text-slate-400">No pending appointment requests.</p>}</div></div>}
        </>}

        {tab === "appointments" && <><SectionTitle eyebrow="Care schedule" title="Appointments" subtitle="Track consultation requests and scheduled visits." />{user.role === "PATIENT" && <button onClick={() => setTab("doctors")} className="btn-primary mb-4">Find a doctor <ArrowRight size={15} /></button>}<div className="space-y-3">{appointments.map((item) => <div key={item.id} className="card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-semibold text-slate-900">{user.role === "PATIENT" ? doctors.find((d) => d.id === item.doctor_id)?.full_name || "Doctor" : "Patient consultation"}</p><p className="mt-1 text-xs text-slate-500">{new Date(item.appointment_time).toLocaleString()}</p></div><span className="rounded-full bg-slate-100 px-3 py-1 text-[10px] font-bold text-slate-600">{item.status}</span></div><p className="mt-3 text-sm text-slate-600">{item.patient_symptoms}</p>{item.acceptance_deadline && <p className="mt-2 text-[11px] text-slate-400">Doctor response deadline: {new Date(item.acceptance_deadline).toLocaleString()}</p>}{user.role === "PATIENT" && ["NEEDS_CLARIFICATION", "EXPIRED"].includes(item.status) && <button onClick={() => clarifyAppointment(item.id)} className="btn-primary mt-3">Clarify & resubmit</button>}{user.role === "DOCTOR" && item.status === "PENDING" && <div className="mt-3 flex flex-wrap gap-2"><button onClick={() => decideAppointment(item.id,"accept")} className="btn-primary">Accept</button><button onClick={() => decideAppointment(item.id,"clarification")} className="btn-muted">Clarify</button><button onClick={() => decideAppointment(item.id,"decline")} className="btn-muted">Decline</button></div>}{user.role === "DOCTOR" && item.status === "ACCEPTED" && <button onClick={() => { setReportTarget(item.id); setTab("reports"); }} className="btn-primary mt-3">Prepare patient report</button>}</div>)}{appointments.length === 0 && <div className="card p-8 text-center text-sm text-slate-400">No appointments found.</div>}</div></>}

        {tab === "doctors" && user.role === "PATIENT" && <><SectionTitle eyebrow="Find care" title="Discover doctors" subtitle="Compare specialization, qualifications, experience and consultation fees." /><div className="grid gap-4 xl:grid-cols-[1fr_340px]"><div className="space-y-3"><form onSubmit={recommendDoctor} className="card flex flex-col gap-2 p-4 sm:flex-row"><input minLength={3} required value={doctorSearch} onChange={(e) => setDoctorSearch(e.target.value)} className="field flex-1" placeholder="Describe your concern for a broad specialty suggestion…" /><button className="btn-primary">Suggest specialty</button></form>{doctorSearchReason && <p className="rounded-xl bg-sky-50 p-3 text-xs leading-5 text-sky-800">{doctorSearchReason}</p>}{doctors.map((doctor) => <div key={doctor.id} className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-center"><div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sky-50 text-sky-700"><Stethoscope size={22} /></div><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{doctor.full_name}</h3><span className={`rounded-full px-2 py-1 text-[9px] font-bold ${doctor.verification_status === "VERIFIED" ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"}`}>{doctor.verification_status}</span></div><p className="mt-1 text-xs text-sky-700">{doctor.specialization}</p><p className="mt-1 text-xs text-slate-500">{doctor.qualifications || "Qualifications awaiting profile update"} · {doctor.experience_years} years experience</p><p className="mt-1 text-xs text-slate-400">★ {doctor.rating.toFixed(1)} · ₹{doctor.consultation_fee}</p></div><button disabled={doctor.verification_status !== "VERIFIED"} onClick={() => setDoctorId(doctor.id)} className={`rounded-xl px-3 py-2 text-xs font-bold ${doctorId === doctor.id ? "bg-sky-100 text-sky-800" : "bg-slate-100 text-slate-600"}`}>{doctor.verification_status === "VERIFIED" ? doctorId === doctor.id ? "Selected" : "Choose" : "Not bookable"}</button></div>)}{doctors.length === 0 && <div className="card p-8 text-center text-sm text-slate-400">No doctor profiles available yet.</div>}</div><form onSubmit={bookAppointment} className="card h-fit p-5"><h3 className="font-semibold">Request consultation</h3><p className="mt-1 text-xs leading-5 text-slate-400">The doctor must accept your request before the consultation is confirmed.</p><label className="mt-4 block text-xs font-semibold text-slate-600">Selected doctor<select required value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="field mt-1.5"><option value="">Choose a verified doctor</option>{verifiedDoctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.full_name} · {doctor.specialization}</option>)}</select></label><label className="mt-3 block text-xs font-semibold text-slate-600">Preferred date and time<input required type="datetime-local" value={appointmentTime} onChange={(e) => setAppointmentTime(e.target.value)} className="field mt-1.5" /></label><label className="mt-3 block text-xs font-semibold text-slate-600">Describe your concern<textarea required minLength={5} rows={4} value={symptoms} onChange={(e) => setSymptoms(e.target.value)} className="field mt-1.5" placeholder="Symptoms, when they started, and what you want the doctor to know…" /></label><button disabled={busy || !verifiedDoctors.length} className="btn-primary mt-4 w-full">Send request <ArrowRight size={14} /></button>{!verifiedDoctors.length && <p className="mt-3 text-[11px] leading-5 text-amber-700">No doctor has been marked VERIFIED yet. For a demo, an administrator must verify a doctor's qualifications in the database first.</p>}</form></div></>}

        {tab === "reports" && <><SectionTitle eyebrow="Clinical records" title="Medical reports" subtitle={user.role === "PATIENT" ? "Only finalized reports with verified payment are available to open." : "Create a clinician-authored report, review it aloud, then approve it."} />{user.role === "DOCTOR" && <div className="card mb-5 p-5"><h3 className="font-semibold">Prepare a report</h3><form onSubmit={saveReport} className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Accepted appointment<select required value={reportTarget} onChange={(e) => { setReportTarget(e.target.value); const selected = appointments.find((item) => item.id === e.target.value); setReportConditions(selected?.patient_symptoms || ""); }} className="field mt-1.5"><option value="">Choose an accepted appointment</option>{appointments.filter((item) => item.status === "ACCEPTED").map((item) => <option key={item.id} value={item.id}>{item.patient_symptoms.slice(0,70)} · {item.id.slice(0,8)}</option>)}</select></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Medical conditions / clinical context<textarea rows={2} value={reportConditions} onChange={(e) => setReportConditions(e.target.value)} className="field mt-1.5" placeholder="Clinician-entered relevant conditions" /></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Clinician assessment / diagnosis<textarea required minLength={3} rows={3} value={diagnosis} onChange={(e) => setDiagnosis(e.target.value)} className="field mt-1.5" placeholder="Enter your own clinical assessment. AI must not fill this field." /></label><div className="sm:col-span-2 rounded-xl bg-slate-50 p-3"><p className="mb-3 text-xs font-bold text-slate-700">Prescription details (doctor-entered)</p><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Medication name<input value={medicationName} onChange={(e) => setMedicationName(e.target.value)} className="field mt-1.5" placeholder="Medicine name" /></label><label className="text-xs font-semibold text-slate-600">Dosage<input value={medicationDosage} onChange={(e) => setMedicationDosage(e.target.value)} className="field mt-1.5" placeholder="As prescribed by doctor" /></label><label className="text-xs font-semibold text-slate-600">Frequency<input value={medicationFrequency} onChange={(e) => setMedicationFrequency(e.target.value)} className="field mt-1.5" placeholder="Clinician-entered" /></label><label className="text-xs font-semibold text-slate-600">Duration<input value={medicationDuration} onChange={(e) => setMedicationDuration(e.target.value)} className="field mt-1.5" placeholder="Clinician-entered" /></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Pharmacy details<input value={pharmacyName} onChange={(e) => setPharmacyName(e.target.value)} className="field mt-1.5" placeholder="Pharmacy name / contact" /></label></div></div><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Recommendations<textarea rows={2} value={recommendations} onChange={(e) => setRecommendations(e.target.value)} className="field mt-1.5" placeholder="Clinician-authored advice" /></label><label className="text-xs font-semibold text-slate-600 sm:col-span-2">Follow-up recommendations<textarea rows={2} value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="field mt-1.5" placeholder="Clinician-entered follow-up plan" /></label><button disabled={busy} className="btn-primary sm:col-span-2">Save draft report</button></form></div>}
          <div className="space-y-3">{reports.map((report) => <div className="card p-4" key={report.id}><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="font-semibold">Consultation report · {report.id.slice(0,8)}</p><p className="mt-1 text-xs text-slate-400">Status: {report.report_status}</p></div>{report.locked ? <span className="rounded-full bg-amber-50 px-3 py-1 text-[10px] font-bold text-amber-700">LOCKED</span> : <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-bold text-emerald-700">ACCESSIBLE</span>}</div>{user.role === "PATIENT" && report.locked && <><p className="mt-3 text-sm text-slate-500">{report.message}</p><button disabled={report.report_status !== "FINALIZED"} onClick={() => payForReport(report.id)} className="btn-primary mt-3"><WalletCards size={15} /> Pay to unlock report</button></>}{user.role === "PATIENT" && !report.locked && <div className="mt-3 rounded-xl bg-slate-50 p-3 text-sm"><p><b>Assessment:</b> {report.diagnosis}</p><p className="mt-2"><b>Recommendations:</b> {report.recommendations}</p></div>}{user.role === "DOCTOR" && report.report_status === "DRAFT" && <button onClick={() => finalizeReport(report.id)} className="btn-primary mt-3">Read aloud & finalize</button>}</div>)}{reports.length === 0 && <div className="card p-8 text-center text-sm text-slate-400">No reports available.</div>}</div></>}

        {tab === "emergency" && user.role === "PATIENT" && <><SectionTitle eyebrow="Urgent assistance" title="Emergency support" subtitle="Quick access to emergency numbers, location and nearby hospitals." /><div className="grid gap-4 lg:grid-cols-[.85fr_1.15fr]"><div className="rounded-[22px] bg-rose-700 p-6 text-white"><div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15"><Hospital size={22} /></div><h3 className="mt-5 text-2xl font-semibold">Need immediate help?</h3><p className="mt-2 text-sm leading-6 text-rose-100/80">If someone's life or safety is at risk, call emergency services now. Do not wait for location lookup or AI processing.</p><a href="tel:112" className="mt-5 inline-flex rounded-xl bg-white px-5 py-3 text-sm font-bold text-rose-800">Call 112 · India</a><p className="mt-3 text-[10px] text-rose-100/60">112 is India's integrated emergency response number. Confirm local availability for your area.</p></div><div className="card p-5"><h3 className="font-semibold">Nearby hospitals</h3><p className="mt-1 text-xs text-slate-400">Share your approximate location to search nearby facilities.</p><button onClick={locateHospitals} className="btn-primary mt-4"><MapPin size={15} /> Use my location</button>{latitude !== null && longitude !== null && <a className="ml-2 inline-flex text-xs font-semibold text-sky-700" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/hospitals/@${latitude},${longitude},14z`}>Open map <ArrowRight size={12} /></a>}{nearby.map((place, index) => <div key={index} className="mt-3 rounded-xl border border-slate-100 p-3"><p className="text-sm font-semibold">{place.displayName?.text || "Hospital"}</p><p className="mt-1 text-xs text-slate-500">{place.formattedAddress}</p>{place.nationalPhoneNumber && <a className="mt-2 inline-block text-xs font-semibold text-sky-700" href={`tel:${place.nationalPhoneNumber}`}>Call {place.nationalPhoneNumber}</a>}{place.googleMapsUri && <a className="ml-3 text-xs text-sky-700" href={place.googleMapsUri} target="_blank" rel="noreferrer">Directions</a>}</div>)}{nearby.length === 0 && <p className="mt-5 text-xs text-slate-400">Nearby search results will appear here. If the Maps integration is not configured, a direct Google Maps search link will be shown.</p>}</div></div></>}

        {tab === "ai-guidance" && user.role === "PATIENT" && <><SectionTitle eyebrow="Health education" title="AI healthcare guidance" subtitle="Get general health information and organize questions for a clinician — not a diagnosis or prescription." /><div className="card max-w-3xl p-5"><form onSubmit={askGuidance}><label className="block text-xs font-semibold text-slate-600">What would you like to understand?<textarea required minLength={3} maxLength={4000} rows={4} value={guidanceQuestion} onChange={(e) => setGuidanceQuestion(e.target.value)} className="field mt-1.5" placeholder="Describe a health topic or symptom. Avoid including identifying details…" /></label><button className="btn-primary mt-3">Get safe guidance <ArrowRight size={14} /></button></form>{guidanceResult && <div className="mt-5 rounded-2xl bg-sky-50 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold uppercase tracking-wider text-sky-800">NLPulse health information</p><span className={`rounded-full px-2 py-1 text-[10px] font-bold ${guidanceResult.urgency === "URGENT" ? "bg-rose-100 text-rose-700" : "bg-emerald-100 text-emerald-700"}`}>{guidanceResult.urgency}</span></div><p className="mt-3 text-sm leading-7 text-slate-800">{guidanceResult.translated_answer || guidanceResult.answer}</p>{guidanceResult.clarifying_questions?.length > 0 && <div className="mt-4"><p className="text-xs font-semibold text-slate-700">Questions to clarify with a clinician</p><ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-slate-600">{guidanceResult.clarifying_questions.map((question: string) => <li key={question}>{question}</li>)}</ul></div>}<p className="mt-4 border-t border-sky-100 pt-3 text-[11px] leading-5 text-slate-500">{guidanceResult.disclaimer}</p><button onClick={() => { const text = guidanceResult.translated_answer || guidanceResult.answer; const utterance = new SpeechSynthesisUtterance(text); utterance.lang = language; window.speechSynthesis.speak(utterance); }} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-sky-700"><Languages size={14} /> Read aloud</button></div>}<p className="mt-4 text-[11px] leading-5 text-slate-400">This hackathon build uses a curated safety-first response layer rather than a live medical LLM. AI must never independently diagnose or prescribe.</p></div></>}

        {tab === "translation" && user.role === "PATIENT" && <><SectionTitle eyebrow="Language bridge" title="Live doctor–patient translation" subtitle="Translate a sentence for a face-to-face conversation. Confirm important clinical terms with the other speaker." /><div className="card max-w-3xl p-5"><div className="grid gap-3 sm:grid-cols-2"><label className="text-xs font-semibold text-slate-600">Speaker language<select className="field mt-1.5" value={sourceLanguage} onChange={(e) => setSourceLanguage(e.target.value as LanguageCode)}>{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label><label className="text-xs font-semibold text-slate-600">Translate to<select className="field mt-1.5" value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value as LanguageCode)}>{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label></div><form onSubmit={translateText} className="mt-4"><label className="text-xs font-semibold text-slate-600">Conversation text<textarea required rows={4} value={translationText} onChange={(e) => setTranslationText(e.target.value)} className="field mt-1.5" placeholder="Type the sentence or use the voice assistant to capture it…" /></label><button className="btn-primary mt-3">Translate conversation <Languages size={15} /></button></form>{translationResult && <div className="mt-4 rounded-xl bg-sky-50 p-4"><p className="text-[10px] font-bold uppercase tracking-wider text-sky-700">Translation</p><p className="mt-2 text-base leading-7 text-slate-800">{translationResult}</p><button onClick={() => { const utterance = new SpeechSynthesisUtterance(translationResult); utterance.lang = targetLanguage; window.speechSynthesis.speak(utterance); }} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-sky-700"><Volume2Icon /> Play audio</button></div>}<p className="mt-4 text-[11px] leading-5 text-slate-400">This MVP translation screen requires the Azure Translator integration. It is not fully offline and does not yet provide simultaneous two-speaker streaming, interruption handling or transcript persistence.</p></div></>}

        {tab === "education" && <><SectionTitle eyebrow="Patient learning" title="Educational resources" subtitle={user.role === "PATIENT" ? "Doctor-recommended videos and trusted learning links for your care." : "Share clinician-reviewed videos and educational resources with an individual patient."} />{user.role === "DOCTOR" ? <div className="card max-w-2xl p-5"><form onSubmit={saveEducationResource} className="space-y-3"><label className="block text-xs font-semibold text-slate-600">Patient from an accepted appointment<select required value={resourceAppointment} onChange={(e) => setResourceAppointment(e.target.value)} className="field mt-1.5"><option value="">Choose appointment</option>{appointments.filter((item) => ["ACCEPTED", "COMPLETED"].includes(item.status)).map((item) => <option key={item.id} value={item.id}>Patient · {item.patient_id.slice(0,8)} · {item.status}</option>)}</select></label><label className="block text-xs font-semibold text-slate-600">Resource title<input required minLength={3} value={resourceTitle} onChange={(e) => setResourceTitle(e.target.value)} className="field mt-1.5" placeholder="e.g. Understanding blood pressure" /></label><label className="block text-xs font-semibold text-slate-600">HTTPS YouTube / approved hospital link<input required type="url" value={resourceUrl} onChange={(e) => setResourceUrl(e.target.value)} className="field mt-1.5" placeholder="https://www.youtube.com/watch?v=..." /></label><button className="btn-primary">Share with patient <ArrowRight size={14} /></button></form><p className="mt-4 text-[11px] leading-5 text-slate-400">Only share resources you have reviewed for accuracy, relevance, accessibility and suitability for the individual patient. The API restricts domains to its approved allowlist.</p></div> : <div className="space-y-3">{resources.map((resource) => <div key={resource.id} className="card flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold">{resource.title}</p><p className="mt-1 text-xs text-slate-400">{resource.verified ? "Clinician recommended" : "Awaiting review"}</p></div><a href={resource.url} target="_blank" rel="noreferrer" className="btn-muted">Open resource <ArrowRight size={13} /></a></div>)}{resources.length === 0 && <div className="card p-8 text-center text-sm text-slate-400">No educational resources have been shared with you yet.</div>}</div>}</>}

        {tab === "profile" && <><SectionTitle eyebrow="Account settings" title="My profile" subtitle="Your account identity and language preferences." /><div className="card max-w-2xl p-5"><div className="flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700"><UserRound size={22} /></div><div><h3 className="font-semibold">{user.full_name}</h3><p className="text-xs text-slate-400">{user.email} · {user.role}</p></div></div>{user.role === "DOCTOR" ? <><div className="mt-5 rounded-xl bg-slate-50 p-4"><p className="text-xs font-semibold">Professional verification status</p><p className="mt-1 text-sm text-amber-700">{doctorProfile?.verification_status || "PENDING"}</p><p className="mt-1 text-xs leading-5 text-slate-400">A platform administrator must verify your identity, registration and qualifications before patients can book consultations. Profile edits never grant verification.</p></div><form onSubmit={saveDoctorProfile} className="mt-5 space-y-3"><label className="block text-xs font-semibold text-slate-600">Specialization<input required value={doctorSpecialization} onChange={(e) => setDoctorSpecialization(e.target.value)} className="field mt-1.5" /></label><label className="block text-xs font-semibold text-slate-600">Qualifications and degrees<textarea rows={3} value={doctorQualifications} onChange={(e) => setDoctorQualifications(e.target.value)} className="field mt-1.5" placeholder="List qualifications and registration details" /></label><div className="grid gap-3 sm:grid-cols-2"><label className="block text-xs font-semibold text-slate-600">Years of experience<input type="number" min={0} max={70} value={doctorExperience} onChange={(e) => setDoctorExperience(Number(e.target.value))} className="field mt-1.5" /></label><label className="block text-xs font-semibold text-slate-600">Consultation fee (INR)<input type="number" min={0} max={100000} value={doctorFee} onChange={(e) => setDoctorFee(Number(e.target.value))} className="field mt-1.5" /></label></div><button className="btn-primary">Save professional profile</button></form></> : <><label className="mt-5 block text-xs font-semibold text-slate-600">Preferred language<select className="field mt-1.5" value={language} onChange={(e) => setLanguage(e.target.value as LanguageCode)}>{LANGUAGES.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label><p className="mt-3 text-[11px] text-slate-400">Language selection applies to the voice assistant in this session. Account language persistence can be added through a profile update endpoint.</p></>}</div></>}

        {tab === "feedback" && <><SectionTitle eyebrow="Help us improve" title="Ratings & feedback" subtitle="Share feedback on your experience in any NLPulse module." /><form onSubmit={submitFeedback} className="card max-w-xl p-5"><label className="block text-xs font-semibold text-slate-600">Module<select value={feedbackModule} onChange={(e) => setFeedbackModule(e.target.value)} className="field mt-1.5"><option value="VOICE_ASSISTANT">Voice assistant</option><option value="EMERGENCY">Emergency assistance</option><option value="CONSULTATION">Scheduled consultation</option><option value="AI_GUIDANCE">AI healthcare guidance</option><option value="TRANSLATION">Live translation</option><option value="DOCTOR_DASHBOARD">Doctor dashboard</option></select></label><div className="mt-4"><p className="text-xs font-semibold text-slate-600">Your rating</p><div className="mt-2 flex gap-2">{[1,2,3,4,5].map((rating) => <button type="button" key={rating} onClick={() => setFeedbackRating(rating)} className={`h-10 w-10 rounded-xl text-sm font-bold ${rating <= feedbackRating ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-400"}`}>{rating}</button>)}</div></div><label className="mt-4 block text-xs font-semibold text-slate-600">Feedback<textarea rows={4} value={feedbackText} onChange={(e) => setFeedbackText(e.target.value)} className="field mt-1.5" placeholder="What worked well? What could be improved?" /></label><button className="btn-primary mt-4">Submit feedback <ArrowRight size={14} /></button></form></>}

      </section>
    </div>
    <footer className="mx-auto max-w-[1440px] px-4 pb-8 text-center text-[10px] leading-5 text-slate-400 sm:px-6 lg:px-8">NLPulse is a demonstration platform, not a medical device. AI-generated information is not a diagnosis or prescription. In an emergency, call local emergency services.</footer>
  </main>;
}

function Volume2Icon() { return <Languages size={14} />; }
