import { createContext, useContext, useState, type ReactNode } from 'react';

export type Lang =
  | 'en' | 'hi' | 'pa' | 'bgc' | 'mr' | 'gu' | 'bn' | 'ta' | 'te' | 'kn' | 'ml' | 'ur'
  | 'es' | 'fr' | 'ar' | 'zh';

export const LANGUAGES: { code: Lang; label: string; english: string }[] = [
  { code: 'en', label: 'English', english: 'English' },
  { code: 'hi', label: 'हिन्दी', english: 'Hindi' },
  { code: 'pa', label: 'ਪੰਜਾਬੀ', english: 'Punjabi' },
  { code: 'bgc', label: 'हरयाणवी', english: 'Haryanvi' },
  { code: 'mr', label: 'मराठी', english: 'Marathi' },
  { code: 'gu', label: 'ગુજરાતી', english: 'Gujarati' },
  { code: 'bn', label: 'বাংলা', english: 'Bengali' },
  { code: 'ta', label: 'தமிழ்', english: 'Tamil' },
  { code: 'te', label: 'తెలుగు', english: 'Telugu' },
  { code: 'kn', label: 'ಕನ್ನಡ', english: 'Kannada' },
  { code: 'ml', label: 'മലയാളം', english: 'Malayalam' },
  { code: 'ur', label: 'اردو', english: 'Urdu' },
  { code: 'es', label: 'Español', english: 'Spanish' },
  { code: 'fr', label: 'Français', english: 'French' },
  { code: 'ar', label: 'العربية', english: 'Arabic' },
  { code: 'zh', label: '中文', english: 'Chinese' },
];

const SPEECH_LANG: Record<Lang, string> = {
  en: 'en-IN', hi: 'hi-IN', pa: 'pa-IN', bgc: 'hi-IN', mr: 'mr-IN', gu: 'gu-IN',
  bn: 'bn-IN', ta: 'ta-IN', te: 'te-IN', kn: 'kn-IN', ml: 'ml-IN', ur: 'ur-PK',
  es: 'es-ES', fr: 'fr-FR', ar: 'ar-SA', zh: 'zh-CN',
};

export function speechLocale(lang: Lang): string {
  return SPEECH_LANG[lang] ?? 'en-IN';
}

const STRINGS = {
  en: {
    appName: 'SnapManch',
    tagline: 'Your moments. Your manch. Your communities.',
    // Tabs & nav
    home: 'Home',
    help: 'Help',
    profile: 'Profile',
    notifications: 'Notifications',
    // Feed
    searchPlaceholder: 'Search people by name or @username',
    searchPlaceholderUnified: 'Search people and communities…',
    searchPeople: 'People',
    searchCommunities: 'Communities',
    noPeopleFound: 'No people found',
    tryAnotherName: 'Try another name or @username.',
    noCommunitiesFound: 'No communities found',
    feedEmpty: 'Your feed is empty',
    feedEmptyHint: 'Tap the + button to share your first snap.',
    createFirstSnap: 'Create First Snap',
    noSnapsInCommunity: 'No snaps in this community yet',
    beFirst: 'Be the first to post here.',
    // Moods
    allMoods: 'All',
    moodCelebration: 'Celebration',
    moodDaily: 'Daily Life',
    moodInspiration: 'Inspiration',
    moodLocal: 'Local Update',
    moodTravel: 'Travel',
    // Stories
    yourStory: 'Your story',
    newStory: 'New story',
    addCaption: 'Add a short caption (optional)',
    shareStory: 'Share Story',
    storyPosted: 'Story posted — visible for 24 hours',
    paused: 'Paused',
    // Community
    newCommunity: 'New Community',
    createCommunity: 'New Community',
    communityName: 'Community name (e.g. Street Photo Club)',
    whatAbout: 'What is it about? (optional)',
    cityLocation: 'City / location (optional)',
    pickIcon: 'Pick an icon',
    pickColor: 'Pick a color',
    createBtn: 'Create Community — free',
    noCommunity: 'No Community — post to all',
    communityOrg: 'Community & Organisation',
    selectCommunity: 'Select Community',
    selectFamily: 'Select Family Group',
    noFamilyGroups: 'No family groups yet — create one from your Profile Family tab.',
    myCommunities: 'My Communities',
    publicCommunity: 'Public',
    privateCommunity: 'Private',
    privateHint: 'Only people with the invite code can join and see posts',
    inviteCode: 'Invite code',
    shareCode: 'Share Invite Code',
    joinByCode: 'Join with invite code',
    joinBtn: 'Join',
    joinRequested: 'Request sent — waiting for approval',
    joinFailed: 'Could not join — check the code and try again.',
    requests: 'Requests',
    members: 'Members',
    approve: 'Approve',
    decline: 'Decline',
    roleAdmin: 'Admin',
    roleModerator: 'Moderator',
    roleEditor: 'Editor',
    roleMember: 'Member',
    removeMember: 'Remove',
    // Family groups
    familyGroups: 'Family Groups',
    createFamilyGroup: 'Create Family Group',
    familyGroupName: 'Family group name (e.g. Sharma Family)',
    groupCreated: 'Family group created — share the invite code with loved ones',
    codeCopied: 'Invite code copied',
    // Composer
    newPost: 'New Post',
    photoPost: 'Photo Post',
    textPost: 'Text / Vichar',
    caption: 'Caption',
    yourThought: 'Your vichar / thought',
    writeSomething: 'Write something...',
    postNow: 'Post Now',
    posting: 'Posting…',
    audience: 'Audience',
    audiencePublic: 'Public',
    audiencePublicDesc: 'Everyone on SnapManch',
    audienceCommunity: 'Community',
    audienceCommunityDesc: 'Members of the selected community',
    audienceFamily: 'Family only',
    audienceFamilyDesc: 'Only you and your selected family group',
    unlockDate: 'Time Capsule (optional)',
    unlockHint: 'Locked until this date and time',
    unlocksOn: 'Unlocks on',
    lockedPost: 'Time Capsule',
    speak: 'Speak',
    listening: 'Listening…',
    micUnsupported: 'Voice input is not supported in this browser',
    micDenied: 'Microphone permission denied — allow mic access in your browser settings',
    micNoMic: 'No microphone found on this device',
    tplBirthday: '18th Birthday',
    tplAnniversary: 'Anniversary',
    tplFuture: 'Future Message',
    schedulePost: 'Schedule Post',
    scheduleHint: 'Hidden from everyone until this time, then posts automatically',
    scheduled: 'Scheduled',
    scheduledEmpty: 'No scheduled posts yet',
    scheduledEmptyHint: 'Use the Schedule Post toggle in the composer to queue one.',
    // Translate
    translate: 'Translate',
    translated: 'Show original',
    translateFailed: 'Could not translate this post',
    // Family
    family: 'Family',
    familyCircle: 'Family Circle',
    familyEmpty: 'Your family circle is empty',
    familyEmptyHint: 'Add your loved ones to share family-only moments.',
    addFamilyTitle: 'Add Family Member',
    searchFamily: 'Search by name or @username',
    familyAdded: 'added to your family circle',
    familyRemoved: 'removed from your family circle',
    remove: 'Remove',
    add: 'Add',
    // Local Help
    localHelp: 'Local Help',
    localHelpSub: 'Ask for or offer help in your city',
    askForHelp: 'Ask for help',
    allCities: 'All cities',
    noHelpRequests: 'No help requests yet',
    noHelpInCity: 'No help requests here yet',
    beFirstHelp: 'Be the first to ask for or offer help nearby.',
    whatNeed: 'What do you need? (short title)',
    describeNeed: 'Describe what you need…',
    yourCity: 'Your city (e.g. Pune)',
    howReach: 'How can people reach you? (optional)',
    postRequest: 'Post request',
    helpPosted: 'Help request posted',
    markDone: 'Mark as done',
    markOpen: 'Reopen',
    done: 'Done',
    urgent: 'Urgent',
    iHelped: 'I helped',
    helped: 'Helped',
    verifiedHelper: 'Verified Helper',
    helpers: 'helpers',
    filterUrgent: 'Urgent',
    filterOpen: 'Open',
    filterDone: 'Resolved',
    // Notifications
    noNotifications: 'No new notifications right now',
    likedYourPost: 'liked your post',
    commentedOnPost: 'commented on your post',
    followedYou: 'started following you',
    addedToFamily: 'added you to their family circle',
    respondedToHelp: 'responded to your help request',
    markAllRead: 'Mark all read',
    // Profile
    posts: 'posts',
    followers: 'followers',
    following: 'following',
    editProfile: 'Edit profile',
    logOut: 'Log out',
    save: 'Save',
    cancel: 'Cancel',
    deleteAccount: 'Delete Account',
    profileUpdated: 'Profile updated',
    displayName: 'Display name',
    aboutYou: 'Tell people about yourself...',
    yourCityProfile: 'Your city',
    myPosts: 'My Posts',
    noPostsYet: 'No posts yet',
    firstSnapHint: 'Tap the + button to share your first snap.',
    shareInvite: 'Share Invite',
    timeCapsules: 'Time Capsules',
    noCapsules: 'No time capsules yet',
    noCapsulesHint: 'Create a post with an unlock date to add one.',
    follow: 'Follow',
    followingBtn: 'Following',
    // Report
    report: 'Report',
    reportSent: 'Report sent — thank you for keeping SnapManch safe',
    reportFailed: 'Could not send report.',
    whyReporting: 'Why are you reporting this?',
    extraInfo: 'Anything else we should know? (optional)',
    sendReport: 'Send report',
    reportsAnonymous: 'Reports are anonymous and reviewed by moderators.',
    // Auth
    logIn: 'Log in',
    signUp: 'Sign up',
    createAccount: 'Create account',
    email: 'Email',
    password: 'Password',
    username: 'Username',
    fullName: 'Full name',
    haveAccount: "Already have an account?",
    noAccount: "Don't have an account?",
    freeForever: 'SnapManch — free forever for communities',
  },
  hi: {
    appName: 'स्नैपमंच',
    tagline: 'आपके पल। आपका मंच। आपके समुदाय।',
    home: 'होम',
    help: 'सहायता',
    profile: 'प्रोफ़ाइल',
    notifications: 'सूचनाएँ',
    searchPlaceholder: 'नाम या @यूज़रनेम से खोजें',
    searchPlaceholderUnified: 'लोग और समुदाय खोजें…',
    searchPeople: 'लोग',
    searchCommunities: 'समुदाय',
    noPeopleFound: 'कोई व्यक्ति नहीं मिला',
    tryAnotherName: 'दूसरा नाम या @यूज़रनेम आज़माएँ।',
    noCommunitiesFound: 'कोई समुदाय नहीं मिला',
    feedEmpty: 'आपकी फ़ीड खाली है',
    feedEmptyHint: 'अपना पहला स्नैप साझा करने के लिए + बटन दबाएँ।',
    createFirstSnap: 'पहला स्नैप बनाएँ',
    noSnapsInCommunity: 'इस समुदाय में अभी कोई स्नैप नहीं',
    beFirst: 'यहाँ पहली पोस्ट करने वाले बनें।',
    allMoods: 'सभी',
    moodCelebration: 'उत्सव',
    moodDaily: 'रोज़मर्रा की ज़िंदगी',
    moodInspiration: 'प्रेरणा',
    moodLocal: 'स्थानीय समाचार',
    moodTravel: 'यात्रा',
    yourStory: 'आपकी स्टोरी',
    newStory: 'नई स्टोरी',
    addCaption: 'छोटा कैप्शन जोड़ें (वैकल्पिक)',
    shareStory: 'स्टोरी साझा करें',
    storyPosted: 'स्टोरी पोस्ट हुई — 24 घंटे के लिए दिखेगी',
    paused: 'रुका हुआ',
    newCommunity: 'नया समुदाय',
    createCommunity: 'नया समुदाय',
    communityName: 'समुदाय का नाम (जैसे स्ट्रीट फोटो क्लब)',
    whatAbout: 'यह किस बारे में है? (वैकल्पिक)',
    cityLocation: 'शहर / स्थान (वैकल्पिक)',
    pickIcon: 'आइकन चुनें',
    pickColor: 'रंग चुनें',
    createBtn: 'समुदाय बनाएँ — मुफ़्त',
    noCommunity: 'कोई समुदाय नहीं — सबके लिए पोस्ट करें',
    communityOrg: 'समुदाय एवं संस्था',
    selectCommunity: 'समुदाय चुनें',
    selectFamily: 'पारिवारिक समूह चुनें',
    noFamilyGroups: 'अभी कोई पारिवारिक समूह नहीं — प्रोफ़ाइल के परिवार टैब से बनाएँ।',
    myCommunities: 'मेरे समुदाय',
    publicCommunity: 'सार्वजनिक',
    privateCommunity: 'निजी',
    privateHint: 'केवल इनवाइट कोड वाले लोग जुड़ सकते हैं और पोस्ट देख सकते हैं',
    inviteCode: 'इनवाइट कोड',
    shareCode: 'इनवाइट कोड साझा करें',
    joinByCode: 'इनवाइट कोड से जुड़ें',
    joinBtn: 'जुड़ें',
    joinRequested: 'अनुरोध भेजा गया — मंज़ूरी की प्रतीक्षा',
    joinFailed: 'जुड़ नहीं सके — कोड जाँचें और फिर कोशिश करें।',
    requests: 'अनुरोध',
    members: 'सदस्य',
    approve: 'मंज़ूर करें',
    decline: 'अस्वीकार करें',
    roleAdmin: 'एडमिन',
    roleModerator: 'मॉडरेटर',
    roleEditor: 'एडिटर',
    roleMember: 'सदस्य',
    removeMember: 'हटाएँ',
    familyGroups: 'पारिवारिक समूह',
    createFamilyGroup: 'पारिवारिक समूह बनाएँ',
    familyGroupName: 'पारिवारिक समूह का नाम (जैसे शर्मा परिवार)',
    groupCreated: 'समूह बन गया — इनवाइट कोड अपनों के साथ साझा करें',
    codeCopied: 'इनवाइट कोड कॉपी हुआ',
    newPost: 'नई पोस्ट',
    photoPost: 'फोटो पोस्ट',
    textPost: 'लेख / विचार',
    caption: 'कैप्शन',
    yourThought: 'आपका विचार',
    writeSomething: 'कुछ लिखें...',
    postNow: 'अब पोस्ट करें',
    posting: 'पोस्ट हो रहा है…',
    audience: 'दर्शक',
    audiencePublic: 'सार्वजनिक',
    audiencePublicDesc: 'स्नैपमंच के सभी लोग',
    audienceCommunity: 'समुदाय',
    audienceCommunityDesc: 'चुने हुए समुदाय के सदस्य',
    audienceFamily: 'केवल परिवार',
    audienceFamilyDesc: 'केवल आप और आपका चुना पारिवारिक समूह',
    unlockDate: 'टाइम कैप्सूल (वैकल्पिक)',
    unlockHint: 'इस तारीख और समय तक बंद रहेगा',
    unlocksOn: 'खुलेगा',
    lockedPost: 'टाइम कैप्सूल',
    speak: 'बोलें',
    listening: 'सुन रहा है…',
    micUnsupported: 'इस ब्राउज़र में आवाज़ से लिखना उपलब्ध नहीं है',
    micDenied: 'माइक की अनुमति नहीं मिली — ब्राउज़र सेटिंग में माइक चालू करें',
    micNoMic: 'इस डिवाइस पर कोई माइक्रोफ़ोन नहीं मिला',
    tplBirthday: '18वाँ जन्मदिन',
    tplAnniversary: 'सालगिरह',
    tplFuture: 'भविष्य का संदेश',
    schedulePost: 'पोस्ट शेड्यूल करें',
    scheduleHint: 'इस समय तक सबसे छिपा रहेगा, फिर अपने आप पोस्ट होगा',
    scheduled: 'शेड्यूल',
    scheduledEmpty: 'अभी कोई शेड्यूल पोस्ट नहीं',
    scheduledEmptyHint: 'कंपोज़र में पोस्ट शेड्यूल टॉगल से एक कतार में लगाएँ।',
    translate: 'अनुवाद करें',
    translated: 'मूल दिखाएँ',
    translateFailed: 'यह पोस्ट अनुवाद नहीं हो सकी',
    family: 'परिवार',
    familyCircle: 'परिवार मंडल',
    familyEmpty: 'आपका परिवार मंडल खाली है',
    familyEmptyHint: 'पारिवारिक पल साझा करने के लिए अपने प्रियजनों को जोड़ें।',
    addFamilyTitle: 'परिवार के सदस्य जोड़ें',
    searchFamily: 'नाम या @यूज़रनेम से खोजें',
    familyAdded: 'आपके परिवार मंडल में जोड़े गए',
    familyRemoved: 'आपके परिवार मंडल से हटाए गए',
    remove: 'हटाएँ',
    add: 'जोड़ें',
    localHelp: 'स्थानीय सहायता',
    localHelpSub: 'अपने शहर में मदद माँगें या दें',
    askForHelp: 'मदद माँगें',
    allCities: 'सभी शहर',
    noHelpRequests: 'अभी कोई मदद अनुरोध नहीं',
    noHelpInCity: 'यहाँ अभी कोई मदद अनुरोध नहीं',
    beFirstHelp: 'आस-पास मदद माँगने या देने वाले पहले व्यक्ति बनें।',
    whatNeed: 'आपको क्या चाहिए? (छोटा शीर्षक)',
    describeNeed: 'बताएँ कि आपको क्या चाहिए…',
    yourCity: 'आपका शहर (जैसे पुणे)',
    howReach: 'लोग आपसे कैसे संपर्क करें? (वैकल्पिक)',
    postRequest: 'अनुरोध भेजें',
    helpPosted: 'मदद अनुरोध पोस्ट हुआ',
    markDone: 'पूरा हुआ चिह्नित करें',
    markOpen: 'फिर खोलें',
    done: 'पूरा',
    urgent: 'अत्यावश्यक',
    iHelped: 'मैंने मदद की',
    helped: 'मदद की',
    verifiedHelper: 'सत्यापित सहायक',
    helpers: 'सहायक',
    filterUrgent: 'अत्यावश्यक',
    filterOpen: 'खुला',
    filterDone: 'हल हो गया',
    noNotifications: 'अभी कोई नई सूचना नहीं',
    likedYourPost: 'ने आपकी पोस्ट पसंद की',
    commentedOnPost: 'ने आपकी पोस्ट पर टिप्पणी की',
    followedYou: 'ने आपको फ़ॉलो किया',
    addedToFamily: 'ने आपको अपने परिवार मंडल में जोड़ा',
    respondedToHelp: 'ने आपके मदद अनुरोध का जवाब दिया',
    markAllRead: 'सभी पढ़ा हुआ',
    posts: 'पोस्ट',
    followers: 'फ़ॉलोअर्स',
    following: 'फ़ॉलोइंग',
    editProfile: 'प्रोफ़ाइल संपादित करें',
    logOut: 'लॉग आउट',
    save: 'सहेजें',
    cancel: 'रद्द करें',
    deleteAccount: 'खाता हटाएँ',
    profileUpdated: 'प्रोफ़ाइल अपडेट हुई',
    displayName: 'प्रदर्शित नाम',
    aboutYou: 'अपने बारे में बताएँ...',
    yourCityProfile: 'आपका शहर',
    myPosts: 'मेरी पोस्ट',
    noPostsYet: 'अभी कोई पोस्ट नहीं',
    firstSnapHint: 'पहला स्नैप साझा करने के लिए + बटन दबाएँ।',
    shareInvite: 'इनवाइट साझा करें',
    timeCapsules: 'टाइम कैप्सूल',
    noCapsules: 'अभी कोई टाइम कैप्सूल नहीं',
    noCapsulesHint: 'अनलॉक तारीख के साथ पोस्ट करें।',
    follow: 'फ़ॉलो',
    followingBtn: 'फ़ॉलोइंग',
    report: 'रिपोर्ट',
    reportSent: 'रिपोर्ट भेजी गई — स्नैपमंच सुरक्षित रखने के लिए धन्यवाद',
    reportFailed: 'रिपोर्ट नहीं भेजी जा सकी।',
    whyReporting: 'आप यह क्यों रिपोर्ट कर रहे हैं?',
    extraInfo: 'और कुछ बताना चाहेंगे? (वैकल्पिक)',
    sendReport: 'रिपोर्ट भेजें',
    reportsAnonymous: 'रिपोर्ट गुमनाम होती हैं और मॉडरेटर द्वारा समीक्षित होती हैं।',
    logIn: 'लॉग इन',
    signUp: 'साइन अप',
    createAccount: 'खाता बनाएँ',
    email: 'ईमेल',
    password: 'पासवर्ड',
    username: 'यूज़रनेम',
    fullName: 'पूरा नाम',
    haveAccount: 'क्या आपके पास खाता है?',
    noAccount: 'क्या खाता नहीं है?',
    freeForever: 'स्नैपमंच — समुदायों के लिए हमेशा मुफ़्त',
  },
} as const;

export type TranslationKey = keyof typeof STRINGS.en;

const CONTEXT_KEY = 'snapmanch-lang';

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem(CONTEXT_KEY);
    if (saved && LANGUAGES.some((l) => l.code === saved)) return saved as Lang;
  } catch {
    // storage unavailable
  }
  return 'en';
}

interface I18nContextValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TranslationKey) => string;
  speechLang: string;
}

const I18nContext = createContext<I18nContextValue>({
  lang: 'en',
  setLang: () => {},
  t: (k) => STRINGS.en[k],
  speechLang: 'en-IN',
});

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(getInitialLang);

  const setLang = (l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(CONTEXT_KEY, l);
    } catch {
      // storage unavailable
    }
  };

  const t = (key: TranslationKey) => {
    const dict = STRINGS[lang as keyof typeof STRINGS] ?? STRINGS.en;
    return (dict as Record<TranslationKey, string>)[key] ?? STRINGS.en[key];
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t, speechLang: speechLocale(lang) }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

export const MOODS = ['celebration', 'daily', 'inspiration', 'local', 'travel'] as const;
export type Mood = (typeof MOODS)[number];

const MOOD_LABELS: Record<'en' | 'hi', Record<Mood, string>> = {
  en: {
    celebration: STRINGS.en.moodCelebration,
    daily: STRINGS.en.moodDaily,
    inspiration: STRINGS.en.moodInspiration,
    local: STRINGS.en.moodLocal,
    travel: STRINGS.en.moodTravel,
  },
  hi: {
    celebration: STRINGS.hi.moodCelebration,
    daily: STRINGS.hi.moodDaily,
    inspiration: STRINGS.hi.moodInspiration,
    local: STRINGS.hi.moodLocal,
    travel: STRINGS.hi.moodTravel,
  },
};

export function moodLabel(lang: Lang, mood: Mood): string {
  const dict = MOOD_LABELS[lang === 'hi' ? 'hi' : 'en'];
  return dict[mood] ?? MOOD_LABELS.en[mood];
}

export const MOOD_EMOJI: Record<Mood, string> = {
  celebration: '🎉',
  daily: '☀️',
  inspiration: '✨',
  local: '📍',
  travel: '🧳',
};
