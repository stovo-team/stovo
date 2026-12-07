import { useCallback, useEffect, useRef, useState } from "react";
import { scanAndroidLoginQR } from "./androidQrScanner";

export function useAndroidQrScanner() {
  const [isScanning, setIsScanning] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const cancelScan = useCallback(() => {
    abortControllerRef.current?.abort();
  }, []);

  const startScan = useCallback(async () => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    try {
      return await scanAndroidLoginQR({
        signal: controller.signal,
        onScannerVisibilityChange: setIsScanning,
      });
    } finally {
      if (abortControllerRef.current === controller) {
        abortControllerRef.current = null;
      }
      setIsScanning(false);
    }
  }, []);

  useEffect(() => () => {
    abortControllerRef.current?.abort();
  }, []);

  return { isScanning, startScan, cancelScan };
}
