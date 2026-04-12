import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { mockUsers, mockUsersByRole } from "../data/appSeed";
import { readStorage, writeStorage } from "../utils/storage";

const AuthContext = createContext(null);

const SESSION_KEY = "iot-spms-session";

function prettifyUsername(username) {
  if (!username) {
    return "";
  }

  return username
    .split(/[.\s_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(() => readStorage(SESSION_KEY, null));

  useEffect(() => {
    writeStorage(SESSION_KEY, currentUser);
  }, [currentUser]);

  useEffect(() => {
    function handleStorage(event) {
      if (event.key !== SESSION_KEY) {
        return;
      }

      setCurrentUser(readStorage(SESSION_KEY, null));
    }

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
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

        const roleUsers = mockUsersByRole[role] ?? mockUsersByRole.student;
        const normalizedUsername = username?.trim().toLowerCase();
        const matchedUser =
          roleUsers.find((user) =>
            [user.name, user.code, user.cardId, user.email]
              .filter(Boolean)
              .some((value) => value.toLowerCase() === normalizedUsername),
          ) ?? null;
        const baseUser = matchedUser ?? mockUsers[role] ?? mockUsers.student;
        const nextUser = {
          ...baseUser,
          name: matchedUser ? matchedUser.name : prettifyUsername(username) || baseUser.name,
          email:
            matchedUser
              ? matchedUser.email
              : role === "guest"
              ? `${username.toLowerCase()}@guest.iotspms.vn`
              : `${username.toLowerCase()}@hcmut.edu.vn`,
        };

        setCurrentUser(nextUser);
        return { ok: true, user: nextUser };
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

