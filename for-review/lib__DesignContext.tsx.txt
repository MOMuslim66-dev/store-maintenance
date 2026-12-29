"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { STORAGE_EVENTS, STORAGE_KEYS } from "@/lib/storagekeys";

export interface DesignConfig {
  headerTitle?: string;
  logoUrl?: string;
  primaryColor?: string;
}

interface DesignContextType {
  config: DesignConfig;
  updateConfig: (newConfig: Partial<DesignConfig>) => void;
  resetConfig: () => void;
}

const DesignContext = createContext<DesignContextType | undefined>(undefined);

export function DesignProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState<DesignConfig>({});

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(STORAGE_KEYS.STOREFRONT_DESIGN);
        if (saved) {
          const parsed = JSON.parse(saved) as DesignConfig;
          if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
            setConfig(parsed);
          }
        }
      } catch {
        // تجاهل البيانات التالفة
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const updateConfig = (newConfig: Partial<DesignConfig>) => {
    setConfig((prev) => {
      const updated = { ...prev, ...newConfig };
      try {
        window.localStorage.setItem(STORAGE_KEYS.STOREFRONT_DESIGN, JSON.stringify(updated));
        window.dispatchEvent(new Event(STORAGE_EVENTS.STOREFRONT_DESIGN_UPDATED));
      } catch {
        // تجاهل أخطاء التخزين
      }
      return updated;
    });
  };

  const resetConfig = () => {
    setConfig({});
    try {
      window.localStorage.removeItem(STORAGE_KEYS.STOREFRONT_DESIGN);
      window.dispatchEvent(new Event(STORAGE_EVENTS.STOREFRONT_DESIGN_UPDATED));
    } catch {
      // تجاهل أخطاء التخزين
    }
  };

  return (
    <DesignContext.Provider value={{ config, updateConfig, resetConfig }}>
      {children}
    </DesignContext.Provider>
  );
}

export function useDesign() {
  const context = useContext(DesignContext);
  if (!context) {
    throw new Error("useDesign must be used within a DesignProvider");
  }
  return context;
}
