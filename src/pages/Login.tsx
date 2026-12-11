import { useState, type FormEvent } from "react";
import { supabase } from "../lib/supabase.ts";
import { Button, ErrorText, Field, Input } from "../components/ui.tsx";

export default function Login() {
  const [mode, setMode] = useState<"masuk" | "daftar">("masuk");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    setInfo("");
    setBusy(true);
    if (mode === "masuk") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setError("Email atau kata sandi salah.");
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      if (error) setError(error.message);
      else setInfo("Pendaftaran berhasil. Periksa email Anda untuk konfirmasi, lalu masuk.");
    }
    setBusy(false);
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-lg border border-slate-200 bg-white p-6 shadow">
        <div>
          <h1 className="text-xl font-bold text-blue-800">SIM Notula</h1>
          <p className="text-sm text-slate-500">Sistem Informasi Dokumentasi Kegiatan Rapat</p>
        </div>
        {mode === "daftar" && (
          <Field label="Nama lengkap">
            <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </Field>
        )}
        <Field label="Email">
          <Input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </Field>
        <Field label="Kata sandi">
          <Input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <ErrorText>{error}</ErrorText>
        {info && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{info}</p>}
        <Button type="submit" disabled={busy} className="w-full justify-center">
          {mode === "masuk" ? "Masuk" : "Daftar"}
        </Button>
        <button
          type="button"
          className="w-full text-center text-sm text-blue-700 hover:underline"
          onClick={() => setMode(mode === "masuk" ? "daftar" : "masuk")}
        >
          {mode === "masuk" ? "Belum punya akun? Daftar" : "Sudah punya akun? Masuk"}
        </button>
      </form>
    </div>
  );
}
