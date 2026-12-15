"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AdminHeader } from "./shell/AdminHeader";
import { AdminSidebar } from "./shell/AdminSidebar";
import {
  type AdminNotificationsResponse,
  PRIMARY_NAV,
  SECONDARY_NAV,
} from "./shell/navConfig";

export interface CurrentAdminInfo {
  id: string;
  fullName: string;
  email: string;
  avatar: string | null;
  roleName: string;
  permissions?: string[];
}

interface AdminShellProps {
  admin: CurrentAdminInfo;
  children: React.ReactNode;
}

interface AdminPermissionsContextValue {
  permissions: string[];
  hasPermission: (required?: string | string[]) => boolean;
}

export const AdminPermissionsContext =
  createContext<AdminPermissionsContextValue>({
    permissions: [],
    hasPermission: () => false,
  });

export function useAdminPermissions() {
  return useContext(AdminPermissionsContext);
}

export function AdminShell({ admin, children }: AdminShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [notifications, setNotifications] =
    useState<AdminNotificationsResponse>({
      totalCount: 0,
      pendingOrdersCount: 0,
      newContactsCount: 0,
      items: [],
    });

  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  const permSet = useMemo(
    () => new Set(admin.permissions || []),
    [admin.permissions]
  );

  const hasPermission = useCallback(
    (required?: string | string[]) => {
      if (!required || (Array.isArray(required) && required.length === 0)) {
        return true;
      }
      const list = Array.isArray(required) ? required : [required];
      return list.some((key) => permSet.has(key));
    },
    [permSet]
  );

  const canAccessNav = (required: string[]) =>
    required.length === 0 || required.some((key) => permSet.has(key));

  const permissionContextValue = useMemo(
    () => ({
      permissions: admin.permissions || [],
      hasPermission,
    }),
    [admin.permissions, hasPermission]
  );

  const visiblePrimaryNav = PRIMARY_NAV.filter((item) =>
    canAccessNav(item.requiredPermissions)
  );
  const visibleSecondaryNav = SECONDARY_NAV.filter((item) =>
    canAccessNav(item.requiredPermissions)
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/notifications")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AdminNotificationsResponse | null) => {
        if (active && data) {
          setNotifications(data);
        }
      })
      .catch(() => null);
    return () => {
      active = false;
    };
  }, [pathname]);

  useEffect(() => {
    if (!sidebarOpen && !notifOpen && !profileOpen) return;

    const prevOverflow = document.body.style.overflow;
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    }

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setSidebarOpen(false);
        setNotifOpen(false);
        setProfileOpen(false);
      }
    }

    function handleClickOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (
        profileRef.current &&
        !profileRef.current.contains(e.target as Node)
      ) {
        setProfileOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      if (sidebarOpen) {
        document.body.style.overflow = prevOverflow;
      }
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [sidebarOpen, notifOpen, profileOpen]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
      router.push("/admin/account/login");
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  function isActive(href: string) {
    if (
      href === "/admin/settings" &&
      (pathname.startsWith("/admin/settings/webhooks") ||
        pathname.startsWith("/admin/settings/audit-logs"))
    ) {
      return false;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <AdminPermissionsContext.Provider value={permissionContextValue}>
      <div className="min-h-screen bg-[#F5F6FA] flex flex-col">
        <AdminHeader
          admin={admin}
          sidebarOpen={sidebarOpen}
          notifOpen={notifOpen}
          profileOpen={profileOpen}
          loggingOut={loggingOut}
          notifications={notifications}
          notifRef={notifRef}
          profileRef={profileRef}
          onToggleSidebar={() => setSidebarOpen((v) => !v)}
          onToggleNotif={() => {
            setNotifOpen((v) => !v);
            setProfileOpen(false);
          }}
          onCloseNotif={() => setNotifOpen(false)}
          onToggleProfile={() => {
            setProfileOpen((v) => !v);
            setNotifOpen(false);
          }}
          onCloseProfile={() => setProfileOpen(false)}
          onLogout={handleLogout}
        />

        <div className="flex flex-1 relative">
          <AdminSidebar
            sidebarOpen={sidebarOpen}
            primaryNav={visiblePrimaryNav}
            secondaryNav={visibleSecondaryNav}
            loggingOut={loggingOut}
            isActive={isActive}
            onCloseSidebar={() => setSidebarOpen(false)}
            onLogout={handleLogout}
          />

          <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-7">{children}</main>
        </div>
      </div>
    </AdminPermissionsContext.Provider>
  );
}
