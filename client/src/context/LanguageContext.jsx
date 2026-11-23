import React, { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext();

export const TRANSLATIONS = {
  en: {
    appName: 'JanSetu',
    appTagline: 'Connecting Citizens, Representatives and Public Services',
    heroBadge: 'Smart Civic Redressal & Public Services Platform',
    heroHeadline: 'Direct Civic Services & Grievance Redressal for Your Neighborhood',
    heroSubtitle: 'Report public infrastructure issues, access essential local services, and track resolution transparently from submission to closure.',
    browseServices: 'Browse Services',
    trackRequest: 'Track a Request',
    trackModalTitle: 'Track Civic Request Status',
    trackModalSubtitle: 'Enter your complaint or service reference number to see real-time updates and next steps.',
    enterRefNumber: 'Enter Tracking ID (e.g., JS-2026-...)',
    trackBtn: 'Check Status',
    searchPlaceholder: 'Search civic services, complaints, certificates, welfare schemes...',
    allCategories: 'All Services',
    catComplaints: 'Civic Complaints',
    catCertificates: 'Certificates & Docs',
    catLocalServices: 'Local Works',
    catSchemes: 'Welfare Schemes',
    citizenSignIn: 'Citizen Sign In',
    representativeSignIn: 'Representative Sign In',
    departmentSignIn: 'Department Sign In',
    registerCitizen: 'New Citizen? Register Here',
    deptOfficial: 'Department Officials',
    departmentRoleBadge: 'Municipal, PWD & Engineers',
    departmentRoleDesc: 'Workdesk for municipal engineers, electricity, water, and sanitation teams to resolve complaints and update ticket status.',
    trustTitle: 'Clear, Transparent, & Citizen-First',
    trustDisclaimer: 'JanSetu is an independent academic civic-tech platform developed for college innovation. It is not an official government department portal.',
    nextStepLabel: 'Next Step:',
    supportHelp: 'Need assistance? Reach municipal helpline at 1800-425-0012 or contact the grievance desk.',
    langSwitch: 'ಕನ್ನಡ',
  },
  kn: {
    appName: 'ಜನಸೇತು',
    appTagline: 'ನಾಗರಿಕರು, ಜನಪ್ರತಿನಿಧಿಗಳು ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳ ಸಂಪರ್ಕ ಸೇತು',
    heroBadge: 'ಸ್ಮಾರ್ಟ್ ನಾಗರಿಕ ಕುಂದುಕೊರತೆ ನಿವಾರಣೆ ಮತ್ತು ಸಾರ್ವಜನಿಕ ಸೇವಾ ವೇದಿಕೆ',
    heroHeadline: 'ನಿಮ್ಮ ಬಡಾವಣೆಯ ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು ಮತ್ತು ದೂರು ಪರಿಹಾರ ವೇದಿಕೆ',
    heroSubtitle: 'ರಸ್ತೆ, ನೀರು, ವಿದ್ಯುತ್ ಮುಂತಾದ ಸಮಸ್ಯೆಗಳನ್ನು ಸುಲಭವಾಗಿ ದಾಖಲಿಸಿ, ಪರಿಹಾರದ ಸ್ಥಿತಿಯನ್ನು ನೇರವಾಗಿ ಪರಿಶೀಲಿಸಿ.',
    browseServices: 'ಸೇವೆಗಳನ್ನು ವೀಕ್ಷಿಸಿ',
    trackRequest: 'ದೂರಿನ ಸ್ಥಿತಿ ತಿಳಿಯಿರಿ',
    trackModalTitle: 'ದೂರಿನ ಸ್ಥಿತಿ ಪರಿಶೀಲನೆ',
    trackModalSubtitle: 'ನಿಮ್ಮ ದೂರು ಅಥವಾ ಸೇವಾ ಸಂಖ್ಯೆಯನ್ನು ನಮೂದಿಸಿ ಪ್ರಸ್ತುತ ಹಂತ ಮತ್ತು ಮುಂದಿನ ಕ್ರಮಗಳನ್ನು ತಿಳಿಯಿರಿ.',
    enterRefNumber: 'ದೂರು ಟ್ರ್ಯಾಕಿಂಗ್ ಐಡಿ ನಮೂದಿಸಿ (ಉದಾ: JS-2026-...)',
    trackBtn: 'ಸ್ಥಿತಿ ಪರಿಶೀಲಿಸಿ',
    searchPlaceholder: 'ಸಾರ್ವಜನಿಕ ಸೇವೆಗಳು, ದೂರುಗಳು, ಪ್ರಮಾಣಪತ್ರಗಳು, ಯೋಜನೆಗಳನ್ನು ಹುಡುಕಿ...',
    allCategories: 'ಎಲ್ಲಾ ಸೇವೆಗಳು',
    catComplaints: 'ನಾಗರಿಕ ದೂರುಗಳು',
    catCertificates: 'ಪ್ರಮಾಣಪತ್ರಗಳು & ದಾಖಲೆಗಳು',
    catLocalServices: 'ಸ್ಥಳೀಯ ಕಾಮಗಾರಿಗಳು',
    catSchemes: 'ಸರ್ಕಾರಿ ಯೋಜನೆಗಳು',
    citizenSignIn: 'ನಾಗರಿಕರ ಲಾಗಿನ್',
    representativeSignIn: 'ಜನಪ್ರತಿನಿಧಿಗಳ ಲಾಗಿನ್',
    departmentSignIn: 'ಇಲಾಖಾ ಅಧಿಕಾರಿಗಳ ಲಾಗಿನ್',
    registerCitizen: 'ಹೊಸ ನಾಗರಿಕ ನೋಂದಣಿ',
    deptOfficial: 'ಇಲಾಖಾ ಅಧಿಕಾರಿಗಳು',
    departmentRoleBadge: 'ಪುರಸಭೆ, PWD ಮತ್ತು ಇಂಜಿನಿಯರ್‌ಗಳು',
    departmentRoleDesc: 'ಪುರಸಭೆ, ನೀರು, ವಿದ್ಯುತ್ ಮತ್ತು ನೈರ್ಮಲ್ಯ ಇಲಾಖಾ ಇಂಜಿನಿಯರ್‌ಗಳು ದೂರು ಪರಿಹರಿಸಲು ಮತ್ತು ಕಾಮಗಾರಿ ಸ್ಥಿತಿ ನವೀಕರಿಸಲು ಅಧಿಕೃತ ಪೋರ್ಟಲ್.',
    trustTitle: 'ಪಾರದರ್ಶಕ ಮತ್ತು ನಂಬಿಕಾರ್ಹ ನಾಗರಿಕ ವೇದಿಕೆ',
    trustDisclaimer: 'ಜನಸೇತು ಕಾಲೇಜು ಪ್ರಾಜೆಕ್ಟ್‌ಗಾಗಿ ಅಭಿವೃದ್ಧಿಪಡಿಸಲಾದ ಸ್ವತಂತ್ರ ನಾಗರಿಕ ತಂತ್ರಜ್ಞಾನ ವೇದಿಕೆಯಾಗಿದೆ. ಇದು ಅಧಿಕೃತ ಸರ್ಕಾರಿ ಪೋರ್ಟಲ್ ಅಲ್ಲ.',
    nextStepLabel: 'ಮುಂದಿನ ಹಂತ:',
    supportHelp: 'ಸಹಾಯಕ್ಕಾಗಿ ನಾಗರಿಕ ಸಹಾಯವಾಣಿ 1800-425-0012 ಸಂಪರ್ಕಿಸಿ.',
    langSwitch: 'English',
  },
};

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(() => {
    return localStorage.getItem('jansetu_lang') || 'en';
  });

  useEffect(() => {
    localStorage.setItem('jansetu_lang', lang);
  }, [lang]);

  const toggleLanguage = () => {
    setLang((prev) => (prev === 'en' ? 'kn' : 'en'));
  };

  const t = TRANSLATIONS[lang] || TRANSLATIONS.en;

  return (
    <LanguageContext.Provider value={{ lang, setLang, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
