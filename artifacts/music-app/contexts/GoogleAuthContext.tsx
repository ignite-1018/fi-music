import AsyncStorage from "@react-native-async-storage/async-storage";
import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";

WebBrowser.maybeCompleteAuthSession();

const STORAGE_KEY = "@google_auth";

export interface GoogleUser {
  id: string;
  name: string;
  email: string;
  picture: string;
}

interface GoogleAuthContextType {
  user: GoogleUser | null;
  accessToken: string | null;
  isLoading: boolean;
  isSigningIn: boolean;
  signIn: () => Promise<void>;
  signOut: () => Promise<void>;
  ytFetch: <T>(path: string) => Promise<T>;
}

const GoogleAuthContext = createContext<GoogleAuthContextType | null>(null);

const CLIENT_ID = process.env["EXPO_PUBLIC_GOOGLE_CLIENT_ID"] ?? "";

const DISCOVERY: AuthSession.DiscoveryDocument = {
  authorizationEndpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  tokenEndpoint: "https://oauth2.googleapis.com/token",
  revocationEndpoint: "https://oauth2.googleapis.com/revoke",
};

const SCOPES = [
  "https://www.googleapis.com/auth/youtube.readonly",
  "https://www.googleapis.com/auth/userinfo.profile",
  "https://www.googleapis.com/auth/userinfo.email",
  "openid",
];

export function GoogleAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<GoogleUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const redirectUri = AuthSession.makeRedirectUri({ useProxy: false });

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: CLIENT_ID || "placeholder",
      scopes: SCOPES,
      responseType: AuthSession.ResponseType.Token,
      redirectUri,
      usePKCE: false,
    },
    DISCOVERY
  );

  // Restore saved session on mount
  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const stored = JSON.parse(raw) as { user: GoogleUser; token: string };
        setUser(stored.user);
        setAccessToken(stored.token);
      })
      .catch(() => null)
      .finally(() => setIsLoading(false));
  }, []);

  // Handle OAuth response
  useEffect(() => {
    if (!response) return;
    if (response.type === "cancel" || response.type === "dismiss") {
      setIsSigningIn(false);
      return;
    }
    if (response.type === "error") {
      setIsSigningIn(false);
      return;
    }
    if (response.type !== "success") return;

    const token = response.params["access_token"];
    if (!token) {
      setIsSigningIn(false);
      return;
    }

    fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((info: { id: string; name: string; email: string; picture: string }) => {
        const googleUser: GoogleUser = {
          id: info.id,
          name: info.name,
          email: info.email,
          picture: info.picture,
        };
        setUser(googleUser);
        setAccessToken(token);
        return AsyncStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ user: googleUser, token })
        );
      })
      .catch(() => null)
      .finally(() => setIsSigningIn(false));
  }, [response]);

  const signIn = useCallback(async () => {
    if (!CLIENT_ID) return;
    setIsSigningIn(true);
    try {
      await promptAsync();
    } catch {
      setIsSigningIn(false);
    }
  }, [promptAsync]);

  const signOut = useCallback(async () => {
    setUser(null);
    setAccessToken(null);
    await AsyncStorage.removeItem(STORAGE_KEY).catch(() => null);
  }, []);

  const ytFetch = useCallback(
    async <T,>(path: string): Promise<T> => {
      if (!accessToken) throw new Error("Not signed in");
      const url = path.startsWith("http")
        ? path
        : `https://www.googleapis.com/youtube/v3${path}`;
      const resp = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!resp.ok) {
        throw new Error(`YouTube API error ${resp.status}`);
      }
      return resp.json() as Promise<T>;
    },
    [accessToken]
  );

  return (
    <GoogleAuthContext.Provider
      value={{ user, accessToken, isLoading, isSigningIn, signIn, signOut, ytFetch }}
    >
      {children}
    </GoogleAuthContext.Provider>
  );
}

export function useGoogleAuth() {
  const ctx = useContext(GoogleAuthContext);
  if (!ctx) throw new Error("useGoogleAuth must be used within GoogleAuthProvider");
  return ctx;
}
