import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "../lib/supabase.ts";
import type { Profile } from "../lib/types.ts";

interface AuthState {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  canWrite: boolean;
}

const AuthContext = createContext<AuthState>({ session: null, profile: null, loading: true, canWrite: false });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const uid = session?.user.id;
    if (!uid) {
      setProfile(null);
      return;
    }
    supabase
      .from("profiles")
      .select("id, full_name, position, role")
      .eq("id", uid)
      .single()
      .then(({ data }) => setProfile(data as Profile | null));
  }, [session?.user.id]);

  const canWrite = profile?.role === "admin" || profile?.role === "notulis";
  return <AuthContext.Provider value={{ session, profile, loading, canWrite }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
