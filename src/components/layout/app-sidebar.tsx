"use client";

import { usePathname } from "next/navigation";
import Link from "next/link";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Home,
  Search,
  CalendarDays,
  Users,
  Settings,
  LogOut,
  ChevronUp,
  Stethoscope,
  ClipboardList,
  Activity,
} from "lucide-react";
import type { UserRole } from "@/types";

interface AppSidebarProps {
  userRole: UserRole;
  userName: string;
  userAvatar?: string | null;
  userEmail?: string;
}

const patientNav = [
  {
    title: "Home",
    href: "/patient",
    icon: Home,
  },
  {
    title: "Find a Doctor",
    href: "/patient/doctors",
    icon: Search,
  },
  {
    title: "My Appointments",
    href: "/patient/appointments",
    icon: CalendarDays,
  },
];

const doctorNav = [
  {
    title: "Dashboard",
    href: "/doctor",
    icon: Activity,
  },
  {
    title: "Patients",
    href: "/doctor/patients",
    icon: Users,
  },
  {
    title: "Calendar",
    href: "/doctor/calendar",
    icon: CalendarDays,
  },
  {
    title: "Settings",
    href: "/doctor/settings",
    icon: Settings,
  },
];

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AppSidebar({
  userRole,
  userName,
  userAvatar,
  userEmail,
}: AppSidebarProps) {
  const pathname = usePathname();
  const navItems = userRole === "doctor" ? doctorNav : patientNav;

  return (
    <Sidebar collapsible="icon" className="border-r border-border/50">
      <SidebarHeader className="p-4">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              size="lg"
              asChild
              className="hover:bg-transparent active:bg-transparent"
            >
              <Link href={userRole === "doctor" ? "/doctor" : "/patient"}>
                <div className="flex aspect-square size-9 items-center justify-center rounded-xl bg-gradient-to-br from-[--color-primary] to-[--color-secondary] shadow-md shadow-[--color-primary]/20">
                  <Stethoscope className="size-5 text-white" />
                </div>
                <div className="flex flex-col gap-0.5 leading-none">
                  <span className="font-heading text-base font-bold tracking-tight text-[--color-dark]">
                    MedPrep
                  </span>
                  <span className="text-[11px] font-medium text-[--color-primary]">
                    AI
                  </span>
                </div>
              </Link>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarSeparator className="mx-4 bg-border/40" />

      <SidebarContent className="px-2 pt-2">
        <SidebarGroup>
          <SidebarGroupLabel className="px-3 text-[10px] uppercase tracking-widest font-semibold text-muted-foreground/70">
            {userRole === "doctor" ? "Practice" : "Navigation"}
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => {
                const isActive =
                  pathname === item.href ||
                  (item.href !== `/${userRole}` &&
                    pathname.startsWith(item.href));

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActive}
                      tooltip={item.title}
                      className={`group/nav-item rounded-xl transition-all duration-200 ${
                        isActive
                          ? "bg-gradient-to-r from-[--color-primary]/10 to-[--color-secondary]/5 text-[--color-primary] font-semibold shadow-sm"
                          : "text-muted-foreground hover:bg-muted/80 hover:text-[--color-dark]"
                      }`}
                    >
                      <Link href={item.href}>
                        <item.icon
                          className={`size-[18px] transition-colors ${
                            isActive
                              ? "text-[--color-primary]"
                              : "text-muted-foreground group-hover/nav-item:text-[--color-dark]"
                          }`}
                        />
                        <span>{item.title}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="p-3">
        <SidebarMenu>
          <SidebarMenuItem>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <SidebarMenuButton
                  size="lg"
                  className="rounded-xl hover:bg-muted/80 data-[state=open]:bg-muted/80 transition-colors"
                >
                  <Avatar className="size-8 ring-2 ring-[--color-primary]/10">
                    <AvatarImage src={userAvatar ?? undefined} alt={userName} />
                    <AvatarFallback className="bg-gradient-to-br from-[--color-primary] to-[--color-secondary] text-white text-xs font-semibold">
                      {getInitials(userName)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex flex-col gap-0.5 leading-none text-left">
                    <span className="text-sm font-semibold text-[--color-dark] truncate">
                      {userName}
                    </span>
                    <span className="text-[11px] text-muted-foreground truncate">
                      {userEmail ?? userRole}
                    </span>
                  </div>
                  <ChevronUp className="ml-auto size-4 text-muted-foreground" />
                </SidebarMenuButton>
              </DropdownMenuTrigger>
              <DropdownMenuContent
                className="w-56 rounded-xl"
                side="top"
                align="start"
                sideOffset={8}
              >
                <div className="px-3 py-2">
                  <p className="text-sm font-semibold text-[--color-dark]">
                    {userName}
                  </p>
                  <p className="text-xs text-muted-foreground capitalize">
                    {userRole}
                  </p>
                </div>
                <DropdownMenuSeparator />
                {userRole === "doctor" && (
                  <DropdownMenuItem
                    asChild
                    className="rounded-lg cursor-pointer"
                  >
                    <Link href="/doctor/settings">
                      <Settings className="mr-2 size-4" />
                      Settings
                    </Link>
                  </DropdownMenuItem>
                )}
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  asChild
                  className="rounded-lg cursor-pointer text-destructive focus:text-destructive"
                >
                  <form action="/auth/signout" method="post">
                    <button type="submit" className="flex w-full items-center">
                      <LogOut className="mr-2 size-4" />
                      Sign out
                    </button>
                  </form>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}
