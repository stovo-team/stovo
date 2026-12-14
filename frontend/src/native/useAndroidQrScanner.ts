import { useCallback } from "react";
import { scanAndroidLoginQR } from "./androidQrScanner";

export function useAndroidQrScanner() {
  const startScan = useCallback(() => scanAndroidLoginQR(), []);
  return { startScan };
}
