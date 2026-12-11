import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./components/AuthProvider.tsx";
import Layout from "./components/Layout.tsx";
import { supabaseConfigured } from "./lib/supabase.ts";
import Login from "./pages/Login.tsx";
import MeetingList from "./pages/MeetingList.tsx";
import MeetingForm from "./pages/MeetingForm.tsx";
import MeetingDetail from "./pages/MeetingDetail.tsx";
import PrintReport from "./pages/PrintReport.tsx";
import StandardizeTool from "./pages/StandardizeTool.tsx";

export default function App() {
  const { session, loading } = useAuth();

  if (!supabaseConfigured) {
    return (
      <div className="mx-auto mt-20 max-w-lg rounded-lg border border-amber-300 bg-amber-50 p-6 text-sm">
        <h1 className="mb-2 text-lg font-semibold">Konfigurasi belum lengkap</h1>
        <p>
          Atur environment variable <code>VITE_SUPABASE_URL</code> dan <code>VITE_SUPABASE_ANON_KEY</code> di Netlify (atau
          file <code>.env</code> saat pengembangan), lalu deploy ulang.
        </p>
      </div>
    );
  }
  if (loading) return <p className="p-8 text-center text-slate-500">Memuat…</p>;
  if (!session) {
    return (
      <Routes>
        <Route path="*" element={<Login />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/rapat/:id/cetak" element={<PrintReport />} />
      <Route element={<Layout />}>
        <Route index element={<MeetingList />} />
        <Route path="/rapat/baru" element={<MeetingForm />} />
        <Route path="/rapat/:id" element={<MeetingDetail />} />
        <Route path="/rapat/:id/ubah" element={<MeetingForm />} />
        <Route path="/standarisasi" element={<StandardizeTool />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}
