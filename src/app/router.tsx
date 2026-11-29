import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AdminAccessPage } from "../features/access/AdminAccessPage";
import { AdminAuditPage } from "../features/access/AdminAuditPage";
import { AdminCertificatesPage } from "../features/certificates/AdminCertificatesPage";
import { VerifyDetailPage } from "../features/certificates/VerifyDetailPage";
import { VerifyPage } from "../features/certificates/VerifyPage";
import { AdminCommitteePage } from "../features/committee/AdminCommitteePage";
import { CommitteePage } from "../features/committee/CommitteePage";
import { ContactPage } from "../features/contact/ContactPage";
import { DashboardPage } from "../features/dashboard/DashboardPage";
import { AdminCheckInPage } from "../features/events/AdminCheckInPage";
import { AdminEventPage } from "../features/events/AdminEventPage";
import { AdminEventsPage } from "../features/events/AdminEventsPage";
import { EventDetailPage } from "../features/events/EventDetailPage";
import { EventsPage } from "../features/events/EventsPage";
import { FaqPage } from "../features/faq/FaqPage";
import { AdminHallOfFamePage } from "../features/hall-of-fame/AdminHallOfFamePage";
import { HallOfFamePage } from "../features/hall-of-fame/HallOfFamePage";
import { HealthPage } from "../features/health/HealthPage";
import { HomePage } from "../features/home/HomePage";
import { AdminMagazinePage } from "../features/magazine/AdminMagazinePage";
import { MagazineIssuePage } from "../features/magazine/MagazineIssuePage";
import { MagazinePage } from "../features/magazine/MagazinePage";
import { AdminMembersPage } from "../features/members/AdminMembersPage";
import { JoinPage } from "../features/membership/JoinPage";
import { MemberCardPage } from "../features/membership/MemberCardPage";
import { AdminNoticesPage } from "../features/notices/AdminNoticesPage";
import { NoticesPage } from "../features/notices/NoticesPage";
import { AdminSponsorsPage } from "../features/partners/AdminSponsorsPage";
import { PartnersPage } from "../features/partners/PartnersPage";
import { AdminProjectsPage } from "../features/projects/AdminProjectsPage";
import { ProjectsPage } from "../features/projects/ProjectsPage";
import { AdminResourcesPage } from "../features/resources/AdminResourcesPage";
import { ResourcesPage } from "../features/resources/ResourcesPage";
import { AdminGalleryPage } from "../features/gallery/AdminGalleryPage";
import { GalleryPage } from "../features/gallery/GalleryPage";
import { AdminWingsPage } from "../features/wings/AdminWingsPage";
import { WingDetailPage } from "../features/wings/WingDetailPage";
import { WingsPage } from "../features/wings/WingsPage";
import { AdminShell } from "../shared/shell/AdminShell";
import { PublicShell } from "../shared/shell/PublicShell";
import { ProtectedRoute } from "./ProtectedRoute";

// Public routes inside PublicShell; admin routes gated by ProtectedRoute + AdminShell.
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/"
          element={
            <PublicShell>
              <HomePage />
            </PublicShell>
          }
        />
        <Route
          path="/committee"
          element={
            <PublicShell>
              <CommitteePage />
            </PublicShell>
          }
        />
        <Route
          path="/wings"
          element={
            <PublicShell>
              <WingsPage />
            </PublicShell>
          }
        />
        <Route
          path="/wings/:slug"
          element={
            <PublicShell>
              <WingDetailPage />
            </PublicShell>
          }
        />
        <Route
          path="/events"
          element={
            <PublicShell>
              <EventsPage />
            </PublicShell>
          }
        />
        <Route
          path="/events/:slug"
          element={
            <PublicShell>
              <EventDetailPage />
            </PublicShell>
          }
        />
        <Route
          path="/hall-of-fame"
          element={
            <PublicShell>
              <HallOfFamePage />
            </PublicShell>
          }
        />
        <Route
          path="/health"
          element={
            <PublicShell>
              <HealthPage />
            </PublicShell>
          }
        />
        <Route
          path="/join"
          element={
            <PublicShell>
              <JoinPage />
            </PublicShell>
          }
        />
        <Route
          path="/join/:memberId"
          element={
            <PublicShell>
              <MemberCardPage />
            </PublicShell>
          }
        />
        <Route
          path="/magazine"
          element={
            <PublicShell>
              <MagazinePage />
            </PublicShell>
          }
        />
        <Route
          path="/magazine/:issueId"
          element={
            <PublicShell>
              <MagazineIssuePage />
            </PublicShell>
          }
        />
        <Route
          path="/projects"
          element={
            <PublicShell>
              <ProjectsPage />
            </PublicShell>
          }
        />
        <Route
          path="/notices"
          element={
            <PublicShell>
              <NoticesPage />
            </PublicShell>
          }
        />
        <Route
          path="/resources"
          element={
            <PublicShell>
              <ResourcesPage />
            </PublicShell>
          }
        />
        <Route
          path="/partners"
          element={
            <PublicShell>
              <PartnersPage />
            </PublicShell>
          }
        />
        <Route
          path="/gallery"
          element={
            <PublicShell>
              <GalleryPage />
            </PublicShell>
          }
        />
        <Route
          path="/faq"
          element={
            <PublicShell>
              <FaqPage />
            </PublicShell>
          }
        />
        <Route
          path="/contact"
          element={
            <PublicShell>
              <ContactPage />
            </PublicShell>
          }
        />
        <Route
          path="/verify"
          element={
            <PublicShell>
              <VerifyPage />
            </PublicShell>
          }
        />
        <Route
          path="/verify/:certId"
          element={
            <PublicShell>
              <VerifyDetailPage />
            </PublicShell>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute>
              <AdminShell>
                <DashboardPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/access"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminAccessPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/audit"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminAuditPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/certificates"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminCertificatesPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/committee"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminCommitteePage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/events"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminEventsPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/events/:id"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminEventPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/events/:id/checkin"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminCheckInPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/hall-of-fame"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminHallOfFamePage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/members"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminMembersPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/magazine"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminMagazinePage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/projects"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminProjectsPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/notices"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminNoticesPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/resources"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminResourcesPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/sponsors"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminSponsorsPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/gallery"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminGalleryPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/wings"
          element={
            <ProtectedRoute>
              <AdminShell>
                <AdminWingsPage />
              </AdminShell>
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
