'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bell,
  FileText,
  Home,
  LayoutDashboard,
  LayoutGrid,
  LogIn,
  PanelsTopLeft,
  ShoppingBag,
  User,
} from 'lucide-react';
import { motion, useMotionValueEvent, useScroll } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAuthStore } from '@/store/useAuthStore';
import { useMenuStore } from '@/store/useMenuStore';

const iconMap: Record<string, typeof Home> = {
  Home,
  LayoutGrid,
  FileText,
  ShoppingBag,
  User,
  LogIn,
  LayoutDashboard,
  PanelsTopLeft,
  Bell,
};

interface BottomNavItem {
  href: string;
  icon: typeof Home;
  label: string;
  isCenter?: boolean;
}

const DEFAULT_BOTTOM_NAV: BottomNavItem[] = [
  { href: '/', icon: Home, label: 'Beranda' },
  { href: '/programs', icon: LayoutGrid, label: 'Programs' },
  { href: '/workspace', icon: PanelsTopLeft, label: 'Workspace', isCenter: true },
  { href: '/store', icon: ShoppingBag, label: 'Store' },
  { href: '/notifications', icon: Bell, label: 'Notifikasi' },
];

interface NavColorStyle {
  iconInactive: string;
  iconActive: string;
  textActive: string;
  notchBg: string;
}

const PALETTE_SWATCHES: NavColorStyle[] = [
  {
    iconInactive: 'text-primary/75 group-hover:text-primary',
    iconActive: 'text-primary',
    textActive: 'text-primary',
    notchBg: 'bg-primary',
  },
  {
    iconInactive: 'text-chart-2/80 group-hover:text-chart-2',
    iconActive: 'text-chart-2',
    textActive: 'text-chart-2',
    notchBg: 'bg-chart-2',
  },
  {
    iconInactive: 'text-chart-3/80 group-hover:text-chart-3',
    iconActive: 'text-chart-3',
    textActive: 'text-chart-3',
    notchBg: 'bg-chart-3',
  },
  {
    iconInactive: 'text-chart-4/85 group-hover:text-chart-4',
    iconActive: 'text-chart-4',
    textActive: 'text-chart-4',
    notchBg: 'bg-chart-4',
  },
  {
    iconInactive: 'text-chart-5/80 group-hover:text-chart-5',
    iconActive: 'text-chart-5',
    textActive: 'text-chart-5',
    notchBg: 'bg-chart-5',
  },
];

const getNavColor = (href: string, index: number): NavColorStyle => {
  if (href === '/') return PALETTE_SWATCHES[0];
  if (href.startsWith('/programs')) return PALETTE_SWATCHES[1];
  if (href.startsWith('/store')) return PALETTE_SWATCHES[2];
  if (href.startsWith('/notifications')) return PALETTE_SWATCHES[3];
  return PALETTE_SWATCHES[index % PALETTE_SWATCHES.length];
};

const BottomNavigation = () => {
  const pathname = usePathname();
  const [hidden, setHidden] = useState(false);
  const { scrollY } = useScroll();
  const { isAuthenticated } = useAuthStore();

  // Shared menu store (Admin -> Menu Management)
  const menuCache = useMenuStore((s) => s.cache);
  const fetchMenus = useMenuStore((s) => s.fetchMenus);
  const bottomMenus = menuCache['users:bottomnavigation']?.data ?? [];

  useEffect(() => {
    fetchMenus('users', 'bottomnavigation', { force: true });
  }, [fetchMenus, isAuthenticated]);

  const navItems = useMemo<BottomNavItem[]>(() => {
    const filteredDynamicMenus = bottomMenus
      .filter((m) => !m.parent_id)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const baseList: BottomNavItem[] =
      filteredDynamicMenus.length > 0
        ? filteredDynamicMenus.map((m) => {
            const IconComponent = iconMap[m.icon || ''] || LayoutGrid;
            const isCenter =
              m.url === '/workspace' || m.seed_key === 'users.bottom.workspace';

            return {
              href: m.url,
              icon: IconComponent,
              label: m.name,
              isCenter,
            };
          })
        : DEFAULT_BOTTOM_NAV;

    return isAuthenticated
      ? baseList
      : baseList.filter((item) => item.href !== '/workspace');
  }, [bottomMenus, isAuthenticated]);

  const { leftItems, centerItem, rightItems } = useMemo(() => {
    const centerIdx = navItems.findIndex((item) => item.isCenter);
    if (centerIdx === -1) {
      return { leftItems: navItems, centerItem: null, rightItems: [] as BottomNavItem[] };
    }
    return {
      leftItems: navItems.slice(0, centerIdx),
      centerItem: navItems[centerIdx],
      rightItems: navItems.slice(centerIdx + 1),
    };
  }, [navItems]);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = scrollY.getPrevious() || 0;
    if (latest > previous && latest > 150) {
      setHidden(true);
    } else {
      setHidden(false);
    }
  });

  const renderTab = (item: BottomNavItem, index: number) => {
    const isActive =
      pathname === item.href ||
      (item.href !== '/' && pathname?.startsWith(item.href));
    const Icon = item.icon;
    const color = getNavColor(item.href, index);

    return (
      <Link
        key={`${item.href}-${item.label}`}
        href={item.href}
        aria-label={item.label}
        aria-current={isActive ? 'page' : undefined}
        className="group relative flex h-full w-full min-w-0 flex-col items-center justify-center gap-1 px-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      >
        {isActive && (
          <span
            className={cn(
              'absolute top-0 h-[3.5px] w-7 rounded-b-full',
              color.notchBg
            )}
            aria-hidden="true"
          />
        )}

        <Icon
          className={cn(
            'size-[19px] transition-colors duration-200',
            isActive
              ? cn(color.iconActive, 'stroke-[2.25]')
              : color.iconInactive
          )}
        />
        <span
          className={cn(
            'max-w-[64px] truncate text-[10px] leading-tight tracking-tight transition-colors',
            isActive
              ? cn('font-semibold', color.textActive)
              : 'font-medium text-muted-foreground group-hover:text-foreground'
          )}
        >
          {item.label}
        </span>
      </Link>
    );
  };

  return (
    <motion.div
      variants={{
        visible: { y: 0 },
        hidden: { y: 'calc(100% + 2.5rem)' },
      }}
      animate={hidden ? 'hidden' : 'visible'}
      transition={{ duration: 0.28, ease: 'easeInOut' }}
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 px-3 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] md:hidden"
    >
      {centerItem ? (
        <nav
          aria-label="Navigasi bawah mobile"
          className="pointer-events-auto relative mx-auto flex h-16 w-full max-w-md items-stretch"
        >
          {/* Left wing with flat top/bottom/left borders */}
          <div className="flex flex-1 items-center rounded-l-2xl border-y border-l border-primary/25 bg-card pl-1">
            {leftItems.map((item, idx) => renderTab(item, idx))}
          </div>

          {/* Center SVG cradle hugging the solid Workspace button seamlessly */}
          <div className="relative h-16 w-[88px] shrink-0">
            {(() => {
              const isCenterActive =
                pathname === centerItem.href ||
                (centerItem.href !== '/' && pathname?.startsWith(centerItem.href));
              const CenterIcon = centerItem.icon;

              return (
                <>
                  <svg
                    viewBox="0 0 88 64"
                    fill="none"
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 h-16 w-[88px] overflow-visible"
                  >
                    {/* Solid card cutout curving cleanly beneath the button */}
                    <path
                      d="M 0 0.5 L 5 0.5 C 12 0.5 14 6 16 14 C 19.5 26 30 31.5 44 31.5 C 58 31.5 68.5 26 72 14 C 74 6 76 0.5 83 0.5 L 88 0.5 L 88 63.5 L 0 63.5 Z"
                      className="fill-card"
                    />
                    {/* Curved hug line highlights smoothly in primary when Workspace is active */}
                    <path
                      d="M 0 0.5 L 5 0.5 C 12 0.5 14 6 16 14 C 19.5 26 30 31.5 44 31.5 C 58 31.5 68.5 26 72 14 C 74 6 76 0.5 83 0.5 L 88 0.5"
                      strokeWidth={isCenterActive ? '1.5' : '1'}
                      className={cn(
                        'transition-all duration-300',
                        isCenterActive ? 'stroke-primary/70' : 'stroke-primary/25'
                      )}
                    />
                    {/* Bottom straight border line connecting left & right wings */}
                    <path
                      d="M 0 63.5 L 88 63.5"
                      strokeWidth="1"
                      className="stroke-primary/25"
                    />
                  </svg>

                  <Link
                    key={`${centerItem.href}-${centerItem.label}`}
                    href={centerItem.href}
                    aria-label={centerItem.label}
                    aria-current={isCenterActive ? 'page' : undefined}
                    className="group relative z-10 flex h-full w-full flex-col items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:rounded-full"
                  >
                    <motion.div
                      animate={
                        isCenterActive
                          ? { y: -2, scale: 1.05 }
                          : { y: 0, scale: 1 }
                      }
                      whileTap={{ scale: 0.92 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                      className="absolute -top-[22px] flex size-12 items-center justify-center rounded-full bg-primary text-primary-foreground"
                    >
                      {/* Gentle breathing pulse ring when Workspace is active (clear mobile indicator without shadow) */}
                      {isCenterActive && (
                        <motion.span
                          aria-hidden="true"
                          initial={{ scale: 1, opacity: 0.5 }}
                          animate={{ scale: [1, 1.24, 1], opacity: [0.55, 0, 0.55] }}
                          transition={{
                            duration: 2.6,
                            repeat: Infinity,
                            ease: 'easeInOut',
                          }}
                          className="pointer-events-none absolute inset-0 rounded-full border-2 border-primary/60"
                        />
                      )}

                      <motion.span
                        animate={isCenterActive ? { scale: 1.08 } : { scale: 1 }}
                        transition={{ type: 'spring', stiffness: 400, damping: 22 }}
                        className="relative z-10 flex items-center justify-center"
                      >
                        <CenterIcon
                          className={cn(
                            'size-5 transition-all duration-200',
                            isCenterActive && 'stroke-[2.3]'
                          )}
                        />
                      </motion.span>
                    </motion.div>

                    <span
                      className={cn(
                        'mt-[38px] max-w-[74px] truncate text-[10px] leading-tight tracking-tight transition-colors duration-200',
                        isCenterActive
                          ? 'font-semibold text-primary'
                          : 'font-medium text-muted-foreground group-hover:text-foreground'
                      )}
                    >
                      {centerItem.label}
                    </span>

                    {isCenterActive && (
                      <motion.span
                        initial={{ scaleX: 0, opacity: 0 }}
                        animate={{ scaleX: 1, opacity: 1 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="absolute bottom-0 h-[3.5px] w-7 rounded-t-full bg-primary"
                        aria-hidden="true"
                      />
                    )}
                  </Link>
                </>
              );
            })()}
          </div>

          {/* Right wing with flat top/bottom/right borders */}
          <div className="flex flex-1 items-center rounded-r-2xl border-y border-r border-primary/25 bg-card pr-1">
            {rightItems.map((item, idx) => renderTab(item, idx + leftItems.length + 1))}
          </div>
        </nav>
      ) : (
        <nav
          aria-label="Navigasi bawah mobile"
          className="pointer-events-auto mx-auto flex h-16 w-full max-w-md items-center justify-around rounded-2xl border border-primary/25 bg-card px-1.5"
        >
          {navItems.map((item, idx) => renderTab(item, idx))}
        </nav>
      )}
    </motion.div>
  );
};

export default BottomNavigation;
