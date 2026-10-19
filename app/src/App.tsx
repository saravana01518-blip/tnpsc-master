import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { StatusBar, Style } from '@capacitor/status-bar';
import { api, DEFAULT_EXAM_ID, setSessionExpiredHandler } from './apiClient';
import type { QuizType, User } from './api';
import { applyPalette } from './theme';
import { STRINGS, type Lang } from './i18n';
import { LoginScreen } from './screens/LoginScreen';
import { RegisterScreen } from './screens/RegisterScreen';
import { ForgotPasswordScreen } from './screens/ForgotPasswordScreen';
import { AdminLoginScreen } from './screens/AdminLoginScreen';
import { ConnectedScreen } from './screens/ConnectedScreen';
import { BrowseScreen } from './screens/BrowseScreen';
import { ProfileScreen } from './screens/ProfileScreen';
import { StartSheet } from './screens/StartSheet';
import { QuizFlow } from './quiz/QuizFlow';
import { AdminApp } from './admin/AdminApp';

type Screen = 'login' | 'register' | 'forgot' | 'adminLogin';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [screen, setScreen] = useState<Screen>('login');
  const [lang, setLang] = useState<Lang>('en');
  const [dark, setDark] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [quiz, setQuiz] = useState<{
    // Null for the exam-wide modes (daily challenge, revision), which are not
    // filed under a subject.
    subjectId: string | null;
    topicId?: number | null;
    quizType: QuizType;
    questionCount?: number;
  } | null>(null);
  // A paper the learner has tapped but not yet started: the start sheet shows
  // what it is before the first question appears.
  const [pendingQuiz, setPendingQuiz] = useState<{
    subjectId: string | null;
    topicId?: number | null;
    quizType: QuizType;
    questionCount?: number;
    title: string;
  } | null>(null);
  const [prefCount, setPrefCount] = useState(10);
  // Where the learner is in exam -> subject -> unit -> topic. Null = home.
  const [browse, setBrowse] = useState<{
    subjectId: string;
    // Both languages, not the resolved string: the browse screen carries its
    // own language toggle, so a name resolved at tap time would stay stale in
    // the header after switching.
    subjectName: { en: string; ta: string };
    unitIndex?: number;
  } | null>(null);
  const [quizType, setQuizType] = useState<QuizType>('PRACTICE');
  const [booting, setBooting] = useState(true);

  useEffect(() => applyPalette(dark), [dark]);

  // The status bar floats over the page now, so its icons have to read against
  // the page colour: dark icons on the light theme, light icons on the dark
  // one. They were fixed light, which made the clock and battery white on a
  // near-white page. A no-op in a browser.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light }).catch(() => {});
  }, [dark]);

  // Everything that belongs to the signed-in learner goes with them. Leaving the
  // quiz or browse state behind reopened the last paper on the next sign-in,
  // possibly someone else's.
  const signOut = () => {
    setUser(null);
    setQuiz(null);
    setPendingQuiz(null);
    setBrowse(null);
    setProfileOpen(false);
    // The next learner starts from the defaults, not the last one's count and
    // mode (which stayed whenever their own preferences failed to load).
    setPrefCount(10);
    setQuizType('PRACTICE');
    setScreen('login');
  };

  // A stored token means the learner never sees the login screen again until it
  // expires — so the launch path is: read token, ask who it belongs to, go home.
  useEffect(() => {
    setSessionExpiredHandler(signOut);

    (async () => {
      try {
        if (await api.isSignedIn()) setUser(await api.me());
      } catch {
        // Token gone stale while the app was closed; the login screen is correct.
      } finally {
        setBooting(false);
      }
    })();
  }, []);

  // Once signed in, follow the learner's saved language and theme.
  useEffect(() => {
    if (!user) return;
    // A response that lands after sign-out, or for a previous learner, must not
    // overwrite the language and theme of whoever is signed in now.
    let cancelled = false;
    api
      .preferences()
      .then((p) => {
        if (cancelled) return;
        // Both ways: setting only Tamil meant a learner whose saved language
        // is English kept whatever the previous user on this device had chosen.
        setLang(p.languageMode === 'TA' ? 'ta' : 'en');
        setDark(p.darkMode);
        setPrefCount(p.defaultQuestionCount);
      })
      .catch(() => {
        /* defaults are fine */
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  // Signed out, the toggles are local to the session. Signed in, they belong to
  // the learner, so they follow them to their next device — the columns are
  // already there in user_preferences.
  const changeLang = (next: Lang) => {
    setLang(next);
    if (user) {
      api.savePreferences({ languageMode: next === 'ta' ? 'TA' : 'EN' }).catch(() => {});
    }
  };

  const changeDark = (next: boolean) => {
    setDark(next);
    if (user) api.savePreferences({ darkMode: next }).catch(() => {});
  };

  if (booting) return <div style={{ minHeight: '100vh', background: 'var(--tm-page-bg)' }} />;

  if (user) {
    const logout = async () => {
      // Signed out on screen whatever happens to the stored token: before, a
      // failed token clear left the learner signed in with the confirm sheet
      // still open and nothing said.
      try {
        await api.logout();
      } catch {
        /* the session is dropped below regardless */
      }
      signOut();
    };

    // An admin signs in through the same login as everyone else; the role on
    // their account decides which app they land in. Profile and logout stay
    // shared, so there is one account screen rather than two.
    if (user.role === 'ADMIN' && !profileOpen) {
      return (
        <AdminApp
          user={user}
          lang={lang}
          setLang={changeLang}
          onOpenProfile={() => setProfileOpen(true)}
          onLogout={logout}
        />
      );
    }

    if (quiz) {
      return (
        <QuizFlow
          examId={user.targetExamId ?? DEFAULT_EXAM_ID}
          subjectId={quiz.subjectId}
          topicId={quiz.topicId ?? null}
          quizType={quiz.quizType}
          questionCount={quiz.questionCount}
          lang={lang}
          setLang={changeLang}
          onExit={() => {
            setQuiz(null);
            setBrowse(null);
          }}
        />
      );
    }

    const L = STRINGS[lang];
    const startSheet = pendingQuiz && (
      <StartSheet
        lang={lang}
        title={pendingQuiz.title}
        quizType={pendingQuiz.quizType}
        questionCount={pendingQuiz.questionCount ?? prefCount}
        onCancel={() => setPendingQuiz(null)}
        onStart={() => {
          const { title: _title, ...start } = pendingQuiz;
          setPendingQuiz(null);
          setQuiz(start);
        }}
      />
    );
    const pickName = (o: { en: string; ta: string }) => (lang === 'ta' ? o.ta : o.en);

    if (browse) {
      return (
        <>
        <BrowseScreen
          subjectId={browse.subjectId}
          subjectName={browse.subjectName}
          unitIndex={browse.unitIndex}
          lang={lang}
          quizType={quizType}
          setQuizType={setQuizType}
          onOpenUnit={(unitIndex) => setBrowse({ ...browse, unitIndex })}
          onStartTopic={(topicId, topicName) =>
            setPendingQuiz({ subjectId: browse.subjectId, topicId, quizType, title: pickName(topicName) })
          }
          onStartSubject={() =>
            setPendingQuiz({ subjectId: browse.subjectId, quizType, title: pickName(browse.subjectName) })
          }
          // From topics, back goes up to units rather than all the way home.
          onBack={() =>
            browse.unitIndex === undefined
              ? setBrowse(null)
              : setBrowse({ subjectId: browse.subjectId, subjectName: browse.subjectName })
          }
        />
        {startSheet}
        </>
      );
    }

    return profileOpen ? (
      <ProfileScreen
        user={user}
        lang={lang}
        setLang={changeLang}
        dark={dark}
        setDark={changeDark}
        // An admin opens Profile from the panel and needs a way back; for a
        // learner it is a tab, so the bottom bar replaces the back arrow.
        onBack={user.role === 'ADMIN' ? () => setProfileOpen(false) : undefined}
        onTab={user.role === 'ADMIN' ? undefined : (tab) => setProfileOpen(tab === 'profile')}
        onLogout={logout}
      />
    ) : (
      <>
        <ConnectedScreen
          user={user}
          lang={lang}
          setLang={changeLang}
          onOpenProfile={() => setProfileOpen(true)}
          onBrowseSubject={(subjectId, subjectName) => setBrowse({ subjectId, subjectName })}
          onStartMode={(mode) =>
            setPendingQuiz({
              subjectId: null,
              quizType: mode,
              // The daily challenge is a fixed ten, as its card says.
              questionCount: mode === 'DAILY_CHALLENGE' ? 10 : undefined,
              title: mode === 'DAILY_CHALLENGE' ? L.dailyTitle : L.revisionTitle
            })
          }
          onTab={(tab) => setProfileOpen(tab === 'profile')}
        />
        {startSheet}
      </>
    );
  }

  if (screen === 'adminLogin') {
    return (
      <AdminLoginScreen
        lang={lang}
        setLang={changeLang}
        dark={dark}
        setDark={changeDark}
        // Setting the user is the whole redirect: the ADMIN branch above
        // renders AdminApp on the next pass.
        onSignedIn={setUser}
        goLogin={() => setScreen('login')}
      />
    );
  }

  if (screen === 'forgot') {
    return (
      <ForgotPasswordScreen
        lang={lang}
        setLang={changeLang}
        dark={dark}
        setDark={changeDark}
        goLogin={() => setScreen('login')}
      />
    );
  }

  return screen === 'login' ? (
    <LoginScreen
      lang={lang}
      setLang={changeLang}
      dark={dark}
      setDark={changeDark}
      onSignedIn={setUser}
      goRegister={() => setScreen('register')}
      goForgot={() => setScreen('forgot')}
      goAdmin={() => setScreen('adminLogin')}
    />
  ) : (
    <RegisterScreen
      lang={lang}
      setLang={changeLang}
      dark={dark}
      setDark={changeDark}
      onSignedIn={setUser}
      goLogin={() => setScreen('login')}
    />
  );
}
