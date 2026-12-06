import { createContext, useContext, useState } from "react";
import { api, decodeJwt, setToken, userFrom } from "./api.js";

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export const homeFor = (role) =>
  role === "admin" ? "/admin/users" : role === "dining_staff" ? "/staff/queue" : "/locations";

function storedUser() {
  const token = localStorage.getItem("token");
  if (!token) return null;
  try {
    const u = JSON.parse(localStorage.getItem("user"));
    if (u?.role) return u;
  } catch {}
  const p = decodeJwt(token);
  return p.role ? userFrom(p) : null;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(storedUser);

  const finish = ({ token, user }) => {
    setToken(token);
    localStorage.setItem("user", JSON.stringify(user));
    setUser(user);
    return user;
  };
  const login = async (email, password) => finish(await api.login(email, password));
  const register = async (email, password, name) => finish(await api.register(email, password, name));
  const logout = () => {
    setToken(null);
    localStorage.removeItem("user");
    setUser(null);
  };

  return <AuthCtx.Provider value={{ user, ready: true, login, register, logout }}>{children}</AuthCtx.Provider>;
}
