'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { useAdminStore } from '@/store/useAdminStore';
import { useAuthStore } from '@/store/useAuthStore';
import { cn } from '@/lib/utils';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { PageLoader } from '@/components/ui/loaders';
import PlaceholderView from '../views/PlaceholderView';

const lazyView = (loader: () => Promise<{ default: React.ComponentType<any> }>) =>
  dynamic(loader, {
    ssr: false,
    loading: () => (
      <div className="py-20">
        <PageLoader text="Memuat modul admin..." />
      </div>
    ),
  });

const DashboardView = lazyView(() => import('../views/Dashboard/view'));
const UsersView = lazyView(() => import('../views/Users/view'));
const FinanceView = lazyView(() => import('../views/finance/view'));
const CMSPostsView = lazyView(() => import('../views/CMSPosts/view'));
const MentorsView = lazyView(() => import('../views/Mentors/view'));
const ProgramsView = lazyView(() => import('../views/Programs/view'));
const TagsView = lazyView(() => import('../views/Tags/view'));
const ComponentsView = lazyView(() => import('../views/Components/view'));
const ProgramContentView = lazyView(() => import('../views/ProgramContent/view'));
const CurriculumBuilderView = lazyView(() => import('../views/CurriculumBuilder/view'));
const RolesPermissionsView = lazyView(() => import('../views/RolesPermissions/view'));
const MenuManagementView = lazyView(() => import('../views/MenuManagement/view'));
const ColorPaletteView = lazyView(() => import('../views/ColorPalette/view'));
const ConsolidationView = lazyView(() => import('../views/Consolidation/view'));
const AssessmentContextsView = lazyView(() => import('../views/AssessmentContexts/view'));
const AssessmentQuestionsView = lazyView(() => import('../views/AssessmentQuestions/view'));
const ComponentAssessmentsView = lazyView(() => import('../views/ComponentAssessments/view'));
const ComponentCertificatesView = lazyView(() => import('../views/ComponentCertificates/view'));
const MonitorProctoringView = lazyView(() => import('../views/MonitorProctoring/view'));
const MonitorAnalysisView = lazyView(() => import('../views/MonitorAnalysis/view'));
const MonitorAssessmentResultsView = lazyView(() => import('../views/MonitorAssessmentResults/view'));
const MonitorCertificateValidationView = lazyView(() => import('../views/MonitorCertificateValidation/view'));
const MonitorSessionsView = lazyView(() => import('../views/MonitorSessions/view'));
const EnrollmentsView = lazyView(() => import('../views/Enrollments/view'));
const ScheduleAvailableTimeView = lazyView(() => import('../views/ScheduleAvailableTime/view'));
const BookingApprovalsView = lazyView(() => import('../views/BookingApprovals/view'));
const SchedulePhysicalRoomView = lazyView(() => import('../views/SchedulePhysicalRoom/view'));
const ComponentSchedulesView = lazyView(() => import('../views/ComponentSchedules/view'));
const ComponentLinksView = lazyView(() => import('../views/ComponentLinks/view'));
const MonitorScheduleEvaluationsView = lazyView(() => import('../views/MonitorScheduleEvaluations/view'));
const DatabaseManagerView = lazyView(() => import('../views/DatabaseManager/view'));
const FinanceHoldsView = lazyView(() => import('../views/FinanceHolds/view'));
const FinanceTransactions = lazyView(() => import('../views/finance/FinanceTransactions'));
const FinanceInvoices = lazyView(() => import('../views/finance/FinanceInvoices'));
const FinanceReports = lazyView(() => import('../views/finance/FinanceReports'));
const FinanceOrdersView = lazyView(() => import('../views/FinanceOrders/view'));
const StoreCatalogView = lazyView(() => import('../views/StoreCatalog/view'));
const StoreShipmentsView = lazyView(() => import('../views/StoreShipments/view'));
const MediaLibraryView = lazyView(() => import('../views/MediaLibrary/view'));

const CMSPagesView = () => <CMSPostsView resource="pages" />;
const GeneralSettingsPlaceholder = () => <PlaceholderView title="General Settings" viewKey="settings" />;

const ViewMap: Record<string, React.ComponentType<any>> = {
  'dashboard': DashboardView,
  'users': UsersView,
  'finance': FinanceView,
  'cms-posts': CMSPostsView,
  'mentors': MentorsView,
  'programs': ProgramsView,
  'tags': TagsView,
  'components': ComponentsView,
  'media-library': MediaLibraryView,
  'program-content': ProgramContentView,
  'curriculum-builder': CurriculumBuilderView,
  'menus': MenuManagementView,
  'colorpalette': ColorPaletteView,
  'consolidation': ConsolidationView,
  'branches': ConsolidationView,
  'assessment-contexts': AssessmentContextsView,
  'assessment-questions': AssessmentQuestionsView,
  'component-assessments': ComponentAssessmentsView,
  'component-certificates': ComponentCertificatesView,
  'monitor-proctoring': MonitorProctoringView,
  'monitor-sessions': MonitorSessionsView,
  'monitor-analysis': MonitorAnalysisView,
  'monitor-assessment-results': MonitorAssessmentResultsView,
  'monitor-certificate-validation': MonitorCertificateValidationView,
  'monitor-schedule-evaluations': MonitorScheduleEvaluationsView,
  'enrollments': EnrollmentsView,
  'schedule-available-time': ScheduleAvailableTimeView,
  'booking-approvals': BookingApprovalsView,
  'schedule-physical-room': SchedulePhysicalRoomView,
  'component-schedules': ComponentSchedulesView,
  'component-links': ComponentLinksView,
  'database-manager': DatabaseManagerView,
  'finance-orders': FinanceOrdersView,
  'finance-invoices': FinanceInvoices,
  'finance-transactions': FinanceTransactions,
  'finance-reports': FinanceReports,
  'finance-holds': FinanceHoldsView,
  'store-catalog': StoreCatalogView,
  'store-shipments': StoreShipmentsView,
  'roles': RolesPermissionsView,
  'cms-pages': CMSPagesView,
  'settings': GeneralSettingsPlaceholder,
};

const ViewPermissions: Record<string, string[]> = {
  'dashboard': ['view_dashboard_global', 'view_dashboard_branch', 'view_dashboard_finance', 'view_dashboard_learning'],
  'users': ['manage_users_global', 'manage_users_branch'],
  'finance': ['view_finance_analytics'],
  'cms-posts': ['manage_cms_content', 'publish_cms_content', 'manage_global_settings'],
  'mentors': ['manage_students', 'view_dashboard_learning'],
  'programs': ['program.view', 'program.create', 'program.update'],
  'tags': ['program-tag.manage'],
  'components': ['component-definition.view'],
  'media-library': ['media-asset.upload', 'component-definition.view', 'program.view', 'manage_global_settings'],
  'program-content': ['program-content.view', 'program-content.manage'],
  'curriculum-builder': ['manage_learning_content'],
  'menus': ['manage_menus'],
  'colorpalette': ['manage_global_settings'],
  'consolidation': ['manage_global_settings'],
  'branches': ['manage_branches', 'manage_global_settings'],
  'roles': ['manage_roles'],
  'assessment-contexts': ['manage_global_settings', 'manage_learning_content'],
  'assessment-questions': ['manage_global_settings', 'manage_learning_content'],
  'component-assessments': ['manage_global_settings', 'manage_learning_content'],
  'component-certificates': ['certificate-template.view', 'certificate-template.manage', 'component-definition.view'],
  'monitor-proctoring': ['manage_global_settings', 'manage_learning_content', 'view_dashboard_learning'],
  'monitor-sessions': ['manage_global_settings', 'manage_learning_content', 'view_dashboard_learning'],
  'monitor-analysis': ['manage_global_settings', 'manage_learning_content'],
  'monitor-assessment-results': ['manage_global_settings', 'manage_learning_content', 'view_dashboard_learning'],
  'monitor-certificate-validation': ['certificate-validation.view', 'certificate-validation.approve', 'manage_global_settings'],
  'monitor-schedule-evaluations': ['schedule-evaluation.view', 'manage_learning_content', 'manage_global_settings'],
  'enrollments': ['enrollment.view', 'enrollment.manage', 'manage_students', 'manage_global_settings', 'view_finance_analytics'],
  'schedule-available-time': ['schedule-available-time.view', 'manage_learning_content', 'manage_global_settings'],
  'booking-approvals': ['manage_learning_content', 'manage_students', 'manage_global_settings'],
  'schedule-physical-room': ['manage_global_settings', 'manage_learning_content'],
  'component-schedules': ['component-schedule.manage', 'component-definition.view', 'manage_learning_content', 'manage_global_settings'],
  'component-links': ['component-link.manage', 'component-definition.view', 'manage_learning_content', 'manage_global_settings'],
  'database-manager': ['manage_global_settings'],
  'finance-orders': ['finance-order.view', 'finance-order.manage', 'view_finance_analytics'],
  'finance-invoices': ['finance-invoice.view', 'finance-invoice.manage', 'view_finance_analytics'],
  'finance-transactions': ['finance-transaction.view', 'finance-transaction.approve', 'view_finance_analytics'],
  'finance-reports': ['finance-report.view', 'finance-report.export', 'view_finance_reports'],
  'finance-holds': ['view_finance_analytics', 'manage_global_settings'],
  'store-catalog': ['store-catalog.view', 'store-catalog.manage', 'manage_global_settings'],
  'store-shipments': ['store-shipments.view', 'store-shipments.manage', 'manage_global_settings'],
  'cms-pages': ['manage_cms_content', 'publish_cms_content', 'manage_global_settings'],
  'landing-layout': ['manage_cms_content', 'manage_global_settings'],
  'component-forums': ['component-definition.view', 'manage_learning_content', 'manage_global_settings'],
  'component-participants': ['component-definition.view', 'manage_learning_content', 'manage_global_settings'],
  'materials-learning-topics': ['manage_learning_content', 'manage_global_settings'],
  'materials-classification-support': ['manage_learning_content', 'manage_global_settings'],
  'materials-topic-support': ['manage_learning_content', 'manage_global_settings'],
  'materials-educational': ['manage_learning_content', 'manage_global_settings'],
  'finance-vouchers': ['view_finance_analytics', 'manage_global_settings'],
  'store-points': ['store-catalog.view', 'manage_global_settings'],
  'documentation': ['manage_global_settings'],
  'telescope-monitoring': ['manage_global_settings'],
  'database-backup': ['manage_global_settings'],
  'settings': ['manage_global_settings'],
};

export default function AdminLayout() {
  const { sidebarOpen, tabs, activeTabId } = useAdminStore();
  const user = useAuthStore((state) => state.user);

  const activeTab = tabs.find((t) => t.id === activeTabId);
  const ActiveView = activeTab ? ViewMap[activeTab.view] : DashboardView;

  const isAllowed = (() => {
    if (!activeTab) return true;
    if (user?.roles?.some((role) => ['superadmin', 'direktur'].includes(role))) {
      return true;
    }

    const requiredPermissions = ViewPermissions[activeTab.view];
    if (!requiredPermissions) return true;

    return requiredPermissions.some((permission) => user?.permissions?.includes(permission));
  })();

  return (
    <div className="min-h-screen bg-background">
      <AdminSidebar />

      <div
        className={cn(
          'flex flex-col transition-all duration-300 min-h-screen min-w-0',
          sidebarOpen ? 'md:pl-[280px]' : 'md:pl-[80px]'
        )}
      >
        <AdminHeader />

        <main className="flex-1 p-4 md:p-8 overflow-x-hidden">
          <div className="max-w-7xl mx-auto w-full min-w-0">
            {activeTab ? (
              isAllowed ? (
                ActiveView ? (
                  <ActiveView data={activeTab.data} />
                ) : (
                  <PlaceholderView title={activeTab.title} viewKey={activeTab.view} />
                )
              ) : (
                <div className="flex flex-col items-center justify-center h-[50vh] text-destructive">
                  <h3 className="text-xl font-bold">Unauthorized Access</h3>
                  <p>You do not have permission to view this page.</p>
                </div>
              )
            ) : (
              <div className="flex flex-col items-center justify-center h-[50vh] text-muted-foreground">
                <p>No tabs open</p>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
