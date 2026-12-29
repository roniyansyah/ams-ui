'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import TopBar from './TopBar';
import BottomNavigation from './BottomNavigation';
import { Footer } from './Footer';
import { AnnouncementBar, type PublicAnnouncementConfig } from '@/components/landing/AnnouncementBar';
import { PopupOrchestrator, type PublicPopupConfig } from '@/components/landing/PopupOrchestrator';
import { apiClient } from '@/lib/api';

interface MainLayoutProps {
  children: React.ReactNode;
}

const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const pathname = usePathname();
  const isAuthPage = pathname?.startsWith('/auth');
  const isExamSession = pathname?.startsWith('/exams/session');
  const isHomePage = pathname === '/';
  const isAdminPage = pathname?.startsWith('/admin');

  const showNavigation = !isAuthPage && !isExamSession && !isAdminPage;

  const [announcementBar, setAnnouncementBar] = useState<PublicAnnouncementConfig | null>(null);
  const [popups, setPopups] = useState<PublicPopupConfig[]>([]);

  useEffect(() => {
    if (!showNavigation) return;
    let cancelled = false;
    apiClient.publicLandingLayout
      .get()
      .then((res) => {
        if (cancelled) return;
        const data = res?.data;
        if (data?.announcement_bar) {
          setAnnouncementBar(data.announcement_bar);
        }
        if (Array.isArray(data?.popups)) {
          setPopups(data.popups);
        }
      })
      .catch(() => {
        // Keep public shell graceful if layout API is temporarily unavailable
      });
    return () => {
      cancelled = true;
    };
  }, [showNavigation]);

  return (
    <div className="relative flex min-h-screen flex-col font-sans antialiased selection:bg-primary/20">
      {showNavigation && <TopBar />}
      {showNavigation && <AnnouncementBar config={announcementBar} />}
      <main className="flex-1 w-full flex flex-col">
        {isHomePage || isExamSession || isAdminPage || isAuthPage ? (
          children
        ) : (
          <div className="w-full flex-1 pt-24 md:pt-28">
            <div className="mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pb-32">
              {children}
            </div>
          </div>
        )}
      </main>
      {showNavigation && isHomePage && <Footer />}
      {showNavigation && <BottomNavigation />}
      {showNavigation && <PopupOrchestrator popups={popups} />}
    </div>
  );
};

export default MainLayout;
