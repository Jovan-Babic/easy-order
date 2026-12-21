import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { AppState } from "react-native";
import { storage } from "@/src/utils/storage";
import { api, isSharedRep, setAuthToken, setBlockedHandler, setPasswordChangeRequiredHandler, setUnauthorizedHandler, User } from "@/src/api";

type AuthStatus = "loading" | "authenticated" | "unauthenticated";

type AuthContextType = {
  user: User | null;
  status: AuthStatus;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  // A sales rep who works for several clients: true while they have to pick one (after sign-in and on every app
  // start, unless they chose "remember until the end of the day").
  clientChoiceNeeded: boolean;
  chooseClient: (clientId: string, remember: boolean) => Promise<void>;
  // Switch without the choice screen (the combined visit list opening an order for another client).
  switchClient: (clientId: string) => Promise<void>;
  askClient: () => void;
};

const AuthContext = createContext<AuthContextType>({
  user: null,
  status: "loading",
  login: async () => {
    throw new Error("AuthProvider not mounted");
  },
  logout: async () => {},
  changePassword: async () => {
    throw new Error("AuthProvider not mounted");
  },
  clientChoiceNeeded: false,
  chooseClient: async () => {},
  switchClient: async () => {},
  askClient: () => {},
});

const TOKEN_KEY = "easyorder_auth_token";
// "user_id|client_id|day": "remember until the end of the day" on the client choice screen.
const CLIENT_CHOICE_KEY = "easyorder_client_choice";
const localDay = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const [clientChoiceNeeded, setClientChoiceNeeded] = useState(false);

  const clearSession = useCallback(async () => {
    setAuthToken(null);
    await storage.secureRemove(TOKEN_KEY);
    setUser(null);
    setClientChoiceNeeded(false);
    setStatus("unauthenticated");
  }, []);

  const storeToken = useCallback(async (token: string) => {
    setAuthToken(token);
    await storage.secureSet(TOKEN_KEY, token);
  }, []);

  const switchClient = useCallback(async (clientId: string) => {
    const res = await api.switchClient(clientId);
    await storeToken(res.access_token);
    setUser(res.user);
  }, [storeToken]);

  // After sign-in / cold start: a shared rep picks the client, unless they asked to be remembered for today.
  const settleClient = useCallback(async (u: User): Promise<User> => {
    if (!isSharedRep(u)) {
      setClientChoiceNeeded(false);
      return u;
    }
    const [recUser, recClient, recDay] = ((await storage.getItem<string>(CLIENT_CHOICE_KEY, "")) ?? "").split("|");
    const rec = { user_id: recUser, client_id: recClient, day: recDay };
    const ok = rec.user_id === u.id && rec.day === localDay() && u.clients?.some((c) => c.id === rec.client_id && c.available);
    if (!ok) {
      setClientChoiceNeeded(true);
      return u;
    }
    if (u.client_id !== rec.client_id) {
      try {
        const res = await api.switchClient(rec.client_id);
        await storeToken(res.access_token);
        setClientChoiceNeeded(false);
        return res.user;
      } catch {
        setClientChoiceNeeded(true);
        return u;
      }
    }
    setClientChoiceNeeded(false);
    return u;
  }, [storeToken]);

  const chooseClient = useCallback(async (clientId: string, remember: boolean) => {
    await switchClient(clientId);
    if (user && remember) {
      await storage.setItem<string>(CLIENT_CHOICE_KEY, `${user.id}|${clientId}|${localDay()}`);
    } else {
      await storage.removeItem(CLIENT_CHOICE_KEY);
    }
    setClientChoiceNeeded(false);
  }, [switchClient, user]);

  const askClient = useCallback(() => {
    storage.removeItem(CLIENT_CHOICE_KEY).catch(() => {});
    setClientChoiceNeeded(true);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearSession();
    });
    // e.g. an admin set a new password for this user while they were logged
    // in with a still-valid session: flip the flag so RouteGuard shows the
    // change-password screen.
    setPasswordChangeRequiredHandler(() => {
      setUser((current) => (current ? { ...current, must_change_password: true } : current));
    });
    // The client got blocked (calendar billing): re-read /auth/me so RouteGuard shows the blocked screen.
    setBlockedHandler(() => {
      api.me().then(setUser).catch(() => {});
    });
    return () => {
      setUnauthorizedHandler(null);
      setPasswordChangeRequiredHandler(null);
      setBlockedHandler(null);
    };
  }, [clearSession]);

  useEffect(() => {
    (async () => {
      const token = await storage.secureGet<string>(TOKEN_KEY, "");
      if (!token) {
        setStatus("unauthenticated");
        return;
      }
      setAuthToken(token);
      try {
        // Re-derive the user from the server on every cold start rather than
        // persisting it - the account may have been deactivated, had its
        // role changed, or its password reset since the token was stored.
        const me = await settleClient(await api.me());
        setUser(me);
        setStatus("authenticated");
      } catch {
        await clearSession();
      }
    })();
  }, [clearSession, settleClient]);

  // A session can stay open for days: when the app comes back to the
  // foreground, re-read the user so the subscription banner and the modules
  // are current (a lock shows up as the usual 401 -> logged out).
  useEffect(() => {
    if (status !== "authenticated") return;
    const sub = AppState.addEventListener("change", async (state) => {
      if (state !== "active") return;
      try {
        setUser(await api.me());
      } catch {
        // offline or a transient error: keep what we have (a 401 logs out via the handler)
      }
    });
    return () => sub.remove();
  }, [status]);

  const login = useCallback(async (email: string, password: string) => {
    const res = await api.login(email, password);
    await storeToken(res.access_token);
    const u = await settleClient(res.user);
    setUser(u);
    setStatus("authenticated");
    return u;
  }, [storeToken, settleClient]);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } catch {
      // stateless JWT - nothing server-side to worry about if this fails
    }
    await clearSession();
  }, [clearSession]);

  const changePassword = useCallback(async (currentPassword: string, newPassword: string) => {
    const res = await api.changePassword(currentPassword, newPassword);
    // The backend invalidates the old token on a password change and returns
    // a fresh one - store it or the next request would log the user out.
    await storeToken(res.access_token);
    setUser(res.user);
  }, [storeToken]);

  return (
    <AuthContext.Provider value={{ user, status, login, logout, changePassword, clientChoiceNeeded, chooseClient, switchClient, askClient }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
