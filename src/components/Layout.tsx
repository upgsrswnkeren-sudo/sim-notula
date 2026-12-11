import { Link, Outlet } from "react-router-dom";
import { supabase } from "../lib/supabase.ts";
import { useAuth } from "./AuthProvider.tsx";

export default function Layout() {
  const { session, profile } = useAuth();
  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white print:hidden">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold text-blue-800">
            SIM Notula
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/" className="hover:underline">Daftar Rapat</Link>
            <Link to="/standarisasi" className="hover:underline">Standarisasi Bahasa</Link>
            {session && (
              <span className="text-slate-500">
                {profile?.full_name ?? session.user.email} · {profile?.role ?? "…"}
              </span>
            )}
            <button className="text-red-600 hover:underline" onClick={() => supabase.auth.signOut()}>
              Keluar
            </button>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  );
}
