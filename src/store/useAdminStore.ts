import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type AdminViewKey = 
  | 'dashboard' 
  | 'users' 
  | 'finance' 
  | 'cms-posts' 
  | 'cms-pages' 
  | 'landing-layout'
  | 'mentors'
  | 'programs'
  | 'tags'
  | 'components'
  | 'program-content'
  | 'curriculum-builder'
  | 'menus'
  | 'roles'
  | 'settings'
  | 'colorpalette'
  | 'consolidation'
  | 'schedule-available-time'
  | 'materials-learning-topics'
  | 'assessment-contexts'
  | 'assessment-questions';

export interface AdminTab {
  id: string;
  title: string;
  view: AdminViewKey;
  icon?: string;
  data?: any;
}

export type AdminTabWarningThreshold = 5 | 10 | null;

interface AdminStore {
  tabs: AdminTab[];
  activeTabId: string | null;
  sidebarOpen: boolean;
  sidebarMobileOpen: boolean;
  sidebarAccordionMode: boolean;
  pendingTab: Omit<AdminTab, 'id'> | null;
  tabWarningThreshold: AdminTabWarningThreshold;
  
  // Actions
  addTab: (tab: Omit<AdminTab, 'id'>) => void;
  confirmOpenPendingTab: () => void;
  closeOthersAndOpenPendingTab: () => void;
  dismissPendingTab: () => void;
  closeTab: (id: string) => void;
  closeAllTabs: () => void;
  closeOtherTabs: (id: string) => void;
  setActiveTab: (id: string) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  setSidebarMobileOpen: (open: boolean) => void;
  setSidebarAccordionMode: (enabled: boolean) => void;
  toggleSidebarAccordionMode: () => void;
  resetTabs: () => void;
}

const TAB_WARNING_THRESHOLDS = new Set([5, 10]);

export const useAdminStore = create<AdminStore>()(
  persist(
    (set, get) => ({
      tabs: [
        { id: 'dashboard-default', title: 'Dashboard', view: 'dashboard', icon: 'LayoutDashboard' }
      ],
      activeTabId: 'dashboard-default',
      sidebarOpen: true,
      sidebarMobileOpen: false,
      sidebarAccordionMode: true,
      pendingTab: null,
      tabWarningThreshold: null,

      addTab: (newTab) => {
        const { tabs } = get();
        // Focus existing tab if the same view & data are already open
        const existingTab = tabs.find(t => t.view === newTab.view && JSON.stringify(t.data) === JSON.stringify(newTab.data));
        
        if (existingTab) {
          set({ activeTabId: existingTab.id, pendingTab: null, tabWarningThreshold: null });
          return;
        }

        // Warn user when trying to open the 6th tab (5 already open) or 11th tab (10 already open)
        if (TAB_WARNING_THRESHOLDS.has(tabs.length)) {
          set({
            pendingTab: newTab,
            tabWarningThreshold: tabs.length as 5 | 10,
          });
          return;
        }

        const id = `${newTab.view}-${Date.now()}`;
        set({ 
          tabs: [...tabs, { ...newTab, id }], 
          activeTabId: id,
          pendingTab: null,
          tabWarningThreshold: null,
        });
      },

      confirmOpenPendingTab: () => {
        const { pendingTab, tabs } = get();
        if (!pendingTab) return;

        const existingTab = tabs.find(
          (t) => t.view === pendingTab.view && JSON.stringify(t.data) === JSON.stringify(pendingTab.data)
        );
        if (existingTab) {
          set({ activeTabId: existingTab.id, pendingTab: null, tabWarningThreshold: null });
          return;
        }

        const id = `${pendingTab.view}-${Date.now()}`;
        set({
          tabs: [...tabs, { ...pendingTab, id }],
          activeTabId: id,
          pendingTab: null,
          tabWarningThreshold: null,
        });
      },

      closeOthersAndOpenPendingTab: () => {
        const { pendingTab } = get();
        if (!pendingTab) {
          set({ tabWarningThreshold: null });
          return;
        }

        const id = `${pendingTab.view}-${Date.now()}`;
        set({
          tabs: [{ ...pendingTab, id }],
          activeTabId: id,
          pendingTab: null,
          tabWarningThreshold: null,
        });
      },

      dismissPendingTab: () => set({ pendingTab: null, tabWarningThreshold: null }),

      closeTab: (id) => {
        const { tabs, activeTabId } = get();
        const newTabs = tabs.filter(t => t.id !== id);
        
        // If we closed the active tab, switch to the last one
        if (activeTabId === id && newTabs.length > 0) {
          set({ 
            tabs: newTabs, 
            activeTabId: newTabs[newTabs.length - 1].id 
          });
        } else if (newTabs.length === 0) {
           // Always keep at least dashboard?
           set({ 
             tabs: [{ id: 'dashboard-default', title: 'Dashboard', view: 'dashboard', icon: 'LayoutDashboard' }], 
             activeTabId: 'dashboard-default' 
           });
        } else {
          set({ tabs: newTabs });
        }
      },

      setActiveTab: (id) => set({ activeTabId: id }),
      
      toggleSidebar: () => set((state) => {
        const isMobile = typeof window !== 'undefined' && window.innerWidth < 768;

        return isMobile
          ? { sidebarMobileOpen: !state.sidebarMobileOpen }
          : { sidebarOpen: !state.sidebarOpen };
      }),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),
      setSidebarMobileOpen: (open) => set({ sidebarMobileOpen: open }),
      setSidebarAccordionMode: (enabled) => set({ sidebarAccordionMode: enabled }),
      toggleSidebarAccordionMode: () =>
        set((state) => ({ sidebarAccordionMode: !state.sidebarAccordionMode })),
      
      closeAllTabs: () => set({ 
        tabs: [{ id: 'dashboard-default', title: 'Dashboard', view: 'dashboard', icon: 'LayoutDashboard' }], 
        activeTabId: 'dashboard-default' 
      }),

      closeOtherTabs: (id: string) => {
        const { tabs } = get();
        const targetTab = tabs.find(t => t.id === id);
        if (targetTab) {
          set({
            tabs: [targetTab],
            activeTabId: targetTab.id,
          });
        }
      },

      resetTabs: () => set({ 
        tabs: [{ id: 'dashboard-default', title: 'Dashboard', view: 'dashboard', icon: 'LayoutDashboard' }], 
        activeTabId: 'dashboard-default' 
      }),
    }),
    {
      name: 'admin-store',
      partialize: (state) => ({
        tabs: state.tabs,
        activeTabId: state.activeTabId,
        sidebarOpen: state.sidebarOpen,
        sidebarAccordionMode: state.sidebarAccordionMode,
      }),
    }
  )
);
