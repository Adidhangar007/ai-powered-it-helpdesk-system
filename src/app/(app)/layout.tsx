"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { ToastProvider } from "@/context/ToastContext";
import AppLayout from "@/components/Layout/AppLayout";
import { PageLoading } from "@/components/UI/LoadingSpinner";

function ProtectedLayout({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.push("/login");
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading) return <PageLoading />;
  if (!isAuthenticated) return null;

  return <AppLayout>{children}</AppLayout>;
}

export default function AppRootLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <ToastProvider>
        <ProtectedLayout>{children}</ProtectedLayout>
      </ToastProvider>
    </AuthProvider>
  );
}
