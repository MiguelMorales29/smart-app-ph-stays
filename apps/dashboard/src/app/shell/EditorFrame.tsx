import { Outlet } from '@tanstack/react-router';
import { OfflineBanner } from '@smartapp/ui/compositions/offline-banner';
import { useDashboard } from '@/app/dashboard-context';
import { useDocumentTitle, usePageMeta } from '@/app/page-meta';
import { DashboardSwitchGate } from '@/components/DashboardSwitchGate';
import { PreviewRibbon } from '@/components/PreviewRibbon';

/**
 * Your Smart App's frame (P5-5): the whole screen for the editor, with no sidebar, dock or page
 * header (the editor brings its own top bar and, on phones, its own dock).
 */
export function EditorFrame() {
  const { forcedOffline } = useDashboard();
  const page = usePageMeta();
  useDocumentTitle(page.title);
  return (
    <div
      data-frame="editor"
      className="flex h-dvh flex-col overflow-hidden bg-background text-foreground"
    >
      <OfflineBanner forceOffline={forcedOffline} />
      <DashboardSwitchGate />
      <PreviewRibbon />
      <Outlet />
    </div>
  );
}
