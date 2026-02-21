"use client";

import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import type { UserRole } from "@/types";

interface TopbarProps {
  userName: string;
  userRole: UserRole;
  userAvatar?: string | null;
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function Topbar({ userName, userRole, userAvatar }: TopbarProps) {
  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border/40 bg-white/80 backdrop-blur-xl px-4 lg:px-6">
      <SidebarTrigger className="-ml-1 text-muted-foreground hover:text-[--color-dark] transition-colors" />
      <Separator orientation="vertical" className="mr-1 h-5 bg-border/50" />

      {/* Breadcrumb / Page context area */}
      <div className="flex-1" />

      {/* Right side */}
      <div className="flex items-center gap-3">
        <Badge
          variant="secondary"
          className="rounded-full bg-[--color-primary]/8 text-[--color-primary] border-[--color-primary]/15 font-medium text-xs px-2.5 py-0.5 capitalize select-none"
        >
          {userRole}
        </Badge>

        <div className="flex items-center gap-2.5">
          <Avatar className="size-8 ring-2 ring-[--color-primary]/10">
            <AvatarImage src={userAvatar ?? undefined} alt={userName} />
            <AvatarFallback className="bg-gradient-to-br from-[--color-primary] to-[--color-secondary] text-white text-[11px] font-semibold">
              {getInitials(userName)}
            </AvatarFallback>
          </Avatar>
          <span className="hidden sm:block text-sm font-medium text-[--color-dark]">
            {userName}
          </span>
        </div>
      </div>
    </header>
  );
}
