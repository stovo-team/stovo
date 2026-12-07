import { useEffect } from "react";
import { X } from "lucide-react";
import { useStrings } from "../i18n/LanguageContext";

type AndroidQrScannerOverlayProps = {
  onCancel: () => void;
};

export default function AndroidQrScannerOverlay({ onCancel }: AndroidQrScannerOverlayProps) {
  const copy = useStrings().auth;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onCancel]);

  return (
    <div
      className="android-qr-scanner-overlay"
      role="dialog"
      aria-modal="true"
      aria-label={copy.scanDesktopQr}
      aria-describedby="android-qr-find-guide"
    >
      <div className="android-qr-scanner-topbar">
        <span className="android-qr-scanner-title">{copy.scanDesktopQr}</span>
        <button
          type="button"
          className="android-qr-scanner-cancel"
          data-testid="android-qr-scanner-cancel"
          aria-label={copy.cancel}
          onClick={onCancel}
        >
          <X aria-hidden="true" size={20} />
          <span>{copy.cancel}</span>
        </button>
      </div>
      <div className="android-qr-scanner-stage" aria-hidden="true">
        <div className="android-qr-scanner-frame" />
      </div>
      <div className="android-qr-scanner-footer">
        <p id="android-qr-find-guide" className="android-qr-scanner-guide">
          {copy.androidQrFindOnComputer}
        </p>
      </div>
    </div>
  );
}
