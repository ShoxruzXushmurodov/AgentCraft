import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  FileDown,
  Github,
  ListChecks,
  Menu,
  MessageCircle,
  Moon,
  PlayCircle,
  Send,
  Shield,
  Sun,
  User,
  Users,
  X,
  Youtube,
} from 'lucide-react';
import type { UserAccount } from '../accountFirebase';
import {
  QUESTIONS,
  type CourseItem,
  type CourseLesson,
  type EventType,
  type SiteEventItem,
  type SiteSettingsData,
  type TestDefinition,
} from '../data/questions';
import type { ResultDocument } from '../firebase';
import { downloadTestResultPdf } from '../utils/pdfExport';
import { getTestLock, type StoredTestLock, type ThemeMode } from '../utils/storage';

export type PublicTab =
  | 'home'
  | 'tests'
  | 'mock'
  | 'courses'
  | 'events'
  | 'my_results'
  | 'users'
  | 'contact';

interface SiteHeaderProps {
  activeTab: PublicTab;
  settings: SiteSettingsData;
  eventsCount: number;
  theme: ThemeMode;
  account: UserAccount | null;
  onToggleTheme: () => void;
  onSelectTab: (tab: PublicTab) => void;
  onOpenProfile: () => void;
}

const NAV_ITEMS: Array<{ id: PublicTab; label: string }> = [
  { id: 'home', label: 'Bosh sahifa' },
  { id: 'tests', label: 'Test' },
  { id: 'mock', label: 'Mock' },
  { id: 'courses', label: 'Kurslar' },
  { id: 'events', label: 'Hodisalar' },
  { id: 'my_results', label: 'Mening natijalarim' },
  { id: 'users', label: 'Foydalanuvchilar' },
  { id: 'contact', label: 'Aloqa' },
];

export const SiteHeader: React.FC<SiteHeaderProps> = ({
  activeTab,
  settings,
  eventsCount,
  theme,
  account,
  onToggleTheme,
  onSelectTab,
  onOpenProfile,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNavClick = (tab: PublicTab) => {
    setMobileMenuOpen(false);
    onSelectTab(tab);
  };

  return (
    <header className="sticky top-0 z-30 w-full border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="text-lg sm:text-xl font-bold tracking-tight text-[#0F5257] dark:text-[#5EC2C7] whitespace-nowrap shrink-0 cursor-pointer text-left"
        >
          {settings.siteName}
        </button>

        <nav className="hidden lg:flex items-center gap-4 xl:gap-6 text-sm font-medium">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`py-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 ${
                  isActive
                    ? 'text-[#0F5257] dark:text-[#5EC2C7] border-[#0F5257] dark:border-[#5EC2C7] font-semibold'
                    : 'text-slate-600 dark:text-slate-300 border-transparent hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
                {item.id === 'events' && eventsCount > 0 && (
                  <span className="ml-1.5 text-xs font-mono tabular-nums text-[#0F5257] dark:text-[#5EC2C7]">
                    ({eventsCount})
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {account && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenProfile();
              }}
              aria-label="Profil"
              className="min-h-[44px] px-3 rounded-xl border border-[#B8D4D6] dark:border-[#0F5257] bg-[#EAF3F3] dark:bg-[#0F5257]/30 hover:opacity-90 text-[#0F5257] dark:text-[#7CD7DC] inline-flex items-center justify-center gap-2 text-sm font-semibold transition-opacity cursor-pointer"
            >
              <User className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="whitespace-nowrap">Profil</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? "Kunduzgi rejimga o'tish" : "Tungi rejimga o'tish"}
            title={theme === 'dark' ? 'Kunduzgi rejim' : 'Tungi rejim'}
            className="min-h-[44px] min-w-[44px] px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 text-sm font-medium transition-colors cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
            <span className="hidden sm:inline whitespace-nowrap">
              {theme === 'dark' ? 'Kunduzgi' : 'Tungi'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label="Menyu"
            aria-expanded={mobileMenuOpen}
            className="lg:hidden min-h-[44px] min-w-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav className="lg:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full min-h-[48px] px-4 rounded-xl text-left text-base font-semibold flex items-center justify-between transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 text-[#0F5257] dark:text-[#5EC2C7]'
                    : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <span>{item.label}</span>
                {item.id === 'events' && eventsCount > 0 && (
                  <span className="font-mono text-sm tabular-nums">{eventsCount}</span>
                )}
              </button>
            );
          })}
          {account && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenProfile();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl text-left text-base font-semibold flex items-center justify-between bg-[#EAF3F3]/60 dark:bg-[#0F5257]/20 text-[#0F5257] dark:text-[#7CD7DC] cursor-pointer"
            >
              <span>Profil ({account.telegram})</span>
              <User className="w-4 h-4" aria-hidden="true" />
            </button>
          )}
        </nav>
      )}
    </header>
  );
};

interface SiteFooterProps {
  settings: SiteSettingsData;
  onOpenAdmin: () => void;
  onSelectTab: (tab: PublicTab) => void;
}

export const SiteFooter: React.FC<SiteFooterProps> = ({
  settings,
  onOpenAdmin,
  onSelectTab,
}) => {
  return (
    <footer className="w-full border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 mt-auto">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {settings.footerText}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {settings.siteName} · Barcha huquqlar himoyalangan
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
          <a
            href={settings.supportTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Telegram</span>
          </a>
          <a
            href={settings.supportYoutubeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors"
          >
            <Youtube className="w-4 h-4" aria-hidden="true" />
            <span>YouTube</span>
          </a>
          <a
            href={settings.supportGithubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors"
          >
            <Github className="w-4 h-4" aria-hidden="true" />
            <span>GitHub</span>
          </a>
          <button
            type="button"
            onClick={() => onSelectTab('contact')}
            className="min-h-[44px] inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Admin bilan bog&apos;lanish</span>
          </button>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[48px] px-3 text-xs sm:text-sm font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Admin panel
          </button>
        </div>
      </div>
    </footer>
  );
};

interface BackToHomeBarProps {
  onBackToHome: () => void;
}

const BackToHomeBar: React.FC<BackToHomeBarProps> = ({ onBackToHome }) => (
  <div className="mb-6">
    <button
      type="button"
      onClick={onBackToHome}
      className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
    >
      <ArrowLeft className="w-4 h-4" aria-hidden="true" />
      <span>Bosh sahifaga qaytish</span>
    </button>
  </div>
);

interface HomeSectionProps {
  settings: SiteSettingsData;
  tests: TestDefinition[];
  mocksCount?: number;
  courses: CourseItem[];
  events: SiteEventItem[];
  account: UserAccount | null;
  onStartTest: (test: TestDefinition) => void;
  onSelectTab: (tab: PublicTab) => void;
  onOpenProfile: () => void;
}

export const HomeSection: React.FC<HomeSectionProps> = ({
  settings,
  tests,
  mocksCount = 0,
  courses,
  events,
  account,
  onStartTest,
  onSelectTab,
  onOpenProfile,
}) => {
  const activeTests = tests.filter((t) => t.isActive);
  const primaryTest = activeTests[0];
  const latestEvent = events[0];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 lg:py-16 space-y-10">
      {/* Greeting Banner for Authenticated User */}
      {account && (
        <div className="bg-white dark:bg-slate-900 border border-[#B8D4D6] dark:border-[#0F5257] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-[#EAF3F3] dark:bg-[#0F5257]/40 text-[#0F5257] dark:text-[#5EC2C7] flex items-center justify-center shrink-0">
              <User className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 truncate">
                Salom, {account.name}
              </p>
              <p className="text-sm font-mono text-[#0F5257] dark:text-[#5EC2C7] truncate">
                {account.telegram}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onSelectTab('my_results')}
              className="min-h-[48px] px-4 py-2 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4" aria-hidden="true" />
              <span>Mening natijalarim</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <User className="w-4 h-4" aria-hidden="true" />
              <span>Profil</span>
            </button>
          </div>
        </div>
      )}

      {/* Notification banner if admin posted an event */}
      {latestEvent && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <Bell
              className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7] shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {latestEvent.title}
              </p>
              <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                {latestEvent.message}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onSelectTab('events')}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Barcha hodisalar ({events.length})
          </button>
        </div>
      )}

      {/* Hero Section */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
            {settings.heroBadge}
          </p>
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-slate-900 dark:text-slate-100 text-balance leading-[1.12]">
            {settings.heroTitle}
          </h1>
          <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
            {settings.heroDescription}
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            {primaryTest ? (
              <button
                type="button"
                onClick={() => onStartTest(primaryTest)}
                className="min-h-[56px] px-7 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>AgentCraft testi</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSelectTab('tests')}
                className="min-h-[56px] px-7 py-3.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <span>AgentCraft testi</span>
                <ArrowRight className="w-5 h-5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectTab('mock')}
              className="min-h-[56px] px-7 py-3.5 rounded-xl border-2 border-[#0F5257] dark:border-[#5EC2C7] bg-white dark:bg-slate-900 hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 text-[#0F5257] dark:text-[#5EC2C7] font-semibold text-base sm:text-lg inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <BookOpen className="w-5 h-5" aria-hidden="true" />
              <span>Mock</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 space-y-5">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
            Platforma bo&apos;limlari
          </h2>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            <button
              type="button"
              onClick={() => onSelectTab('tests')}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Testlar</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {activeTests.length} ta faol test mavjud
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('mock')}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">Mock imtihonlar</p>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {mocksCount} ta jonli va mashq mock
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('courses')}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Kurslar va videodarsliklar
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {courses.length} ta kurs joylangan
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('events')}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Hodisalar va bildirishnomalar
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {events.length} ta e&apos;lon
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('contact')}
              className="w-full min-h-[56px] py-3 flex items-center justify-between gap-4 text-left hover:text-[#0F5257] dark:hover:text-[#5EC2C7] transition-colors cursor-pointer"
            >
              <div>
                <p className="font-semibold text-slate-900 dark:text-slate-100">
                  Qo&apos;llab-quvvatlash va aloqa
                </p>
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Telegram, YouTube, GitHub, Admin
                </p>
              </div>
              <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
};

interface TestsSectionProps {
  tests: TestDefinition[];
  myTestResults: ResultDocument[];
  onStartTest: (test: TestDefinition) => void;
  onViewLockedResult: (lock: StoredTestLock) => void;
  onBackToHome: () => void;
}

export const TestsSection: React.FC<TestsSectionProps> = ({
  tests,
  myTestResults,
  onStartTest,
  onViewLockedResult,
  onBackToHome,
}) => {
  const activeTests = tests.filter((t) => t.isActive);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <BackToHomeBar onBackToHome={onBackToHome} />

      <div className="space-y-2 mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Testlar bo&apos;limi
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Asosiy shaxsiyat testi va admin tomonidan qo&apos;shilgan barcha faol testlar shu yerda
          ko&apos;rsatiladi.
        </p>
      </div>

      {activeTests.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
            Hozircha faol testlar mavjud emas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {activeTests.map((test) => {
            const localLock = getTestLock(test.id);
            const accountSubmission = myTestResults.find(
              (r) => r.testId === test.id && r.status !== 'jarayonda'
            );
            const resolvedLock: StoredTestLock | null =
              localLock ??
              (accountSubmission
                ? {
                    status:
                      accountSubmission.status === 'jarayonda'
                        ? 'topshirildi'
                        : accountSubmission.status,
                    telegram: accountSubmission.telegram,
                    name: accountSubmission.name,
                    age: accountSubmission.age,
                    region: accountSubmission.region,
                    district: accountSubmission.district,
                    testId: accountSubmission.testId,
                    testTitle: accountSubmission.testTitle,
                    answers: accountSubmission.answers,
                    questions: test.questions,
                    warnings: accountSubmission.warnings,
                    startedAtMs: accountSubmission.startedAt?.toMillis(),
                    finishedAtMs:
                      accountSubmission.finishedAt?.toMillis() ??
                      accountSubmission.startedAt?.toMillis() ??
                      Date.now(),
                  }
                : null);

            return (
              <div
                key={test.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6"
              >
                <div className="space-y-3">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                    <span className="tabular-nums">{test.questions.length} ta savol</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{test.durationMinutes} daqiqa</span>
                    {test.isDefault && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#0F5257] dark:text-[#5EC2C7] font-semibold">
                          Asosiy test
                        </span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                    {test.title}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    {test.description}
                  </p>
                </div>

                {resolvedLock ? (
                  <button
                    type="button"
                    onClick={() => onViewLockedResult(resolvedLock)}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl border border-[#0F5257] dark:border-[#5EC2C7] text-[#0F5257] dark:text-[#5EC2C7] hover:bg-[#EAF3F3] dark:hover:bg-[#0F5257]/20 font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                    <span>Topshirilgan · Natija va PDF</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onStartTest(test)}
                    className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <ListChecks className="w-5 h-5" aria-hidden="true" />
                    <span>Testni boshlash</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

function getYoutubeId(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '').trim();
      return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v && /^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = parsed.pathname.split('/').filter(Boolean);
      const embedOrShortsIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts');
      if (embedOrShortsIdx !== -1 && parts[embedOrShortsIdx + 1]) {
        const candidate = parts[embedOrShortsIdx + 1];
        return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function isDirectVideoUrl(url: string): boolean {
  return /\.(mp4|webm|ogg)(\?.*)?$/i.test(url);
}

interface CoursesSectionProps {
  courses: CourseItem[];
  onBackToHome: () => void;
}

export const CoursesSection: React.FC<CoursesSectionProps> = ({ courses, onBackToHome }) => {
  const [selectedCourse, setSelectedCourse] = useState<CourseItem | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<CourseLesson | null>(null);

  const openCourse = (course: CourseItem) => {
    setSelectedCourse(course);
    setSelectedLesson(course.lessons[0] ?? null);
  };

  if (selectedCourse) {
    const youtubeId = selectedLesson ? getYoutubeId(selectedLesson.videoUrl) : null;
    const directVideo = selectedLesson ? isDirectVideoUrl(selectedLesson.videoUrl) : false;

    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
        <div className="flex flex-wrap items-center gap-3 mb-6">
          <button
            type="button"
            onClick={() => {
              setSelectedCourse(null);
              setSelectedLesson(null);
            }}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Barcha kurslar</span>
          </button>

          <button
            type="button"
            onClick={onBackToHome}
            className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-sm sm:text-base inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <span>Bosh sahifaga qaytish</span>
          </button>
        </div>

        <div className="mb-6 space-y-2">
          <p className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7]">
            {selectedCourse.category}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
            {selectedCourse.title}
          </h1>
          <p className="text-base text-slate-600 dark:text-slate-300">
            {selectedCourse.description}
          </p>
        </div>

        {selectedCourse.lessons.length === 0 ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
            <p className="text-base text-slate-600 dark:text-slate-300">
              Ushbu kursga hozircha videodarsliklar qo&apos;shilmagan.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden">
              {selectedLesson && (
                <>
                  <div className="aspect-video w-full bg-slate-950 flex items-center justify-center">
                    {youtubeId ? (
                      <iframe
                        src={`https://www.youtube-nocookie.com/embed/${youtubeId}`}
                        title={selectedLesson.title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                        className="w-full h-full border-0"
                      />
                    ) : directVideo ? (
                      <video
                        src={selectedLesson.videoUrl}
                        controls
                        className="w-full h-full"
                      />
                    ) : (
                      <div className="p-6 text-center space-y-4">
                        <PlayCircle className="w-12 h-12 text-[#5EC2C7] mx-auto" />
                        <p className="text-slate-200 text-base">
                          Videodarslik tashqi havola orqali ochiladi:
                        </p>
                        <a
                          href={selectedLesson.videoUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold inline-flex items-center gap-2"
                        >
                          <span>Videoni ochish</span>
                          <ExternalLink className="w-4 h-4" />
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="p-5 sm:p-6 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                        {selectedLesson.title}
                      </h2>
                      {selectedLesson.duration && (
                        <span className="text-sm font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {selectedLesson.duration}
                        </span>
                      )}
                    </div>
                    {selectedLesson.description && (
                      <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                        {selectedLesson.description}
                      </p>
                    )}
                    <div className="pt-2">
                      <a
                        href={selectedLesson.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm font-semibold text-[#0F5257] dark:text-[#5EC2C7] hover:underline inline-flex items-center gap-1.5"
                      >
                        <span>Video havolasini alohida oynada ochish</span>
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 space-y-3">
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 px-1">
                Darslar ro&apos;yxati ({selectedCourse.lessons.length})
              </h3>
              <div className="space-y-2">
                {selectedCourse.lessons.map((lesson, idx) => {
                  const isCurrent = selectedLesson?.id === lesson.id;
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      onClick={() => setSelectedLesson(lesson)}
                      className={`w-full min-h-[52px] p-3.5 rounded-xl border text-left flex items-start gap-3 transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#EAF3F3] dark:bg-[#0F5257]/30 border-[#0F5257] dark:border-[#5EC2C7] text-slate-900 dark:text-slate-100'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold mt-0.5 text-[#0F5257] dark:text-[#5EC2C7] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold leading-snug">{lesson.title}</p>
                        {lesson.duration && (
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                            {lesson.duration}
                          </p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <BackToHomeBar onBackToHome={onBackToHome} />

      <div className="space-y-2 mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Kurslar va videodarsliklar
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          AI agentlar, dasturlash va loyiha tayyorlash bo&apos;yicha admin tomonidan qo&apos;shilgan
          kurslar.
        </p>
      </div>

      {courses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
            Hozircha kurslar qo&apos;shilmagan. Tez orada yangi videodarsliklar joylanadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {courses.map((course) => (
            <div
              key={course.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 flex flex-col justify-between gap-6"
            >
              <div className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  <span className="text-[#0F5257] dark:text-[#5EC2C7] font-semibold">
                    {course.category}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{course.lessons.length} ta videodars</span>
                </div>
                <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
                  {course.title}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                  {course.description}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openCourse(course)}
                className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <PlayCircle className="w-5 h-5" aria-hidden="true" />
                <span>Kursni ochish</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const EVENT_LABELS: Record<EventType, string> = {
  yangilik: 'Yangilik',
  muhim: 'Muhim bildirishnoma',
  ogohlantirish: 'Ogohlantirish',
};

interface EventsSectionProps {
  events: SiteEventItem[];
  onBackToHome: () => void;
}

export const EventsSection: React.FC<EventsSectionProps> = ({ events, onBackToHome }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <BackToHomeBar onBackToHome={onBackToHome} />

      <div className="space-y-2 mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Hodisalar va bildirishnomalar
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Admin tomonidan e&apos;lon qilingan so&apos;nggi yangiliklar, tadbirlar va muhim
          xabarlar.
        </p>
      </div>

      {events.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 text-center">
          <p className="text-base font-semibold text-slate-700 dark:text-slate-300">
            Hozircha bildirishnomalar mavjud emas.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {events.map((ev) => (
            <article
              key={ev.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                <span
                  className={`font-semibold ${
                    ev.type === 'ogohlantirish'
                      ? 'text-red-700 dark:text-red-400'
                      : ev.type === 'muhim'
                        ? 'text-amber-700 dark:text-amber-400'
                        : 'text-[#0F5257] dark:text-[#5EC2C7]'
                  }`}
                >
                  {EVENT_LABELS[ev.type] ?? ev.type}
                </span>
                <span aria-hidden="true">·</span>
                <time className="font-mono tabular-nums">
                  {new Date(ev.createdAtMs).toLocaleString('uz-UZ', {
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit',
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false,
                  })}
                </time>
              </div>
              <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
                {ev.title}
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed whitespace-pre-line">
                {ev.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};

interface UsersSectionProps {
  localSubmissions: StoredTestLock[];
  footerText: string;
  onBackToHome: () => void;
  onOpenAdmin: () => void;
}

export const UsersSection: React.FC<UsersSectionProps> = ({
  localSubmissions,
  footerText,
  onBackToHome,
  onOpenAdmin,
}) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <BackToHomeBar onBackToHome={onBackToHome} />

      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Foydalanuvchilar
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Ushbu qurilmada topshirilgan testlaringiz holati va PDF natijalarni yuklab olish
          bo&apos;limi.
        </p>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
              Sizning topshirgan testlaringiz
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="min-h-[48px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Shield className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
            <span>Admin boshqaruvi (barcha foydalanuvchilar)</span>
          </button>
        </div>

        {localSubmissions.length === 0 ? (
          <p className="text-sm sm:text-base text-slate-500 dark:text-slate-400 py-4">
            Siz ushbu brauzerda hali test topshirmagansiz. Test topshirganingizdan so&apos;ng
            natijangiz va PDF hisobot shu yerda saqlanadi.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {localSubmissions.map((item) => (
              <div
                key={`${item.testId}_${item.telegram}`}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <p className="font-bold text-slate-900 dark:text-slate-100">
                    {item.testTitle || 'AgentCraft testi'}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {item.name} · <span className="font-mono">{item.telegram}</span> ·{' '}
                    <span className="font-semibold">{item.status}</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    downloadTestResultPdf({
                      name: item.name,
                      age: item.age,
                      telegram: item.telegram,
                      region: item.region,
                      district: item.district,
                      testTitle: item.testTitle || 'AgentCraft testi',
                      status: item.status,
                      answers: item.answers,
                      questions:
                        item.questions && item.questions.length > 0
                          ? item.questions
                          : [...QUESTIONS],
                      warnings: item.warnings,
                      startedAtMs: item.startedAtMs,
                      finishedAtMs: item.finishedAtMs,
                      footerText,
                    })
                  }
                  className="min-h-[48px] px-4 py-2.5 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
                >
                  <FileDown className="w-4 h-4" aria-hidden="true" />
                  <span>PDF yuklab olish</span>
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

interface ContactSectionProps {
  settings: SiteSettingsData;
  onBackToHome: () => void;
}

export const ContactSection: React.FC<ContactSectionProps> = ({ settings, onBackToHome }) => {
  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
      <BackToHomeBar onBackToHome={onBackToHome} />

      <div className="space-y-2 mb-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-slate-100">
          Admin bilan bog&apos;lanish va Qo&apos;llab-quvvatlash
        </h1>
        <p className="text-base text-slate-600 dark:text-slate-300">
          Savollar, takliflar va loyiha yangiliklari uchun rasmiy sahifalarimizga murojaat qiling.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Admin bilan bog&apos;lanish
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            Test jarayoni, natijalar yoki jamoaga qo&apos;shilish bo&apos;yicha bevosita Telegram
            orqali adminga yozishingiz mumkin.
          </p>
          <a
            href={settings.adminTelegramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#0F5257] hover:bg-[#0A3D41] text-white font-semibold text-base inline-flex items-center justify-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
            <span>Telegram Admin (@PirnazarovShoxruz)</span>
          </a>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-xl font-bold text-slate-900 dark:text-slate-100">
            Qo&apos;llab-quvvatlash kanallari
          </h2>
          <div className="space-y-3">
            <a
              href={settings.supportTelegramUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base flex items-center justify-between transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <Send className="w-4 h-4 text-[#0F5257] dark:text-[#5EC2C7]" aria-hidden="true" />
                <span>Telegram hamjamiyat</span>
              </span>
              <ExternalLink className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </a>

            <a
              href={settings.supportYoutubeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base flex items-center justify-between transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <Youtube className="w-4 h-4 text-red-600 dark:text-red-400" aria-hidden="true" />
                <span>YouTube kanal</span>
              </span>
              <ExternalLink className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </a>

            <a
              href={settings.supportGithubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold text-sm sm:text-base flex items-center justify-between transition-colors"
            >
              <span className="inline-flex items-center gap-2.5">
                <Github className="w-4 h-4 text-slate-800 dark:text-slate-200" aria-hidden="true" />
                <span>GitHub sahifa</span>
              </span>
              <ExternalLink className="w-4 h-4 text-slate-400" aria-hidden="true" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
