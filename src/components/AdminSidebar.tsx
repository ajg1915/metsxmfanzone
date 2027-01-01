import { NavLink, useLocation } from "react-router-dom";
import { LogOut } from "lucide-react";
import logo from "@/assets/metsxmfanzone-logo.png";
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from "@/components/ui/sidebar";
import { ADMIN_HUBS, findActiveHub, hubLandingUrl } from "@/components/admin/adminNav";
import { useDraftsWaiting } from "@/hooks/useDraftsWaiting";

/** PC menu: seven sections. Each section's pages are the tabs at the top of the screen. */
export function AdminSidebar({ onSignOut }: { onSignOut?: () => void }) {
  const { pathname } = useLocation();
  const { isMobile, setOpenMobile } = useSidebar();
  const active = findActiveHub(pathname)?.key;
  const waiting = useDraftsWaiting(pathname);

  return (
    <Sidebar collapsible="icon" className="admin-shell border-r border-white/10 bg-[#0e1730]">
      <SidebarHeader className="p-4 group-data-[collapsible=icon]:p-2">
        <div className="flex items-center gap-2.5">
          <img src={logo} alt="" className="h-9 w-auto flex-shrink-0" />
          <span className="truncate font-['Barlow_Condensed',sans-serif] text-[24px] font-bold text-white group-data-[collapsible=icon]:hidden">MetsXM<span className="text-[#FF7A3D]">FanZone</span></span>
        </div>
      </SidebarHeader>
      <SidebarContent className="px-2 py-1">
        <SidebarGroup className="p-0">
          <SidebarGroupContent>
            <SidebarMenu className="gap-1">
              {ADMIN_HUBS.map((hub) => {
                const on = active === hub.key;
                return (
                  <SidebarMenuItem key={hub.key}>
                    <SidebarMenuButton asChild tooltip={hub.title} isActive={on} className="h-auto min-h-[54px] data-[active=true]:bg-transparent data-[active=true]:text-inherit group-data-[collapsible=icon]:min-h-11">
                      <NavLink to={hubLandingUrl(hub)} onClick={() => isMobile && setOpenMobile(false)} className={`flex items-center gap-3 rounded-xl px-3 ${on ? "bg-[#FF5910]/15 !text-[#FFB08A]" : "text-slate-200 hover:bg-white/5 hover:text-white"}`}>
                        <hub.icon className="h-5 w-5 flex-shrink-0" />
                        <span className="min-w-0 flex-1 leading-tight group-data-[collapsible=icon]:hidden"><span className="block text-base font-semibold">{hub.title}</span><span className="block truncate text-[13px] text-[#9dafc8]">{hub.hint}</span></span>
                        {hub.key === "content" && waiting ? <span className="rounded-full bg-[#FF5910] px-2 text-xs font-bold leading-5 text-[#0B1730] group-data-[collapsible=icon]:hidden">{waiting}<span className="sr-only"> articles waiting</span></span> : null}
                      </NavLink>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      {onSignOut && (
        <SidebarFooter className="border-t border-white/10 p-2">
          <button type="button" onClick={onSignOut} className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-[15px] font-semibold text-slate-300 hover:bg-white/5 hover:text-white"><LogOut className="h-5 w-5 flex-shrink-0" /><span className="group-data-[collapsible=icon]:hidden">Sign out</span></button>
        </SidebarFooter>
      )}
    </Sidebar>
  );
}
