import { useState, useEffect } from "react";
import { api } from "@/lib/api";

export function useBackendHealth() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    const checkHealth = async () => {
      try {
        await api.getHealth();
        setIsOffline(false);
      } catch (e) {
        setIsOffline(true);
      }
    };

    // Initial check
    checkHealth();

    // Check every 30 seconds
    interval = setInterval(checkHealth, 30000);
    return () => clearInterval(interval);
  }, []);

  return isOffline;
}
