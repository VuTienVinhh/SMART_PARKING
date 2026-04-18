import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getDatacoreUserSource } from "../data/appSeed";
import { readStorage, writeStorage } from "../utils/storage";

const AuthContext = createContext(null);

const SESSION_KEY = "iot-spms-session";
const STORE_KEY = "iot-spms-app-state-v3";

function getDirectorySnapshot() {
  const appState = readStorage(STORE_KEY, null);
  return Array.isArray(appState?.userDirectory)
    ? appState.userDirectory
    : getDatacoreUserSource();
}

function matchesIdentity(user, value) {
  const normalized = value?.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  return [user.name, user.code, user.cardId, user.email]
    .filter(Boolean)
    .some((entry) => entry.toLowerCase() === normalized);
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => readStorage(SESSION_KEY, null));

  useEffect(() => {
    writeStorage(SESSION_KEY, currentUser);
  }, [currentUser]);

  useEffect(() => {
    function syncSession() {
      const storedSession = readStorage(SESSION_KEY, null);
      if (!storedSession?.id) {
        setCurrentUser(storedSession);
        return;
      }

      const directory = getDirectorySnapshot();
      const matchedUser = directory.find((user) => user.id === storedSession.id);

      if (!matchedUser || matchedUser.isActive === false) {
        setCurrentUser(null);
        return;
      }

      const nextUser = {
        ...storedSession,
        ...matchedUser,
      };

      setCurrentUser((current) =>
        JSON.stringify(current) === JSON.stringify(nextUser) ? current : nextUser,
      );
    }

    function handleStorage(event) {
      if (![SESSION_KEY, STORE_KEY].includes(event.key)) {
        return;
      }

      syncSession();
    }

    function handleCustomStorage(event) {
      if (![SESSION_KEY, STORE_KEY].includes(event.detail?.key)) {
        return;
      }

      syncSession();
    }

    syncSession();
    window.addEventListener("storage", handleStorage);
    window.addEventListener("codex-storage-update", handleCustomStorage);
    return () => {
      window.removeEventListener("storage", handleStorage);
      window.removeEventListener("codex-storage-update", handleCustomStorage);
    };
  }, []);

  const value = useMemo(
    () => ({
      currentUser,
      isAuthenticated: Boolean(currentUser),
      login: async ({ username, password, role }) => {
        await new Promise((resolve) => setTimeout(resolve, 700));

        if (username?.toLowerCase().includes("service")) {
          return { ok: false, type: "service" };
        }

        if (!username || password !== "hcmut123") {
          return { ok: false, type: "invalid" };
        }

        const directory = getDirectorySnapshot();
        const normalizedUsername = username?.trim().toLowerCase();
        const matchedUser =
          directory.find(
            (user) =>
              user.role === role &&
              user.isActive !== false &&
              matchesIdentity(user, normalizedUsername),
          ) ?? null;

        if (
          directory.some(
            (user) =>
              user.role === role &&
              user.isActive === false &&
              matchesIdentity(user, normalizedUsername),
          )
        ) {
          return { ok: false, type: "deactivated" };
        }
        if (!matchedUser) {
          return { ok: false, type: "invalid" };
        }

        setCurrentUser(matchedUser);
        return { ok: true, user: matchedUser };
      },
      logout: () => setCurrentUser(null),
    }),
    [currentUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return context;
}

