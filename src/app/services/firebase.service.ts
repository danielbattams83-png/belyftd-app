import {CurriculumModule} from '../models/curriculum.model';
import {canAccessModule} from './tier.service';
import {PRODUCTION_MENTORS} from './production-mentors';
import {courseReadingLanguageForCode} from './course-reading-languages';
import { computed, Injectable, signal } from '@angular/core';
import { initializeApp, getApps, getApp, FirebaseApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc,
  setDoc,
  getDoc,
  getDocs,
  query,
  where,
  orderBy,
  limit,
  updateDoc,
  arrayUnion,
  arrayRemove,
  Firestore,
  serverTimestamp,
  onSnapshot,
  Unsubscribe
} from 'firebase/firestore';
import {
  getAuth,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  updateProfile,
  getIdTokenResult,
  Auth,
  User
} from 'firebase/auth';
import { getStorage, ref, getDownloadURL, listAll, FirebaseStorage, StorageReference } from 'firebase/storage';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { environment } from '../../environments/environment';
import { CourseDocument, CourseUnitDocument, DailyAffirmationDocument, MentorDocument, ModuleUnitDocument, SubscriptionTier, Tier4PartnerDocument } from '../models/firestore.models';
import {buildCourseMediaStoragePath, CourseMediaType} from './course-assets';

export interface UserRegistrationData {
  partnerId?: string;
  email: string;
  password?: string;
  displayName?: string;
  fullName?: string;
  phoneNumber: string;
  country: string;
  countryCode: string;
  ageBracket?: string;
  preferredLanguage?: string;
  focusAreas?: string[];
  selectedMentorIds?: string[];
  streak?: number;
  createdDate?: Date | string;
}

export interface UserProfileDocument {
  id: string;
  uid?: string;
  displayName: string;
  fullName?: string;
  firstName?: string;
  photoURL?: string | null;
  partnerId?: string;
  grade?: string;
  avatarUrl?: string | null;
  email: string;
  phoneNumber: string;
  country: string;
  countryCode: string;
  ageBracket?: string;
  preferredLanguage?: string;
  secondaryLanguage?: string;
  themePreference?: 'dark' | 'light';
  highContrast?: boolean;
  textSize?: 'normal' | 'large' | 'extra-large';
  dailyMessageNotificationsEnabled?: boolean;
  dailyMessageReadDates?: string[];
  birthdayMonth?: number | null;
  birthdayDay?: number | null;
  savedDailyMessages?: number[];
  focusAreas?: string[];
  selectedMentorIds?: string[];
  tourCompleted?: boolean;
  streak?: number;
  totalXp: number;
  streakDays: number;
  totalLyftsReceived?: number;
  totalLyftsSent?: number;
  completedCourses: string[];
  role: 'student' | 'mentor' | 'admin';
  subscriptionTier?: SubscriptionTier;
  createdAt: string | unknown;
  createdDate?: Date | string | unknown;
  updatedAt: string | unknown;
}

export interface PublicAppVideoDocument {
  title: string;
  url: string;
  posterUrl: string;
  durationSeconds: number;
  updatedAt?: string;
}

export interface UserOnboardingData {
  ageBracket: string;
  country: string;
  preferredLanguage: string;
  secondaryLanguage?: string;
  avatarUrl: string;
  focusAreas: string[];
  selectedMentorIds: string[];
}

export type AccessGroupType = 'partner' | 'subscriber' | 'lyftd';

export interface AccessCodeCheck {
  /** Partner whose custom theme applies; null for standard Lyft'd groups. */
  orgId: string | null;
  groupName: string;
  groupType: AccessGroupType;
}

export interface SponsorProfileDocument {
  orgId: string | null;
  groupId?: string;
  groupType?: AccessGroupType;
  sponsorName: string;
  subscriptionTier: SubscriptionTier;
  codeId: string;
}

export const COUNTRY_OPTIONS = [
  { name: 'United States', code: 'US', dialCode: '+1', flag: '🇺🇸' },
  { name: 'Australia', code: 'AU', dialCode: '+61', flag: '🇦🇺' },
  { name: 'United Kingdom', code: 'GB', dialCode: '+44', flag: '🇬🇧' },
  { name: 'Canada', code: 'CA', dialCode: '+1', flag: '🇨🇦' },
  { name: 'Ghana', code: 'GH', dialCode: '+233', flag: '🇬🇭' },
  { name: 'Kenya', code: 'KE', dialCode: '+254', flag: '🇰🇪' },
  { name: 'Nigeria', code: 'NG', dialCode: '+234', flag: '🇳🇬' },
  { name: 'South Africa', code: 'ZA', dialCode: '+27', flag: '🇿🇦' },
  { name: 'New Zealand', code: 'NZ', dialCode: '+64', flag: '🇳🇿' },
  { name: 'India', code: 'IN', dialCode: '+91', flag: '🇮🇳' },
  { name: 'Germany', code: 'DE', dialCode: '+49', flag: '🇩🇪' },
  { name: 'Jamaica', code: 'JM', dialCode: '+1-876', flag: '🇯🇲' }
];

const LOCAL_STORAGE_KEY_USER = 'belyftd_user_profile';
const LOCAL_STORAGE_KEY_ACTIVE_USER = 'belyftd_user';
const LOCAL_STORAGE_KEY_UID = 'belyftd_user_uid';
const LOCAL_STORAGE_KEY_REGISTERED = 'belyftd_user_registered';
const LOCAL_STORAGE_KEY_COMPLETED = 'belyftd_completed_courses';
const LOCAL_STORAGE_KEY_LAST_COMPLETION_DATE = 'belyftd_last_completion_date';
const LOCAL_STORAGE_KEY_LAST_COMPLETION_TS = 'belyftd_last_completion_timestamp';

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  private readonly courseReadingCache = new Map<string, Promise<{content: string; title: string; languageCode: string}>>();
  private app: FirebaseApp | null = null;
  private db: Firestore | null = null;
  private auth: Auth | null = null;
  private storage: FirebaseStorage | null = null;
  private resolveAuthStateReady!: () => void;
  private readonly authStateReady = new Promise<void>(resolve => {
    this.resolveAuthStateReady = resolve;
  });

  // Reactive state signals
  readonly currentUser = signal<User | null>(null);
  readonly subscriptionTier = signal<SubscriptionTier | 0>(0);
  readonly userProfile = signal<UserProfileDocument | null>(null);
  readonly hasRegisteredUser = signal<boolean>(false);
  readonly isLoggedIn = computed(() => this.currentUser() !== null);
  readonly hasActiveSession = computed(() => this.isLoggedIn());
  readonly isConnected = signal<boolean>(false);
  readonly isUsingLocalStorageFallback = signal<boolean>(false);
  readonly authLoading = signal<boolean>(true);
  readonly errorMessage = signal<string | null>(null);

  // Deep-link notification target course signal
  readonly targetCourseIdFromNotification = signal<string | null>(null);
  readonly streakUpdateEvent = signal<{streak: number; timestamp: string; isNewDay: boolean; dateStr: string} | null>(null);

  constructor() {
    this._initFirebase();
    this._loadLocalStorageFallback();
    this._checkUrlForCourseDeepLink();
  }

  async getCourseUnit(moduleId: string, unitId: string): Promise<CourseUnitDocument | null> {
    try {
      const snapshot = await getDoc(doc(this._requireFirestore(), 'modules', moduleId, 'units', unitId));
      if (!snapshot.exists()) return null;
      const reading = await this.getCourseReadingTranslation(moduleId, unitId, 'en');
      return {...snapshot.data(), id: snapshot.id, moduleId, unitId, title: reading.title || snapshot.data()['title'],
        textContent: reading.content} as CourseUnitDocument;
    } catch (error) {
      console.warn('[v0] Unable to load course unit:', error);
      return null;
    }
  }

  async getStorageDownloadUrl(path: string): Promise<string | null> {
    try {
      if (!this.storage && this.app) {
        this.storage = getStorage(this.app, `gs://${environment.firebase.storageBucket}`);
      }
      if (!this.storage) return null;
      return await getDownloadURL(ref(this.storage, path));
    } catch (error) {
      console.warn('[v0] Firebase media URL unavailable:', path, error);
      return null;
    }
  }

  async getPublicAppVideo(videoId: string): Promise<PublicAppVideoDocument | null> {
    const snapshot = await getDoc(doc(this._requireFirestore(), 'appConfig', 'media'));
    const videos = snapshot.data()?.['videos'];
    if (!snapshot.exists() || !videos || typeof videos !== 'object') return null;
    const record = (videos as Record<string, unknown>)[videoId];
    if (!record || typeof record !== 'object') return null;
    const video = record as Partial<PublicAppVideoDocument>;
    return typeof video.title === 'string' && typeof video.url === 'string' && typeof video.posterUrl === 'string'
      && typeof video.durationSeconds === 'number'
      ? video as PublicAppVideoDocument
      : null;
  }

  waitForAuthStateReady(): Promise<void> {
    return this.authStateReady;
  }

  /** Validates a code before sign-in and returns the group it is locked to (null if invalid). */
  async checkSponsorCode(code: string): Promise<AccessCodeCheck | null> {
    if (!this.app) throw new Error('Code verification is temporarily unavailable.');
    const check = httpsCallable<{code: string}, Partial<AccessCodeCheck> & {valid: boolean}>(
      getFunctions(this.app, 'us-central1'), 'checkSponsorCode'
    );
    const {data} = await check({code: code.trim().toUpperCase()});
    if (data.valid !== true || typeof data.groupName !== 'string') return null;
    return {
      orgId: typeof data.orgId === 'string' ? data.orgId : null,
      groupName: data.groupName,
      groupType: data.groupType ?? (data.orgId ? 'partner' : 'subscriber'),
    };
  }

  async redeemSponsorCode(code: string): Promise<SponsorProfileDocument> {
    const user = this.currentUser();
    if (!user) throw new Error('Sign in before redeeming a sponsor code.');

    const redeem = httpsCallable<
      {code: string},
      SponsorProfileDocument
    >(getFunctions(this.app ?? undefined, 'us-central1'), 'redeemSponsorCode');
    const result = await redeem({code: code.trim().toUpperCase()});
    await user.getIdToken(true);
    await this.getCurrentSubscriptionTier(true);
    return result.data;
  }

  async getSponsorProfile(uid: string): Promise<SponsorProfileDocument | null> {
    const profile = await getDoc(doc(this._requireFirestore(), 'sponsorProfiles', uid));
    return profile.exists() ? profile.data() as SponsorProfileDocument : null;
  }

  async getPartner(partnerId: string): Promise<Tier4PartnerDocument | null> {
    try {
      const partner = await getDoc(doc(this._requireFirestore(), 'partners', partnerId.trim().toLowerCase()));
      return partner.exists() ? {...partner.data(), id: partner.id} as Tier4PartnerDocument : null;
    } catch (error) {
      console.warn('[FirebaseService] Unable to load partner branding:', error);
      return null;
    }
  }

  async getCourseMediaUrl(
    moduleId: string,
    unitId: string,
    mediaType: CourseMediaType,
    avatarId: string,
    extension: string
  ): Promise<string> {
    const path = buildCourseMediaStoragePath(moduleId, unitId, mediaType, avatarId, extension);
    return this.getCourseMediaUrlFromPath(path);
  }

  async getCourseMediaUrlFromPath(storagePath: string): Promise<string> {
    const bucketUriPrefix = `gs://${environment.firebase.storageBucket}/`;
    const path = storagePath.startsWith(bucketUriPrefix)
      ? storagePath.slice(bucketUriPrefix.length)
      : storagePath;
    const tier1 = /^audio\/modules\/module-(\d{2})\/unit-(\d{2})\/([A-Za-z0-9-]+)\.mp3$/.exec(path);
    let moduleId = '';
    let unitId = '';
    let mediaType: CourseMediaType | '' = '';
    let normalizedPath = '';
    if (tier1) {
      const moduleNumber = Number(tier1[1]);
      const unitNumber = Number(tier1[2]);
      if (moduleNumber < 1 || moduleNumber > 5 || unitNumber < 1) {
        throw new Error('Tiered course media must use a live Tier 1 audio path.');
      }
      moduleId = `module-${moduleNumber}`;
      unitId = `unit-${unitNumber}`;
      mediaType = 'audio';
      normalizedPath = path;
    } else {
      const [root, legacyModuleId, legacyUnitId, legacyMediaType, fileName, ...extraSegments] = path.split('/');
      const extensionSeparator = fileName?.lastIndexOf('.') ?? -1;
      if (
        root !== 'course-content' ||
        !legacyModuleId ||
        !legacyUnitId ||
        !fileName ||
        extraSegments.length > 0 ||
        (legacyMediaType !== 'audio' && legacyMediaType !== 'video') ||
        extensionSeparator < 1
      ) {
        throw new Error('Tiered course media must use the configured course-content Storage path.');
      }
      moduleId = legacyModuleId;
      unitId = legacyUnitId;
      mediaType = legacyMediaType;
      normalizedPath = buildCourseMediaStoragePath(
        moduleId,
        unitId,
        mediaType,
        fileName.slice(0, extensionSeparator),
        fileName.slice(extensionSeparator + 1)
      );
    }
    const user = this.currentUser();
    if (!user) throw new Error('Sign in before requesting course media.');
    const getSignedUrl = httpsCallable<
      {moduleId: string; unitId: string; mediaType: CourseMediaType; storagePath: string},
      {url: string}
    >(getFunctions(this.app ?? undefined, 'us-central1'), 'getCourseMediaUrl');
    const payload = {moduleId, unitId, mediaType: mediaType as CourseMediaType, storagePath: normalizedPath};
    try {
      return (await getSignedUrl(payload)).data.url;
    } catch (error: unknown) {
      // The server reads the tier from the ID-token claim, which stays stale until the token refreshes after a tier change.
      if ((error as {code?: string})?.code !== 'functions/permission-denied') throw error;
      await user.getIdToken(true);
      return (await getSignedUrl(payload)).data.url;
    }
  }

  async getFirstStorageDownloadUrl(paths: string[]): Promise<string | null> {
    for (const path of paths) {
      const url = await this.getStorageDownloadUrl(path);
      if (url) return url;
    }
    return null;
  }

  async listStorageFiles(prefix: string): Promise<{name: string; path: string; url: string}[]> {
    try {
      if (!this.storage && this.app) {
        this.storage = getStorage(this.app, `gs://${environment.firebase.storageBucket}`);
      }
      if (!this.storage) return [];
      const results: {name: string; path: string; url: string}[] = [];
      const visit = async (folder: StorageReference): Promise<void> => {
        const listing = await listAll(folder);
        for (const item of listing.items) {
          results.push({name: item.name, path: item.fullPath, url: await getDownloadURL(item)});
        }
        for (const subfolder of listing.prefixes) await visit(subfolder);
      };
      await visit(ref(this.storage, prefix));
      return results;
    } catch (error) {
      console.warn('[v0] Firebase module discovery unavailable:', prefix, error);
      return [];
    }
  }

  async getStorageDownloadUrlByName(prefix: string, nameFragment: string): Promise<string | null> {
    try {
      if (!this.storage && this.app) {
        this.storage = getStorage(this.app, `gs://${environment.firebase.storageBucket}`);
      }
      if (!this.storage) return null;
      const result = await listAll(ref(this.storage, prefix));
      const match = result.items.find((item) => item.name.toLowerCase().includes(nameFragment.toLowerCase()));
      return match ? await getDownloadURL(match) : null;
    } catch (error) {
      console.warn('[v0] Firebase media discovery unavailable:', prefix, error);
      return null;
    }
  }

  /**
   * Initializes the Firebase v10+ app and services
   */
  private _initFirebase(): void {
    try {
      this.app = getApps().length ? getApp() : initializeApp(environment.firebase);
      this.auth = getAuth(this.app);
      if (typeof window !== 'undefined') {
        try {
          this.db = initializeFirestore(this.app, {
            localCache: persistentLocalCache({tabManager: persistentMultipleTabManager()}),
          });
        } catch (error) {
          console.warn('[FirebaseService] Persistent Firestore cache unavailable; using the default cache.', error);
          this.db = getFirestore(this.app);
        }
      } else {
        this.db = getFirestore(this.app);
      }
      this.storage = getStorage(this.app, `gs://${environment.firebase.storageBucket}`);

      this.isConnected.set(true);
      this.isUsingLocalStorageFallback.set(false);

      // Listen to Auth State
      onAuthStateChanged(this.auth, async (user) => {
        this.currentUser.set(user);
        this._watchSponsorTier(user);
        if (user) {
          try {
            await this.getCurrentSubscriptionTier();
          } catch (error) {
            this.subscriptionTier.set(0);
            console.error('[FirebaseService] Unable to read subscription tier claim:', error);
          }
          void this._persistActiveSession(user);
          await this._fetchUserProfile(user.uid);
        } else {
          this.subscriptionTier.set(0);
          this.hasRegisteredUser.set(false);
          this.userProfile.set(null);
          this._clearActiveSession();
        }
        this._finishAuthLoading();
      });
    } catch (err: unknown) {
      console.warn('[FirebaseService] Firebase initialization notice, activating LocalStorage fallback:', err);
      this.isConnected.set(false);
      this.isUsingLocalStorageFallback.set(true);
      this._finishAuthLoading();
      this._loadLocalStorageFallback();
    }
  }

  private _finishAuthLoading(): void {
    this.authLoading.set(false);
    this.resolveAuthStateReady();
  }

  async saveUserProfile(userData: UserProfileDocument): Promise<void> {
    const db = this._requireFirestore();
    const now = new Date().toISOString();
    const firestoreProfile = {
      ...userData,
      fullName: userData.fullName || userData.displayName,
      streak: userData.streak ?? userData.streakDays,
      createdDate: userData.createdDate || serverTimestamp(),
      createdAt: userData.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await setDoc(doc(db, 'users', userData.id), firestoreProfile, { merge: true });

    const cachedProfile: UserProfileDocument = {
      ...userData,
      fullName: userData.fullName || userData.displayName,
      streak: userData.streak ?? userData.streakDays,
      createdDate: userData.createdDate || now,
      createdAt: typeof userData.createdAt === 'string' ? userData.createdAt : now,
      updatedAt: now
    };
    this._saveLocalStorageUserProfile(cachedProfile);
    if (typeof window !== 'undefined') {
      const user = this.currentUser();
      if (user && user.uid === userData.id) {
        await this._persistActiveSession(user);
      } else {
        this._storeActiveSession(userData.id || userData.email, null);
      }
      localStorage.setItem(LOCAL_STORAGE_KEY_UID, userData.id);
    }
    this.userProfile.set(cachedProfile);
  }

  async completeUserOnboarding(onboardingData: UserOnboardingData): Promise<void> {
    const user = this.currentUser();
    if (!user || !this.db) {
      throw new Error('Sign in is required to save onboarding details.');
    }

    const currentProfile = this.userProfile();
    const fullName = currentProfile?.fullName || currentProfile?.displayName || user.displayName || '';
    const now = new Date().toISOString();
    const updatedProfile: UserProfileDocument = {
      ...(currentProfile ?? {
        id: user.uid,
        displayName: fullName || user.email || 'Lyftd member',
        email: user.email || '',
        phoneNumber: user.phoneNumber || '',
        country: onboardingData.country,
        countryCode: '',
        totalXp: 350,
        streakDays: 1,
        completedCourses: this._getLocalStorageCompletedCourses(),
        role: 'student' as const,
        createdAt: now,
        updatedAt: now
      }),
      ...onboardingData,
      tourCompleted: currentProfile?.tourCompleted ?? false,
      id: user.uid,
      uid: user.uid,
      displayName: fullName || user.email || 'Lyftd member',
      fullName,
      updatedAt: now
    };

    const {createdAt, createdDate, ...profileFields} = updatedProfile;
    await setDoc(doc(this.db, 'users', user.uid), {
      ...profileFields,
      createdAt: createdAt || serverTimestamp(),
      createdDate: createdDate || serverTimestamp(),
      updatedAt: serverTimestamp()
    }, {merge: true});

    this._saveLocalStorageUserProfile(updatedProfile);
    this.userProfile.set(updatedProfile);
    this.hasRegisteredUser.set(true);
    if (typeof window !== 'undefined') {
      await this._persistActiveSession(user);
      localStorage.setItem(LOCAL_STORAGE_KEY_REGISTERED, 'true');
    }
  }

  /** Saves profile preferences locally first, then confirms whether Firestore sync succeeded. */
  async savePreferenceFields(fields: Partial<Pick<UserProfileDocument,
    'preferredLanguage' | 'secondaryLanguage' | 'birthdayMonth' | 'birthdayDay' | 'savedDailyMessages' |
    'themePreference' | 'highContrast' | 'textSize' | 'dailyMessageNotificationsEnabled' | 'dailyMessageReadDates'>>): Promise<boolean> {
    const current = this.userProfile();
    if (current) {
      const updated = {...current, ...fields, updatedAt: new Date().toISOString()};
      this.userProfile.set(updated);
      this._saveLocalStorageUserProfile(updated);
    }

    const user = this.currentUser();
    if (!user || user.isAnonymous || !this.db) return false;
    try {
      await setDoc(doc(this.db, 'users', user.uid), {
        ...fields,
        updatedAt: serverTimestamp(),
      }, {merge: true});
      return true;
    } catch (error) {
      console.warn('[FirebaseService] Preference save kept locally:', error);
      return false;
    }
  }

  /** Saves an onboarding draft as the learner edits it, so closing or reloading the wizard does not discard changes. */
  async saveUserOnboardingDraft(fields: Partial<UserOnboardingData>): Promise<void> {
    const user = this.currentUser();
    if (!user || user.isAnonymous || !this.db) throw new Error('Sign in is required to save profile changes.');
    await setDoc(doc(this.db, 'users', user.uid), {
      ...fields,
      id: user.uid,
      uid: user.uid,
      updatedAt: serverTimestamp(),
    }, {merge: true});
    const profile = this.userProfile();
    if (profile) {
      const updated = {...profile, ...fields, updatedAt: new Date().toISOString()};
      this.userProfile.set(updated);
      this._saveLocalStorageUserProfile(updated);
    }
  }

  /** Stores a public FAQ question. Callers fall back to email when Firestore is unavailable. */
  async submitFaqQuestion(entry: {question: string; name: string; email: string}): Promise<void> {
    const question = entry.question.trim();
    if (!question || !this.db) throw new Error('Question storage is unavailable.');
    await setDoc(doc(collection(this.db, 'faq_questions')), {
      question: question.slice(0, 2000),
      name: entry.name.trim().slice(0, 120),
      email: entry.email.trim().slice(0, 200),
      createdAt: serverTimestamp(),
    });
  }

  async markAppTourCompleted(): Promise<void> {
    const user = this.currentUser();
    if (!user || !this.db) {
      throw new Error('Sign in is required to save tour progress.');
    }

    await updateDoc(doc(this.db, 'users', user.uid), {
      tourCompleted: true,
      updatedAt: serverTimestamp()
    });

    const profile = this.userProfile();
    if (profile) this.userProfile.set({...profile, tourCompleted: true});
    if (typeof window !== 'undefined') localStorage.setItem('tourCompleted', 'true');
  }

  async loadUserProfileForSession(): Promise<UserProfileDocument | null> {
    const authUser = this.currentUser();
    const activeSession = this._getActiveSessionUid() || authUser?.uid || null;

    if (!activeSession) {
      const guestProfile = this.userProfile() || this._getLocalStorageUserProfile();
      this.userProfile.set(guestProfile);
      return guestProfile;
    }

    const localProfile = this._getLocalStorageUserProfile();
    const cacheMatches = localProfile.id === activeSession || localProfile.email === activeSession;
    if (cacheMatches) this.userProfile.set(localProfile);

    if (!this.db) return cacheMatches ? localProfile : null;

    try {
      const profileSnapshot = activeSession.includes('@')
        ? await getDocs(query(collection(this.db, 'users'), where('email', '==', activeSession), limit(1)))
        : null;
      const profileDoc = profileSnapshot?.docs[0] || await getDoc(doc(this.db, 'users', activeSession));
      if (!profileDoc.exists()) return cacheMatches ? localProfile : null;

      const profile = { ...profileDoc.data(), id: profileDoc.id } as UserProfileDocument;
      this._saveLocalStorageUserProfile(profile);
      this.userProfile.set(profile);
      return profile;
    } catch (err) {
      console.warn('[FirebaseService] Session profile fetch fallback:', err);
      return cacheMatches ? localProfile : null;
    }
  }

  async getCourses(): Promise<CourseDocument[]> {
    const snapshot = await getDocs(collection(this._requireFirestore(), 'courses'));
    return snapshot.docs.map(courseDoc => ({ ...courseDoc.data(), id: courseDoc.id } as CourseDocument));
  }

  async getCourseById(id: string): Promise<CourseDocument | null> {
    const courseDoc = await getDoc(doc(this._requireFirestore(), 'courses', id));
    return courseDoc.exists()
      ? { ...courseDoc.data(), id: courseDoc.id } as CourseDocument
      : null;
  }

  async getCurrentSubscriptionTier(forceRefresh = false): Promise<SubscriptionTier | 0> {
    const user = this.currentUser();
    if (!user) {
      this.subscriptionTier.set(0);
      return 0;
    }

    const claim = (await getIdTokenResult(user, forceRefresh)).claims['subscriptionTier'];
    const tier = claim === 1 || claim === 2 || claim === 3 || claim === 4 ? claim : 0;
    this.subscriptionTier.set(tier);
    return tier;
  }

  async getModuleCatalog(): Promise<CurriculumModule[]> {
    const snapshot = await getDocs(collection(this._requireFirestore(), 'moduleCatalog'));
    return snapshot.docs.map(document => {
      const data = document.data() as Partial<CurriculumModule>;
      const units = Array.isArray(data.units) ? data.units.map(unit => ({
        id: unit.id,
        title: unit.title,
        hasText: unit.hasText,
        hasMedia: unit.hasMedia,
        description: unit.description,
      })) : [];
      return {...data, id: document.id, units} as CurriculumModule;
    });
  }

  async getModuleUnits(moduleId: string): Promise<ModuleUnitDocument[]> {
    if (!this.currentUser()) return [];

    const tier = await this.getCurrentSubscriptionTier();
    if (!canAccessModule(tier, moduleId)) return [];
    const units = await getDocs(collection(this._requireFirestore(), 'modules', moduleId, 'units'));
    return units.docs.map(unitDoc => ({
      ...Object.fromEntries(Object.entries(unitDoc.data()).filter(([key]) => !['textContent', 'content'].includes(key))),
      id: unitDoc.id
    } as ModuleUnitDocument));
  }

  async getModuleUnit(moduleId: string, unitId: string, languageCode = 'en'): Promise<ModuleUnitDocument | null> {
    if (!this.currentUser()) return null;
  const mId = String(moduleId).trim();
  const uId = String(unitId).trim();
  const unitDoc = await getDoc(doc(this._requireFirestore(), 'modules', mId, 'units', uId));
  if (!unitDoc.exists()) return null;
  const data = unitDoc.data() as Partial<ModuleUnitDocument>;
  const storedText = typeof data.content === 'string' ? data.content : (data.textContent ?? '');
  try {
    const reading = await this.getCourseReadingTranslation(mId, uId, languageCode);
    return {...data, id: unitDoc.id, title: reading.title || data.title, textContent: reading.content,
      translationLanguageCode: reading.languageCode} as ModuleUnitDocument;
  } catch (error: unknown) {
    console.error(`[FirebaseService] Translated reading unavailable for ${mId}/${uId}; using stored text.`, error);
    return {...data, id: unitDoc.id, textContent: storedText} as ModuleUnitDocument;
  }
  }

  async getCourseReadingTranslation(moduleId: string, unitId: string, languageCode = 'en'):
    Promise<{content: string; title: string; languageCode: string}> {
    if (!courseReadingLanguageForCode(languageCode)) languageCode = 'en';
    const uid = this.currentUser()?.uid ?? 'anonymous';
    const key = `${uid}/${this.subscriptionTier()}/${moduleId}/${unitId}/${languageCode}`;
    const cached = this.courseReadingCache.get(key);
    if (cached) return cached;
    const read = httpsCallable<{moduleId: string; unitId: string; languageCode: string},
      {content: string; title?: string; languageCode?: string}>(
      getFunctions(this.app ?? undefined, 'us-central1'), 'getCourseReadingContent');
    const request = read({moduleId, unitId, languageCode}).then(result => ({
      content: result.data.content,
      title: result.data.title ?? '',
      languageCode: result.data.languageCode ?? 'en',
    })).catch(error => { this.courseReadingCache.delete(key); throw error; });
    this.courseReadingCache.set(key, request);
    return request;
  }

  async getDailyAffirmationsCache(daysCount: number): Promise<DailyAffirmationDocument[]> {
    const count = Math.max(0, Math.floor(daysCount));
    if (count === 0) return [];

    const now = new Date();
    const today = [now.getFullYear(), String(now.getMonth() + 1).padStart(2, '0'), String(now.getDate()).padStart(2, '0')].join('-');

    const affirmationsQuery = query(
      collection(this._requireFirestore(), 'dailyAffirmations'),
      where('date', '>=', today),
      orderBy('date', 'asc'),
      limit(count)
    );
    const snapshot = await getDocs(affirmationsQuery);
    return snapshot.docs.map(affirmationDoc => ({
      ...affirmationDoc.data(),
      id: affirmationDoc.id
    } as DailyAffirmationDocument));
  }

  async getMentorsByAgeBracket(bracket: string): Promise<MentorDocument[]> {
    return PRODUCTION_MENTORS
      .filter(mentor => !mentor.ageBrackets?.length || mentor.ageBrackets.includes(bracket))
      .map(mentor => ({...mentor, ageBrackets: mentor.ageBrackets ?? []}));
  }

  async getPartners(): Promise<Tier4PartnerDocument[]> {
    const snapshot = await getDocs(query(collection(this._requireFirestore(), 'partners'), where('active', '==', true)));
    return snapshot.docs
      .map(partnerDoc => ({...partnerDoc.data(), id: partnerDoc.id} as Tier4PartnerDocument))
      .sort((a, b) => (a.organizationName || a.id).localeCompare(b.organizationName || b.id));
  }

  async listTier4Partners(): Promise<Tier4PartnerDocument[]> {
    const snapshot = await getDocs(collection(this._requireFirestore(), 'partners'));
    return snapshot.docs
      .map(partnerDoc => ({...partnerDoc.data(), id: partnerDoc.id} as Tier4PartnerDocument))
      .sort((a, b) => (a.organizationName || a.id).localeCompare(b.organizationName || b.id));
  }

  async getTier4Partner(id: string): Promise<Tier4PartnerDocument | null> {
    try {
      const snapshot = await getDoc(doc(this._requireFirestore(), 'partners', id));
      return snapshot.exists() ? ({...snapshot.data(), id: snapshot.id} as Tier4PartnerDocument) : null;
    } catch (error) {
      console.warn('[FirebaseService] Unable to load partner:', error);
      return null;
    }
  }

  async saveTier4Partner(partner: Tier4PartnerDocument): Promise<void> {
    await setDoc(doc(this._requireFirestore(), 'partners', partner.id), partner, {merge: true});
  }

  private _requireFirestore(): Firestore {
    if (!this.db) {
      throw new Error('Firestore is unavailable because Firebase failed to initialize.');
    }
    return this.db;
  }

  async loginWithGoogle(): Promise<{success: boolean; message: string}> {
    this.errorMessage.set(null);
    if (!this.auth || !this.db) {
      return {success: false, message: 'Firebase is unavailable. Check your connection and try again.'};
    }

    let user: User;
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({prompt: 'select_account'});
      user = (await signInWithPopup(this.auth, provider)).user;
    } catch (err: unknown) {
      // The popup can report closed/cancelled after Google has already signed the user in.
      const signedInUser = this.auth.currentUser;
      if (!signedInUser || signedInUser.isAnonymous) return this._googleSignInFailure(err);
      user = signedInUser;
    }

    this.currentUser.set(user);
    await this._persistActiveSession(user);
    try {
      const userRef = doc(this.db, 'users', user.uid);
      const userSnapshot = await getDoc(userRef);
      let profile: UserProfileDocument;

      if (userSnapshot.exists()) {
        const data = userSnapshot.data() as Partial<UserProfileDocument>;
        profile = {
          ...data,
          id: user.uid,
          uid: user.uid,
          displayName: data.displayName || data.fullName || user.displayName || user.email || 'Lyftd member',
          fullName: data.fullName || data.displayName || user.displayName || '',
          email: data.email || user.email || '',
          avatarUrl: data.avatarUrl || user.photoURL,
          phoneNumber: data.phoneNumber || '',
          country: data.country || '',
          countryCode: data.countryCode || '',
          streak: data.streak ?? data.streakDays ?? 1,
          totalXp: data.totalXp ?? 350,
          streakDays: data.streakDays ?? data.streak ?? 1,
          completedCourses: data.completedCourses || this._getLocalStorageCompletedCourses(),
          role: data.role || 'student',
          createdAt: data.createdAt || new Date().toISOString(),
          createdDate: data.createdDate || new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
      } else {
        const fullName = user.displayName || user.email?.split('@')[0] || 'Lyftd member';
        profile = {
          id: user.uid,
          uid: user.uid,
          displayName: fullName,
          fullName,
          email: user.email || '',
          avatarUrl: user.photoURL,
          phoneNumber: user.phoneNumber || '',
          country: '',
          countryCode: '',
          streak: 1,
          totalXp: 350,
          streakDays: 1,
          completedCourses: this._getLocalStorageCompletedCourses(),
          role: 'student',
          createdAt: serverTimestamp(),
          createdDate: new Date(),
          updatedAt: serverTimestamp()
        };
        await setDoc(userRef, profile, {merge: true});
      }

      this._saveLocalStorageUserProfile(profile);
      this.userProfile.set(profile);
      this.hasRegisteredUser.set(true);
      this.isUsingLocalStorageFallback.set(false);
      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_KEY_REGISTERED, 'true');
      }
    } catch (error) {
      // Signed in already; the auth listener will retry the profile load, so don't bounce back to sign-in.
      console.warn('[FirebaseService] Google profile sync deferred:', error);
      void this._fetchUserProfile(user.uid);
    }
    return {success: true, message: 'Signed in with Google.'};
  }

  private _googleSignInFailure(err: unknown): {success: false; message: string} {
    console.error('[FirebaseService] Google sign-in failed:', err);
    const code = typeof err === 'object' && err !== null && 'code' in err
      ? String((err as {code: unknown}).code)
      : '';
    const message = code === 'auth/popup-closed-by-user'
      ? 'Google sign-in was cancelled.'
      : code === 'auth/unauthorized-domain'
        ? 'This domain is not authorized for Google sign-in in Firebase Authentication.'
        : 'Google sign-in could not be completed. Check your connection and try again.';
    this.errorMessage.set(message);
    return {success: false, message};
  }

  private async _persistActiveSession(user: User): Promise<void> {
    if (typeof window === 'undefined') return;
    try {
      const sessionToken = await user.getIdToken();
      this._storeActiveSession(user.uid, sessionToken);
      localStorage.setItem(LOCAL_STORAGE_KEY_UID, user.uid);
    } catch (error) {
      console.warn('[FirebaseService] Could not persist Firebase session token:', error);
      this._storeActiveSession(user.uid, null);
    }
  }

  private _storeActiveSession(uid: string, sessionToken: string | null): void {
    if (typeof window === 'undefined') return;
    localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE_USER, JSON.stringify({uid, sessionToken}));
  }

  private _getActiveSessionUid(): string | null {
    if (typeof window === 'undefined') return null;
    const storedSession = localStorage.getItem(LOCAL_STORAGE_KEY_ACTIVE_USER);
    if (!storedSession) return null;
    try {
      const parsed = JSON.parse(storedSession) as {uid?: string};
      return parsed.uid || storedSession;
    } catch {
      return storedSession;
    }
  }

  async signInUser(email: string, password: string): Promise<{ success: boolean; message: string }> {
    this.errorMessage.set(null);
    if (!this.auth) {
      return { success: false, message: 'Sign-in is unavailable. Please try again later.' };
    }

    try {
      const credential = await signInWithEmailAndPassword(this.auth, email.trim(), password);
      this.currentUser.set(credential.user);
      await this._persistActiveSession(credential.user);
      await this._fetchUserProfile(credential.user.uid);

      if (!this.userProfile()) {
        const cachedProfile = this._getCachedProfileForUser(credential.user.uid);
        const profile: UserProfileDocument = cachedProfile ?? {
          id: credential.user.uid,
          displayName: credential.user.displayName || email.trim().split('@')[0],
          fullName: credential.user.displayName || email.trim().split('@')[0],
          email: credential.user.email || email.trim(),
          phoneNumber: '',
          country: '',
          countryCode: '',
          streak: 1,
          totalXp: 350,
          streakDays: 1,
          completedCourses: this._getLocalStorageCompletedCourses(),
          role: 'student',
          createdAt: new Date().toISOString(),
          createdDate: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        };
        await this.saveUserProfile({...profile, id: credential.user.uid});
      }

      return { success: true, message: 'Signed in successfully.' };
    } catch (err: unknown) {
      console.warn('[FirebaseService] Sign-in failed:', err);
      const errorCode = typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code: unknown}).code)
        : '';
      const message = errorCode === 'auth/user-not-found' || errorCode === 'auth/invalid-credential'
        ? 'No Firebase account was found for these credentials. If registration previously saved only on this device, create the account again while online.'
        : errorCode === 'auth/operation-not-allowed'
          ? 'Email/password sign-in is disabled in Firebase Authentication. Enable that provider in Firebase Console.'
          : errorCode === 'permission-denied' || errorCode === 'firestore/permission-denied'
            ? 'You signed in, but Firestore denied profile access. Check the users/{uid} security rule.'
            : 'Unable to sign in or sync your profile. Check your email, password, connection, and Firebase configuration.';
      this.errorMessage.set(message);
      return { success: false, message };
    }
  }

  /**
   * Registers a new user with Phone, Email, Country, and display name
   */
  async registerUser(data: UserRegistrationData): Promise<{ success: boolean; message?: string }> {
    this.errorMessage.set(null);
    const fullName = data.fullName?.trim() || data.displayName?.trim() || 'Lyftd Leader';

    // Fallback registration if offline or Firebase disconnected
    if (!this.auth || !this.db || this.isUsingLocalStorageFallback()) {
      const localProfile: UserProfileDocument = {
        id: 'local_user_' + Date.now(),
        displayName: fullName,
        fullName,
        email: data.email,
        phoneNumber: `${data.countryCode} ${data.phoneNumber}`,
        country: data.country,
        countryCode: data.countryCode,
        ageBracket: data.ageBracket,
        streak: data.streak ?? 1,
        totalXp: 350,
        streakDays: data.streak ?? 1,
        completedCourses: this._getLocalStorageCompletedCourses(),
        role: 'student',
        createdAt: new Date().toISOString(),
        createdDate: data.createdDate || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this._saveLocalStorageUserProfile(localProfile);
      this.hasRegisteredUser.set(false);
      this.userProfile.set(localProfile);
      return {
        success: false,
        message: 'Firebase is unavailable. Your details were saved on this device only; no online account was created.'
      };
    }

    try {
      const securePassword = data.password && data.password.length >= 6 ? data.password : 'BeLyftdLeader2026!';
      const activeUser = this.auth.currentUser?.email?.toLowerCase() === data.email.toLowerCase()
        ? this.auth.currentUser
        : null;
      const user = activeUser || (await createUserWithEmailAndPassword(this.auth, data.email, securePassword)).user;

      // Update Firebase Auth Display Name
      await updateProfile(user, {
        displayName: fullName
      });

      // Prepare Firestore User Document
      const userDoc: UserProfileDocument = {
        id: user.uid,
        displayName: fullName,
        fullName,
        email: data.email,
        phoneNumber: `${data.countryCode} ${data.phoneNumber}`.trim(),
        country: data.country,
        countryCode: data.countryCode,
        ageBracket: data.ageBracket,
        streak: data.streak ?? 1,
        totalXp: 350,
        streakDays: data.streak ?? 1,
        completedCourses: this._getLocalStorageCompletedCourses(),
        role: 'student',
        subscriptionTier: data.partnerId ? 4 : undefined,
        partnerId: data.partnerId,
        createdAt: serverTimestamp(),
        createdDate: data.createdDate || new Date(),
        updatedAt: serverTimestamp()
      };

      await this.saveUserProfile(userDoc);
      if (typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_KEY_REGISTERED, 'true');
      }
      this.hasRegisteredUser.set(true);

      return { success: true, message: 'Account registered and synced with Firebase Firestore!' };
    } catch (err: unknown) {
      console.error('[FirebaseService] Registration error:', err);
      const errorCode = typeof err === 'object' && err !== null && 'code' in err
        ? String((err as {code: unknown}).code)
        : '';
      const activeUser = this.auth?.currentUser?.email?.toLowerCase() === data.email.toLowerCase()
        ? this.auth.currentUser
        : null;
      
      const fallbackProfile: UserProfileDocument = {
        id: activeUser?.uid || 'fallback_user_' + Date.now(),
        displayName: fullName,
        fullName,
        email: data.email,
        phoneNumber: `${data.countryCode} ${data.phoneNumber}`,
        country: data.country,
        countryCode: data.countryCode,
        ageBracket: data.ageBracket,
        streak: data.streak ?? 1,
        totalXp: 350,
        streakDays: data.streak ?? 1,
        completedCourses: this._getLocalStorageCompletedCourses(),
        role: 'student',
        createdAt: new Date().toISOString(),
        createdDate: data.createdDate || new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      this._saveLocalStorageUserProfile(fallbackProfile);
      if (activeUser && typeof window !== 'undefined') {
        localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE_USER, fallbackProfile.id);
        localStorage.setItem(LOCAL_STORAGE_KEY_UID, fallbackProfile.id);
        localStorage.setItem(LOCAL_STORAGE_KEY_REGISTERED, 'true');
      }
      this.hasRegisteredUser.set(Boolean(activeUser));
      this.userProfile.set(fallbackProfile);

      const message = errorCode === 'auth/operation-not-allowed'
        ? 'Email/password sign-up is disabled in Firebase Authentication. Enable that provider in Firebase Console.'
        : errorCode === 'auth/email-already-in-use'
          ? 'An account already exists for this email. Switch to Sign In.'
          : errorCode === 'permission-denied' || errorCode === 'firestore/permission-denied'
            ? 'Firebase created your account, but Firestore denied the profile write. Check the users/{uid} security rule and retry.'
            : 'Firebase could not create the account or save its profile. Check your connection and Firebase configuration, then retry.';

      return {
        success: false,
        message
      };
    }
  }

  /**
   * Fast Anonymous Sign-In for instant guest testing
   */
  async signInAsGuest(): Promise<void> {
    if (!this.auth) {
      this._loadLocalStorageFallback();
      return;
    }
    try {
      await signInAnonymously(this.auth);
    } catch (err) {
      console.warn('[FirebaseService] Anonymous sign-in note:', err);
      this._loadLocalStorageFallback();
    }
  }

  /**
   * Signs out current user
   */
  async logout(): Promise<void> {
    if (this.auth) {
      try {
        await signOut(this.auth);
      } catch (err) {
        console.warn('Sign out err:', err);
      }
    }
    this.currentUser.set(null);
    this._clearActiveSession();
    this.hasRegisteredUser.set(false);
    this.userProfile.set(null);
  }

  private sponsorTierUnsubscribe: Unsubscribe | null = null;

  // When a partner changes tier, the server updates sponsorProfiles; refresh the token so new claims apply immediately.
  private _watchSponsorTier(user: User | null): void {
    this.sponsorTierUnsubscribe?.();
    this.sponsorTierUnsubscribe = null;
    if (!user || user.isAnonymous || !this.db) return;
    this.sponsorTierUnsubscribe = onSnapshot(
      doc(this.db, 'sponsorProfiles', user.uid),
      snapshot => {
        const tier = snapshot.data()?.['subscriptionTier'];
        if (snapshot.exists() && tier !== this.subscriptionTier() && this.currentUser()?.uid === user.uid) {
          void this.getCurrentSubscriptionTier(true).catch(error =>
            console.warn('[FirebaseService] Unable to refresh partner tier:', error));
        }
      },
      error => console.warn('[FirebaseService] Sponsor profile listener stopped:', error),
    );
  }

  private _clearActiveSession(): void {
    if (typeof window === 'undefined') return;
    localStorage.removeItem(LOCAL_STORAGE_KEY_ACTIVE_USER);
    localStorage.removeItem(LOCAL_STORAGE_KEY_UID);
    localStorage.removeItem(LOCAL_STORAGE_KEY_USER);
    localStorage.removeItem(LOCAL_STORAGE_KEY_REGISTERED);
    localStorage.removeItem('tourCompleted');
    localStorage.removeItem(LOCAL_STORAGE_KEY_COMPLETED);
    localStorage.removeItem(LOCAL_STORAGE_KEY_LAST_COMPLETION_DATE);
    localStorage.removeItem(LOCAL_STORAGE_KEY_LAST_COMPLETION_TS);
  }

  private _getCachedProfileForUser(uid: string): UserProfileDocument | null {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_USER);
      if (!stored) return null;
      const profile = JSON.parse(stored) as UserProfileDocument;
      return profile.id === uid || profile.email === this.currentUser()?.email ? profile : null;
    } catch (err) {
      console.warn('[FirebaseService] Cached user profile is invalid:', err);
      return null;
    }
  }

  /**
   * Fetches user profile from Firestore or falls back to LocalStorage
   */
  private async _fetchUserProfile(uid: string): Promise<void> {
    if (!this.db) {
      this.userProfile.set(this._getCachedProfileForUser(uid));
      return;
    }

    try {
      const userRef = doc(this.db, 'users', uid);
      const snapshot = await getDoc(userRef);

      if (snapshot.exists()) {
        const storedData = snapshot.data() as UserProfileDocument;
        const data: UserProfileDocument = {
          ...storedData,
          fullName: storedData.fullName || storedData.displayName,
          streak: storedData.streak ?? storedData.streakDays
        };
        if (typeof window !== 'undefined') {
          localStorage.setItem(LOCAL_STORAGE_KEY_ACTIVE_USER, uid);
        }
        this.userProfile.set(data);
        this._saveLocalStorageUserProfile(data);
      } else {
        const local = this._getCachedProfileForUser(uid);
        this.userProfile.set(local);
      }
    } catch (err) {
      console.warn('[FirebaseService] Firestore fetch fallback:', err);
      this.userProfile.set(this._getCachedProfileForUser(uid));
      this.isUsingLocalStorageFallback.set(true);
    }
  }

  /**
   * Synchronizes course completion to Firestore with LocalStorage mirror,
   * stores completion timestamp, and automatically updates/maintains the user's Streak Counter.
   */
  async recordCourseCompletion(courseId: string): Promise<void> {
    const now = new Date();
    const nowIso = now.toISOString();
    const todayStr = now.toISOString().split('T')[0]; // YYYY-MM-DD

    // 1. Always update LocalStorage completed list
    const currentCompleted = this._getLocalStorageCompletedCourses();
    if (!currentCompleted.includes(courseId)) {
      currentCompleted.push(courseId);
      this._saveLocalStorageCompletedCourses(currentCompleted);
    }

    // 2. Calculate and update streak based on completion timestamp
    let lastDateStr: string | null = null;
    if (typeof window !== 'undefined') {
      lastDateStr = localStorage.getItem(LOCAL_STORAGE_KEY_LAST_COMPLETION_DATE);
      localStorage.setItem(LOCAL_STORAGE_KEY_LAST_COMPLETION_DATE, todayStr);
      localStorage.setItem(LOCAL_STORAGE_KEY_LAST_COMPLETION_TS, nowIso);
    }

    const currentProfile = this.userProfile() || this._createDefaultLocalProfile();
    let currentStreak = currentProfile.streakDays || 0;
    let isNewConsecutiveDay = false;

    if (!lastDateStr) {
      // First completion recorded
      currentStreak = Math.max(1, currentStreak);
      isNewConsecutiveDay = true;
    } else if (lastDateStr === todayStr) {
      // Already completed today, maintain current streak
      if (currentStreak === 0) currentStreak = 1;
    } else {
      // Check if last completion was yesterday
      const lastDate = new Date(lastDateStr);
      const diffMs = now.getTime() - lastDate.getTime();
      const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

      if (diffDays === 1) {
        // Consecutive day streak increment!
        currentStreak += 1;
        isNewConsecutiveDay = true;
      } else if (diffDays > 1) {
        // Streak lapsed, reset to 1
        currentStreak = 1;
        isNewConsecutiveDay = true;
      } else {
        currentStreak = Math.max(1, currentStreak);
      }
    }

    const updatedProfile: UserProfileDocument = {
      ...currentProfile,
      streak: currentStreak,
      streakDays: currentStreak,
      totalXp: (currentProfile.totalXp || 350) + 100,
      completedCourses: currentCompleted,
      updatedAt: nowIso
    };

    this.userProfile.set(updatedProfile);
    this._saveLocalStorageUserProfile(updatedProfile);

    // Notify listeners of streak progress
    this.streakUpdateEvent.set({
      streak: currentStreak,
      timestamp: nowIso,
      isNewDay: isNewConsecutiveDay,
      dateStr: todayStr
    });

    console.log(`[FirebaseService] Course '${courseId}' completed at ${nowIso}. Streak updated to ${currentStreak} days.`);

    // 3. Sync to Firestore if authenticated and connected
    const user = this.currentUser();
    if (this.db && user) {
      try {
        const userRef = doc(this.db, 'users', user.uid);
        await updateDoc(userRef, {
          completedCourses: arrayUnion(courseId),
          streak: currentStreak,
          streakDays: currentStreak,
          lastCompletionTimestamp: serverTimestamp(),
          lastActiveDate: todayStr,
          updatedAt: serverTimestamp()
        });

        const progressDocRef = doc(this.db, 'users', user.uid, 'progress', encodeURIComponent(courseId));
        await setDoc(progressDocRef, {
          userId: user.uid,
          courseId,
          isCompleted: true,
          progressPercent: 100,
          completedAt: serverTimestamp()
        }, { merge: true });
      } catch (err) {
        console.warn('[FirebaseService] Cloud sync deferred (Saved to LocalStorage fallback):', err);
      }
    }
  }

  /** Reverses recordCourseCompletion for one unit. The streak is left alone because it reflects days of activity. */
  async removeCourseCompletion(courseId: string): Promise<void> {
    const remaining = this._getLocalStorageCompletedCourses().filter(id => id !== courseId);
    this._saveLocalStorageCompletedCourses(remaining);

    const currentProfile = this.userProfile() || this._createDefaultLocalProfile();
    const wasCompleted = (currentProfile.completedCourses ?? []).includes(courseId);
    const updatedProfile: UserProfileDocument = {
      ...currentProfile,
      totalXp: wasCompleted ? Math.max(0, (currentProfile.totalXp || 0) - 100) : currentProfile.totalXp,
      completedCourses: remaining,
      updatedAt: new Date().toISOString()
    };
    this.userProfile.set(updatedProfile);
    this._saveLocalStorageUserProfile(updatedProfile);

    const user = this.currentUser();
    if (!this.db || !user) return;
    try {
      await updateDoc(doc(this.db, 'users', user.uid), {
        completedCourses: arrayRemove(courseId),
        updatedAt: serverTimestamp()
      });
      await setDoc(doc(this.db, 'users', user.uid, 'progress', encodeURIComponent(courseId)), {
        userId: user.uid,
        courseId,
        isCompleted: false,
        progressPercent: 0,
        completedAt: null
      }, { merge: true });
    } catch (err) {
      console.warn('[FirebaseService] Cloud sync deferred (Saved to LocalStorage fallback):', err);
    }
  }

  /**
   * Simulated Web Notification Handler:
   * Parses deep-link query params like app.com?courseId=changing-habits or ?dailyMsg=true
   * and triggers immediate playback modal.
   */
  handleIncomingNotification(payload: { title: string; body: string; deepLinkUrl: string }): string | null {
    const courseId = this.parseCourseIdFromUrl(payload.deepLinkUrl);
    if (courseId) {
      this.targetCourseIdFromNotification.set(courseId);
      return courseId;
    }
    return null;
  }

  /**
   * Parses course ID and dailyMsg flag from URLs like:
   * - "https://app.com?courseId=changing-habits"
   * - "?dailyMsg=true" (defaults to 'changing-habits')
   * - "?dailyMsg=true&courseId=goal-setting"
   * - "changing-habits"
   */
  parseCourseIdFromUrl(urlOrParam: string): string | null {
    if (!urlOrParam) return null;
    try {
      // Check query parameter courseId
      if (urlOrParam.includes('courseId=')) {
        const match = urlOrParam.match(/[?&]courseId=([^&#]+)/);
        if (match && match[1]) {
          return decodeURIComponent(match[1]);
        }
      }

      // Check dailyMsg query parameter
      if (urlOrParam.includes('dailyMsg=true') || urlOrParam.includes('dailyMsg=1') || urlOrParam.includes('daily=true')) {
        const match = urlOrParam.match(/[?&]courseId=([^&#]+)/);
        return match && match[1] ? decodeURIComponent(match[1]) : 'changing-habits';
      }

      // If passed directly as a clean slug
      if (!urlOrParam.includes('/') && !urlOrParam.includes('?')) {
        return urlOrParam.trim();
      }

      // If full URL with query
      const url = new URL(urlOrParam, window.location.origin);
      const paramCourse = url.searchParams.get('courseId');
      if (paramCourse) return paramCourse;

      if (url.searchParams.get('dailyMsg') === 'true' || url.searchParams.get('dailyMsg') === '1') {
        return 'changing-habits';
      }

      return null;
    } catch {
      return null;
    }
  }

  /**
   * Checks current window URL for ?courseId=... or ?dailyMsg=true query parameters on page load.
   * When present, automatically targets the specific course modal/player.
   */
  private _checkUrlForCourseDeepLink(): void {
    if (typeof window === 'undefined') return;

    try {
      const params = new URLSearchParams(window.location.search);
      const courseId = params.get('courseId');
      const isDailyMsg = params.get('dailyMsg') === 'true' || params.get('dailyMsg') === '1' || params.get('daily') === 'true';

      if (courseId) {
        this.targetCourseIdFromNotification.set(courseId);
        console.log(`[FirebaseService] Deep-link parsed from URL courseId: ${courseId}`);
      } else if (isDailyMsg) {
        const defaultDailyCourse = 'changing-habits';
        this.targetCourseIdFromNotification.set(defaultDailyCourse);
        console.log(`[FirebaseService] Deep-link parsed from URL dailyMsg=true -> targeting '${defaultDailyCourse}'`);
      }
    } catch (e) {
      console.warn('URL parse note:', e);
    }
  }

  // --- LocalStorage Fallback Helpers ---

  private _loadLocalStorageFallback(): void {
    if (typeof window !== 'undefined') {
      const isReg = localStorage.getItem(LOCAL_STORAGE_KEY_REGISTERED) === 'true';
      this.hasRegisteredUser.set(isReg);
    }
    const profile = this._getLocalStorageUserProfile();
    this.userProfile.set(profile);
  }

  private _getLocalStorageUserProfile(): UserProfileDocument {
    if (typeof window === 'undefined') {
      return this._createDefaultLocalProfile();
    }
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_USER);
      if (stored) {
        return JSON.parse(stored);
      }
    } catch (e) {
      console.warn('LocalStorage read error:', e);
    }
    const defaultProfile = this._createDefaultLocalProfile();
    this._saveLocalStorageUserProfile(defaultProfile);
    return defaultProfile;
  }

  private _saveLocalStorageUserProfile(profile: UserProfileDocument): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_USER, JSON.stringify(profile));
    } catch (e) {
      console.warn('LocalStorage write error:', e);
    }
  }

  _getLocalStorageCompletedCourses(): string[] {
    if (typeof window === 'undefined') return [];
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_COMPLETED);
      if (stored) {
        const completedCourses: unknown = JSON.parse(stored);
        return Array.isArray(completedCourses)
          ? completedCourses.filter((course): course is string => typeof course === 'string')
          : [];
      }
    } catch (e) {
      console.warn('LocalStorage read error:', e);
    }
    return [];
  }

  _saveLocalStorageCompletedCourses(courses: string[]): void {
    if (typeof window === 'undefined') return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_COMPLETED, JSON.stringify(courses));
    } catch (e) {
      console.warn('LocalStorage write error:', e);
    }
  }

  private _createDefaultLocalProfile(): UserProfileDocument {
    return {
      id: 'guest_user_default',
      displayName: 'Jordan M. (Youth Leader)',
      email: 'jordan.m@belyftd.org',
      phoneNumber: '+1 (555) 234-8901',
      country: 'United States',
      countryCode: '+1',
      totalXp: 350,
      streakDays: 0,
      completedCourses: [],
      role: 'student',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
  }
}
