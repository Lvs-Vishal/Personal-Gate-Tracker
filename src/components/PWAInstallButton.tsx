import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
}

export function PWAInstallButton({ variant = 'compact' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Hide completely when already running as an installed standalone app
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // In compact sidebar mode, show only when Chromium prompt is ready or on iOS
  if (variant === 'compact' && !isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      {variant === 'card' ? (
        <section className="card-elevated rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 text-sm font-semibold text-[#F4FAFC]">
              <Smartphone className="w-4 h-4 text-[#2DD4BF]" aria-hidden="true" />
              <span>Install App</span>
            </div>
            <p className="text-xs text-[#8FA3B2] leading-relaxed">
              {isInstallable
                ? 'Install Operation Comeback to your home screen for instant full-screen launch and offline access.'
                : isIOS
                  ? 'Add Operation Comeback to your iPhone or iPad home screen from Safari.'
                  : 'Use your browser menu (“Add to Home screen” / “Install app”) on Android Chrome, or deploy over HTTPS for one-tap install.'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClick}
            className={`min-h-[42px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-colors cursor-pointer ${
              isInstallable
                ? 'bg-[#14B8A6] hover:bg-[#2DD4BF] text-[#061314]'
                : 'bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-[#E8EFF4]'
            }`}
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isInstallable ? 'Install App' : isIOS ? 'Install on iOS' : 'How to Install'}</span>
          </button>
        </section>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[38px] px-3 rounded-xl bg-[#14B8A6]/12 hover:bg-[#14B8A6]/20 border border-[#14B8A6]/30 text-xs font-medium text-[#2DD4BF] flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isInstallable ? 'Install App' : 'Install on iOS'}</span>
        </button>
      )}

      {showGuide && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Install Operation Comeback"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#10171C] border border-[#283B48] p-5 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-[#F4FAFC]">
                {isIOS ? 'Install on iPhone / iPad' : 'Install on Android / Desktop'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="min-h-[32px] min-w-[32px] flex items-center justify-center rounded-lg text-[#8FA3B2] hover:text-[#E8EFF4] hover:bg-[#151F26] cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            {isIOS ? (
              <ol className="text-xs text-[#B7C6D2] space-y-2 leading-relaxed list-decimal list-inside">
                <li>Tap the <span className="text-[#F4FAFC] font-medium">Share</span> button in Safari.</li>
                <li>Scroll down and tap <span className="text-[#F4FAFC] font-medium">Add to Home Screen</span>.</li>
                <li>Tap <span className="text-[#F4FAFC] font-medium">Add</span> to launch standalone.</li>
              </ol>
            ) : (
              <ol className="text-xs text-[#B7C6D2] space-y-2 leading-relaxed list-decimal list-inside">
                <li>Open this app over HTTPS in <span className="text-[#F4FAFC] font-medium">Chrome</span> (or Edge).</li>
                <li>Tap the browser menu (<span className="text-[#F4FAFC] font-medium">⋮</span>) and choose <span className="text-[#F4FAFC] font-medium">Add to Home screen</span> or <span className="text-[#F4FAFC] font-medium">Install app</span>.</li>
                <li>Once deployed to Vercel, the URL passes PWABuilder checks for packaging as an Android APK.</li>
              </ol>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] rounded-xl bg-[#151F26] hover:bg-[#1C2A34] border border-[#283B48] text-xs font-medium text-[#E8EFF4] cursor-pointer"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
}
