'use client';

import React from 'react';
import {
  Activity,
  Archive,
  ArrowLeftRight,
  Award,
  BarChart3,
  Blocks,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarRange,
  ChevronRight,
  CircleDollarSign,
  ClipboardCheck,
  Clock,
  Coins,
  Database,
  ExternalLink,
  FileCheck2,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FoldVertical,
  FolderTree,
  Globe,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Image,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Network,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PanelsTopLeft,
  PieChart,
  Receipt,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tags,
  Ticket,
  Truck,
  UserCheck,
  Users,
  X,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  useAdminStore,
  type AdminViewKey,
} from '@/store/useAdminStore';
import { useAuthStore } from '@/store/useAuthStore';
import { useMenuStore } from '@/store/useMenuStore';
import { ModeToggle } from '@/components/mode-toggle';
import type { Menu as MenuType } from '@/types/system';
import {
  buildMenuTree,
  filterMenuTree,
  getCollapsedMenuItems,
} from './adminSidebarMenu';

const IconMap: Record<string, LucideIcon> = {
  Activity,
  Archive,
  ArrowLeftRight,
  Award,
  BarChart3,
  Blocks,
  Bookmark,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarRange,
  CircleDollarSign,
  ClipboardCheck,
  Clock,
  Coins,
  Database,
  ExternalLink,
  FileCheck2,
  FileQuestion,
  FileSpreadsheet,
  FileText,
  FolderTree,
  Globe,
  GraduationCap,
  HardDrive,
  HelpCircle,
  Image,
  Layers,
  LayoutDashboard,
  LifeBuoy,
  MapPin,
  Menu,
  MessageSquare,
  Network,
  Package,
  Palette,
  PanelsTopLeft,
  PieChart,
  Receipt,
  Settings,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Star,
  Tags,
  Ticket,
  Truck,
  UserCheck,
  Users,
};

const EMPTY_MENUS: MenuType[] = [];

// Hardcoded fallback so sidebar renders instantly while API loads.
const FALLBACK_ADMIN_MENUS: MenuType[] = [
  { id: -1, name: 'Dashboard', icon: 'LayoutDashboard', url: 'admin://view/dashboard', layout: 'admin', section: 'sidebar', order: 0, parent_id: null },
  { id: -2, name: 'Users', icon: 'Users', url: 'admin://view/users', layout: 'admin', section: 'sidebar', order: 1, parent_id: null },
  { id: -3, name: 'Menu', icon: 'Menu', url: 'admin://view/menus', layout: 'admin', section: 'sidebar', order: 2, parent_id: null },
  { id: -4, name: 'Settings', icon: 'Settings', url: 'admin://view/settings', layout: 'admin', section: 'sidebar', order: 3, parent_id: null },
];

function getMenuViewKey(menu: MenuType): string | null {
  if (menu.url?.startsWith('admin://view/')) {
    return menu.url.replace('admin://view/', '');
  }
  if (menu.url === '/admin/consolidation') {
    return 'consolidation';
  }
  return null;
}

function findAncestorIdsForView(
  nodes: MenuType[],
  activeView: string | null,
  ancestors: number[] = [],
): number[] {
  if (!activeView) return [];
  for (const node of nodes) {
    if (getMenuViewKey(node) === activeView) {
      return ancestors;
    }
    const children = node.children ?? [];
    if (children.length > 0) {
      const found = findAncestorIdsForView(children, activeView, [...ancestors, node.id]);
      if (found.length > 0) return found;
    }
  }
  return [];
}

function nodeContainsView(node: MenuType, activeView: string | null): boolean {
  if (!activeView) return false;
  if (getMenuViewKey(node) === activeView) return true;
  return (node.children ?? []).some((child) => nodeContainsView(child, activeView));
}

export function AdminSidebar() {
  const {
    addTab,
    tabs,
    activeTabId,
    sidebarMobileOpen,
    sidebarOpen,
    sidebarAccordionMode,
    setSidebarMobileOpen,
    toggleSidebar,
    toggleSidebarAccordionMode,
  } = useAdminStore();
  const activeView = React.useMemo(
    () => tabs.find((tab) => tab.id === activeTabId)?.view ?? null,
    [tabs, activeTabId],
  );
  const { logout } = useAuthStore();
  const [isMobile, setIsMobile] = React.useState(false);
  const [expandedMenuIds, setExpandedMenuIds] = React.useState<Set<number>>(
    () => new Set(),
  );
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const sidebarRef = React.useRef<HTMLElement>(null);
  const searchInputRef = React.useRef<HTMLInputElement>(null);
  const mobileTriggerRef = React.useRef<HTMLElement | null>(null);

  // Shared menu store - cached and deduplicated.
  const menuCache = useMenuStore((state) => state.cache);
  const fetchMenus = useMenuStore((state) => state.fetchMenus);
  const sidebarMenus = menuCache['admin:sidebar']?.data ?? EMPTY_MENUS;

  const dynamicMenus = React.useMemo(() => {
    if (sidebarMenus.length > 0) {
      return [...sidebarMenus].sort(
        (left, right) => (left.order ?? 0) - (right.order ?? 0),
      );
    }

    return FALLBACK_ADMIN_MENUS;
  }, [sidebarMenus]);

  const menuTree = React.useMemo(
    () => buildMenuTree(dynamicMenus),
    [dynamicMenus],
  );
  const visibleMenus = React.useMemo(
    () => filterMenuTree(menuTree, searchQuery),
    [menuTree, searchQuery],
  );
  const collapsedMenuItems = React.useMemo(
    () => getCollapsedMenuItems(menuTree),
    [menuTree],
  );
  const isSearching = searchQuery.trim().length > 0;
  const isSidebarExpanded = isMobile || sidebarOpen;

  React.useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const syncMobileState = () => setIsMobile(mobileQuery.matches);

    syncMobileState();
    mobileQuery.addEventListener('change', syncMobileState);

    return () => mobileQuery.removeEventListener('change', syncMobileState);
  }, []);

  React.useEffect(() => {
    if (!isMobile || !sidebarMobileOpen) {
      return;
    }

    mobileTriggerRef.current = document.activeElement as HTMLElement | null;
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const getFocusableElements = () => {
      const sidebar = sidebarRef.current;

      if (!sidebar) {
        return [];
      }

      return Array.from(sidebar.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), '
        + 'select:not([disabled]), textarea:not([disabled]), '
        + '[tabindex]:not([tabindex="-1"])',
      )).filter((element) => (
        !element.hidden && element.getClientRects().length > 0
      ));
    };

    const focusableElements = getFocusableElements();
    focusableElements[0]?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setSidebarMobileOpen(false);
        return;
      }

      if (event.key !== 'Tab') {
        return;
      }

      const elements = getFocusableElements();

      if (elements.length === 0) {
        event.preventDefault();
        return;
      }

      const firstElement = elements[0];
      const lastElement = elements[elements.length - 1];

      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      window.requestAnimationFrame(() => mobileTriggerRef.current?.focus());
    };
  }, [isMobile, setSidebarMobileOpen, sidebarMobileOpen]);

  React.useEffect(() => {
    fetchMenus('admin', 'sidebar');
  }, [fetchMenus]);

  React.useEffect(() => {
    const activeAncestors = findAncestorIdsForView(menuTree, activeView);

    if (sidebarAccordionMode) {
      // Accordion ON (desktop & mobile): close everything else and expand only the active tab's group.
      setExpandedMenuIds(new Set(activeAncestors));
      return;
    }

    // Accordion OFF: keep user's last dropdown positions intact.
    // On initial mount before any manual toggle, ensure active ancestors are visible.
    setExpandedMenuIds((currentIds) => {
      if (currentIds.size === 0 && activeAncestors.length > 0) {
        return new Set(activeAncestors);
      }
      return currentIds;
    });
  }, [menuTree, sidebarAccordionMode, activeView]);

  // Keep mobile drawer synced to the active menu group only when accordion mode is ON.
  React.useEffect(() => {
    if (!isMobile || !sidebarMobileOpen || !sidebarAccordionMode) return;
    const activeAncestors = findAncestorIdsForView(menuTree, activeView);
    setExpandedMenuIds(new Set(activeAncestors));
  }, [isMobile, sidebarMobileOpen, sidebarAccordionMode, menuTree, activeView]);

  const handleLogout = async () => {
    await logout();
    window.location.href = '/auth/login';
  };

  const openMenu = (menu: MenuType) => {
    if (menu.url?.startsWith('admin://view/')) {
      const viewKey = menu.url.replace('admin://view/', '');
      addTab({
        title: menu.name,
        view: viewKey as AdminViewKey,
        icon: menu.icon || 'LayoutDashboard',
      });
    } else if (menu.url === '/admin/consolidation') {
      addTab({
        title: menu.name,
        view: 'consolidation',
        icon: menu.icon || 'Network',
      });
    } else {
      window.location.href = menu.url;
    }

    if (window.innerWidth < 768) {
      setSidebarMobileOpen(false);
    }
  };

  const toggleParentMenu = (menuId: number, depth: number) => {
    setExpandedMenuIds((currentIds) => {
      if (sidebarAccordionMode && depth === 0) {
        // Accordion ON (desktop & mobile): opening one top-level group collapses all other groups.
        if (currentIds.has(menuId)) {
          return new Set();
        }
        return new Set([menuId]);
      }

      const nextIds = new Set(currentIds);

      if (nextIds.has(menuId)) {
        nextIds.delete(menuId);
      } else {
        nextIds.add(menuId);
      }

      return nextIds;
    });
  };

  const toggleSearchPanel = () => {
    if (!isSidebarExpanded) {
      toggleSidebar();
      setSearchOpen(true);
      window.requestAnimationFrame(() => searchInputRef.current?.focus());
      return;
    }

    setSearchOpen((prev) => {
      const next = !prev;
      if (next) {
        window.requestAnimationFrame(() => searchInputRef.current?.focus());
      } else {
        setSearchQuery('');
      }
      return next;
    });
  };

  const handleToggleAccordionMode = () => {
    const nextMode = !sidebarAccordionMode;
    toggleSidebarAccordionMode();
    if (nextMode) {
      // Immediately collapse all and keep only the active tab's group open.
      const activeAncestors = findAncestorIdsForView(menuTree, activeView);
      setExpandedMenuIds(new Set(activeAncestors));
    }
  };

  const renderExpandedMenus = (
    menus: ReturnType<typeof buildMenuTree>,
    depth = 0,
  ): React.ReactNode => menus.map((menu) => {
    const Icon = (menu.icon && IconMap[menu.icon]) || LayoutDashboard;
    const hasChildren = menu.children.length > 0;
    const isExpanded = isSearching || expandedMenuIds.has(menu.id);
    const isActiveLeaf = !hasChildren && getMenuViewKey(menu) === activeView;
    const hasActiveChild = hasChildren && nodeContainsView(menu, activeView);
    const submenuId = `admin-sidebar-menu-${menu.id}`;

    return (
      <div key={menu.id} className={cn(hasChildren && depth === 0 && 'mt-2.5')}>
        <Button
          type="button"
          variant={isActiveLeaf ? 'default' : 'ghost'}
          className={cn(
            'h-11 w-full justify-start gap-3 overflow-hidden rounded-lg px-3 transition-all md:h-9',
            isActiveLeaf
              ? 'bg-primary font-semibold text-primary-foreground shadow-xs hover:bg-primary/90 hover:text-primary-foreground'
              : hasChildren && depth === 0
                ? cn(
                    'border text-[11px] font-bold uppercase tracking-wider shadow-[0_2px_4px_rgba(15,23,42,0.06)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.35)]',
                    hasActiveChild
                      ? 'border-chart-2/60 bg-chart-2/20 text-foreground hover:bg-chart-2/25'
                      : 'border-chart-2/30 bg-chart-2/10 text-foreground/90 hover:border-chart-2/50 hover:bg-chart-2/15 hover:text-foreground',
                  )
                : hasChildren
                  ? cn(
                      'border',
                      hasActiveChild
                        ? 'border-chart-2/50 bg-chart-2/15 font-semibold text-foreground hover:bg-chart-2/20'
                        : 'border-chart-2/25 bg-chart-2/5 text-foreground/85 hover:bg-chart-2/12 hover:text-foreground',
                    )
                  : 'text-foreground/85 hover:bg-primary/10 hover:text-primary',
          )}
          style={{ paddingLeft: `${12 + depth * 10}px` }}
          aria-controls={hasChildren ? submenuId : undefined}
          aria-expanded={hasChildren ? isExpanded : undefined}
          aria-current={isActiveLeaf ? 'page' : undefined}
          onClick={() => (
            hasChildren ? toggleParentMenu(menu.id, depth) : openMenu(menu)
          )}
        >
          <Icon
            className={cn(
              'shrink-0',
              hasChildren && depth === 0 ? 'size-3.5' : depth === 0 ? 'size-5' : 'size-4',
              hasChildren && depth === 0 && 'text-chart-2',
            )}
          />
          <span className="min-w-0 flex-1 truncate text-left">{menu.name}</span>
          {hasActiveChild && !isExpanded && (
            <span
              className="size-1.5 shrink-0 rounded-full bg-chart-2"
              aria-hidden="true"
            />
          )}
          {hasChildren && (
            <ChevronRight
              className={cn(
                'size-3.5 shrink-0 text-chart-2 transition-transform duration-200',
                isExpanded && 'rotate-90',
              )}
            />
          )}
        </Button>

        {hasChildren && (
          <div
            id={submenuId}
            role="group"
            aria-hidden={!isExpanded}
            inert={!isExpanded}
            className={cn(
              'grid transition-[grid-template-rows] duration-200 ease-out',
              isExpanded ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]',
            )}
          >
            <div className="min-h-0 overflow-hidden">
              <div className="ml-3 mt-1.5 flex flex-col gap-0.5 rounded-r-md border-l-2 border-chart-2/40 bg-transparent pb-1 pl-2">
                {renderExpandedMenus(menu.children, depth + 1)}
              </div>
            </div>
          </div>
        )}
      </div>
    );
  });

  const renderCollapsedMenus = () =>
    menuTree.map((root, index) => {
      const hasChildren = root.children.length > 0;

      if (!hasChildren) {
        const Icon = (root.icon && IconMap[root.icon]) || FileText;
        const isActive = getMenuViewKey(root) === activeView;
        return (
          <React.Fragment key={root.id}>
            <Button
              type="button"
              variant={isActive ? 'default' : 'ghost'}
              size="icon"
              className={cn(
                'size-9 shrink-0 rounded-lg transition-colors',
                isActive
                  ? 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 hover:text-primary-foreground'
                  : 'text-foreground/75 hover:bg-chart-2/15 hover:text-chart-2',
              )}
              title={root.name}
              aria-label={root.name}
              aria-current={isActive ? 'page' : undefined}
              onClick={() => openMenu(root)}
            >
              <Icon className="size-5" />
            </Button>
            {index < menuTree.length - 1 && (
              <div
                className="my-1.5 h-px w-8 bg-chart-2/35"
                aria-hidden="true"
              />
            )}
          </React.Fragment>
        );
      }

      const groupLeaves = getCollapsedMenuItems([root]);
      if (groupLeaves.length === 0) return null;
      const groupHasActive = nodeContainsView(root, activeView);

      return (
        <React.Fragment key={root.id}>
          <div
            title={root.name}
            aria-label={`Grup ${root.name}`}
            className={cn(
              'flex flex-col items-center gap-1 rounded-xl border p-1 transition-colors',
              groupHasActive
                ? 'border-chart-2/70 bg-chart-2/20 shadow-xs'
                : 'border-chart-2/30 bg-chart-2/10',
            )}
          >
            {groupLeaves.map((leaf) => {
              const Icon = (leaf.icon && IconMap[leaf.icon]) || FileText;
              const isActive = getMenuViewKey(leaf) === activeView;
              return (
                <Button
                  key={leaf.id}
                  type="button"
                  variant={isActive ? 'default' : 'ghost'}
                  size="icon"
                  className={cn(
                    'size-8 shrink-0 rounded-lg transition-colors',
                    isActive
                      ? 'bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 hover:text-primary-foreground'
                      : 'text-foreground/75 hover:bg-chart-2/20 hover:text-chart-2',
                  )}
                  title={`${root.name} · ${leaf.name}`}
                  aria-label={leaf.name}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => openMenu(leaf)}
                >
                  <Icon className="size-4" />
                </Button>
              );
            })}
          </div>
          {index < menuTree.length - 1 && (
            <div
              className="my-1.5 h-px w-8 bg-chart-2/35"
              aria-hidden="true"
            />
          )}
        </React.Fragment>
      );
    });

  const showNoResults = isSearching && visibleMenus.length === 0;

  const expandedNavigation = (
    <nav aria-label="Menu admin" className="flex flex-col gap-1">
      {showNoResults ? (
        <p className="px-3 py-6 text-center text-xs text-muted-foreground">
          Menu &quot;{searchQuery.trim()}&quot; tidak ditemukan.
        </p>
      ) : (
        renderExpandedMenus(visibleMenus)
      )}
    </nav>
  );

  const collapsedNavigation = (
    <nav
      aria-label="Menu admin ringkas"
      className="flex flex-col items-center gap-1"
    >
      {renderCollapsedMenus()}
    </nav>
  );

  return (
    <>
      {sidebarMobileOpen && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/10 transition-opacity duration-200 dark:bg-slate-950/25 md:hidden"
          aria-label="Tutup sidebar"
          onClick={() => setSidebarMobileOpen(false)}
        />
      )}

      <aside
        ref={sidebarRef}
        data-state={sidebarOpen ? 'expanded' : 'collapsed'}
        role={isMobile ? 'dialog' : undefined}
        aria-label={isMobile ? 'Navigasi admin' : undefined}
        aria-modal={isMobile && sidebarMobileOpen ? true : undefined}
        aria-hidden={isMobile && !sidebarMobileOpen}
        inert={isMobile && !sidebarMobileOpen}
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex h-dvh w-[86vw] max-w-80 flex-col overflow-hidden border-r border-border bg-card transition-transform duration-200 ease-out',
          'md:h-auto md:max-w-none md:border-border md:bg-card md:transition-[width,transform]',
          sidebarMobileOpen ? 'translate-x-0' : '-translate-x-full',
          'md:translate-x-0',
          sidebarOpen ? 'md:w-[280px]' : 'md:w-[80px] md:items-center',
        )}
      >
        <div
          className={cn(
            'flex h-16 w-full shrink-0 items-center border-b border-border/60',
            isSidebarExpanded ? 'justify-between px-4' : 'justify-center px-2',
          )}
        >
          <Link
            href="/"
            className="flex min-w-0 items-center gap-2 text-xl font-bold text-primary md:hidden"
          >
            <img
              src="/logo/arkanin-logo.png"
              alt="Arkanin"
              className="size-8 shrink-0 object-contain"
            />
            <span className="truncate">
              Arkanin
              <span className="font-normal text-muted-foreground">.Admin</span>
            </span>
          </Link>

          {sidebarOpen ? (
            <>
              <Link
                href="/"
                className="hidden min-w-0 items-center gap-2 text-xl font-bold text-primary md:flex"
              >
                <img
                  src="/logo/arkanin-logo.png"
                  alt="Arkanin"
                  className="size-8 shrink-0 object-contain"
                />
                <span className="truncate">
                  Arkanin
                  <span className="font-normal text-muted-foreground">.Admin</span>
                </span>
              </Link>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="hidden shrink-0 md:inline-flex"
                aria-label="Ciutkan sidebar"
                title="Ciutkan sidebar"
                onClick={toggleSidebar}
              >
                <PanelLeftClose className="size-5" />
              </Button>
            </>
          ) : (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="hidden md:inline-flex"
              aria-label="Perluas sidebar"
              title="Perluas sidebar"
              onClick={toggleSidebar}
            >
              <PanelLeftOpen className="size-5" />
            </Button>
          )}

          <Button
            type="button"
            variant="outline"
            size="icon"
            className="ml-auto size-11 shrink-0 rounded-md border-border bg-muted md:hidden"
            aria-label="Tutup navigasi admin"
            onClick={() => setSidebarMobileOpen(false)}
          >
            <PanelLeftClose className="size-5" />
          </Button>
        </div>

        {/* Sticky Sidebar Utility Bar (below Logo, does not scroll): Search + ModeToggle + Accordion ON/OFF (hidden when minimized) */}
        {isSidebarExpanded && (
          <div className="w-full shrink-0 border-b border-border/60 bg-card/95 px-3 py-2">
            <div className="flex items-center justify-between gap-2">
              <Button
                type="button"
                variant={searchOpen || isSearching ? 'secondary' : 'outline'}
                size="icon"
                onClick={toggleSearchPanel}
                aria-expanded={searchOpen || isSearching}
                aria-label="Cari menu sidebar"
                title={searchOpen ? 'Tutup pencarian menu' : 'Cari menu'}
                className={cn(
                  'size-9 shrink-0 rounded-lg border-border transition-colors',
                  (searchOpen || isSearching) && 'border-primary/40 bg-primary/10 text-primary hover:bg-primary/15',
                )}
              >
                <Search className="size-4" />
              </Button>

              <ModeToggle className="size-9 shrink-0 rounded-lg border border-border bg-background text-foreground hover:bg-muted" />

              <button
                type="button"
                onClick={handleToggleAccordionMode}
                aria-pressed={sidebarAccordionMode}
                title={
                  sidebarAccordionMode
                    ? 'Mode Accordion ON: hanya 1 grup menu terbuka (klik untuk matikan)'
                    : 'Mode Accordion OFF: setiap dropdown bertahan di posisi terakhirnya (klik untuk aktifkan)'
                }
                className={cn(
                  'inline-flex h-9 flex-1 items-center justify-between gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors',
                  sidebarAccordionMode
                    ? 'border-chart-2/45 bg-chart-2/15 text-foreground hover:bg-chart-2/20'
                    : 'border-border bg-muted/40 text-muted-foreground hover:bg-muted hover:text-foreground',
                )}
              >
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <FoldVertical className={cn('size-3.5 shrink-0', sidebarAccordionMode && 'text-chart-2')} />
                  <span className="truncate">Accordion</span>
                </span>
                <span
                  className={cn(
                    'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide',
                    sidebarAccordionMode
                      ? 'bg-chart-2 text-white'
                      : 'bg-background text-muted-foreground border border-border',
                  )}
                >
                  {sidebarAccordionMode ? 'ON' : 'OFF'}
                </span>
              </button>
            </div>

            {(searchOpen || isSearching) && (
              <div className="relative mt-2">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  ref={searchInputRef}
                  type="search"
                  value={searchQuery}
                  placeholder="Cari menu..."
                  aria-label="Cari menu"
                  className="h-9 bg-background pl-8 pr-9 text-xs"
                  onChange={(event) => setSearchQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') {
                      setSearchQuery('');
                      setSearchOpen(false);
                    }
                  }}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="absolute right-0 top-0 size-9"
                  aria-label="Tutup dan hapus pencarian menu"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchOpen(false);
                  }}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
            )}
          </div>
        )}

        <div
          className={cn(
            'min-h-0 w-full flex-1 overscroll-contain overflow-y-auto px-3 py-3',
            isSidebarExpanded ? 'md:px-3' : 'md:px-2',
          )}
        >
          {isSidebarExpanded ? expandedNavigation : collapsedNavigation}
        </div>

        <div
          className={cn(
            'w-full shrink-0 border-t px-4 py-4',
            isSidebarExpanded ? 'md:px-4' : 'md:px-2',
          )}
        >
          <Button
            type="button"
            variant="outline"
            size={isSidebarExpanded ? 'default' : 'icon'}
            className={cn(
              'h-11 w-full text-red-500 hover:bg-red-50 hover:text-red-600 md:h-9 dark:hover:bg-red-950/30',
              isSidebarExpanded ? 'justify-start' : 'justify-center px-0',
            )}
            title={!isSidebarExpanded ? 'Logout' : undefined}
            aria-label={!isSidebarExpanded ? 'Logout' : undefined}
            onClick={handleLogout}
          >
            <LogOut className={cn('size-5', isSidebarExpanded && 'mr-1')} />
            {isSidebarExpanded && 'Logout'}
          </Button>
        </div>
      </aside>
    </>
  );
}
