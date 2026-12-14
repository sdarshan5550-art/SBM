import React, { useEffect, useState } from 'react';

const CONSENT_KEY = 'sbm_cookie_consent_v2';

type ConsentChoice = 'granted' | 'denied';

const updateGoogleConsent = (choice: ConsentChoice) => {
  const consent = choice === 'granted' ? 'granted' : 'denied';
  (window as any).gtag?.('consent', 'update', {
    analytics_storage: consent,
    ad_storage: consent,
    ad_user_data: consent,
    ad_personalization: consent,
    functionality_storage: 'granted',
    security_storage: 'granted'
  });
};

export const CookieConsent: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(CONSENT_KEY);
    if (saved === 'granted' || saved === 'denied') {
      updateGoogleConsent(saved);
    } else {
      setVisible(true);
    }
  }, []);

  const choose = (choice: ConsentChoice) => {
    localStorage.setItem(CONSENT_KEY, choice);
    updateGoogleConsent(choice);
    setVisible(false);
  };

  if (!visible) return <button type="button" onClick={() => setVisible(true)} className="fixed bottom-16 lg:bottom-4 left-3 z-[55] border border-stone-300 bg-white/95 px-3 py-2 text-[10px] font-semibold text-stone-700 shadow-md">Cookie settings</button>;

  return (
    <aside className="fixed bottom-16 lg:bottom-5 left-3 right-3 z-[60] mx-auto max-w-3xl border border-[#C5A059]/40 bg-white p-4 shadow-2xl sm:p-5" role="dialog" aria-label="Cookie preferences">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="max-w-xl">
          <p className="text-sm font-semibold text-[#1A1A1A]">Your privacy matters</p>
          <p className="mt-1 text-xs leading-relaxed text-stone-600">We use essential cookies to operate this website. With your permission, analytics and advertising cookies help us improve the booking experience and measure our campaigns. You can change your choice at any time.</p>
        </div>
        <div className="flex shrink-0 gap-2">
          <button type="button" onClick={() => choose('denied')} className="border border-stone-300 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">Reject optional</button>
          <button type="button" onClick={() => choose('granted')} className="bg-[#1A1A1A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#C5A059]">Accept all</button>
        </div>
      </div>
    </aside>
  );
};
