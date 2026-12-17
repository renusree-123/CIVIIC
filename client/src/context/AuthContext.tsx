import { type ReactNode, useCallback, useEffect, useState } from 'react';
import {
  changePasswordRequest,
  clearAccessToken,
  loginRequest,
  logoutRequest,
  refreshSessionRequest,
  registerRequest,
  setAccessToken,
  setUnauthorizedHandler,
  updateProfileRequest,
} from '../services/api';
import type {
  AuthUser,
  ChangePasswordPayload,
  LoginPayload,
  RegisterPayload,
  UpdateProfilePayload,
} from '../types/auth';
import { AuthContext } from './authContextValue';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAccessToken();
      setUser(null);
    });

    let isMounted = true;
    refreshSessionRequest()
      .then(({ user: refreshedUser }) => {
        if (isMounted) {
          setUser(refreshedUser);
        }
      })
      .catch(() => {
        clearAccessToken();
        if (isMounted) {
          setUser(null);
        }
      })
      .finally(() => {
        if (isMounted) {
          setIsInitializing(false);
        }
      });

    return () => {
      isMounted = false;
      setUnauthorizedHandler(null);
    };
  }, []);

  const login = useCallback(async (payload: LoginPayload): Promise<AuthUser> => {
    const { user: loggedInUser, accessToken } = await loginRequest(payload);
    setAccessToken(accessToken);
    setUser(loggedInUser);
    return loggedInUser;
  }, []);

  const register = useCallback(
    async (payload: RegisterPayload): Promise<AuthUser> => {
      const { user: registeredUser, accessToken } =
        await registerRequest(payload);
      setAccessToken(accessToken);
      setUser(registeredUser);
      return registeredUser;
    },
    [],
  );

  const updateProfile = useCallback(
    async (payload: UpdateProfilePayload): Promise<AuthUser> => {
      const { user: updatedUser } = await updateProfileRequest(payload);
      setUser(updatedUser);
      return updatedUser;
    },
    [],
  );

  const changePassword = useCallback(
    async (payload: ChangePasswordPayload): Promise<void> => {
      const result = await changePasswordRequest(payload);
      if (result?.accessToken) {
        setAccessToken(result.accessToken);
        return;
      }
      // Synchronize session state if no rotated access token was returned
      const refreshed = await refreshSessionRequest();
      setUser(refreshed.user);
    },
    [],
  );

  const logout = useCallback(async (): Promise<void> => {
    try {
      await logoutRequest();
    } catch {
      // Clear local auth state even if the server session was already invalidated
    } finally {
      clearAccessToken();
      setUser(null);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isInitializing,
        login,
        register,
        updateProfile,
        changePassword,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
