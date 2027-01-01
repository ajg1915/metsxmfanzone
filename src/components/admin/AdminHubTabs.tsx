import { Link, NavLink, useLocation } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { activeItem, findActiveHub } from "@/components/admin/adminNav";
import { useDraftsWaiting } from "@/hooks/useDraftsWaiting";

const tab = (on: boolean) =>
  `relative flex min-h-12 flex-none items-center justify-center whitespace-nowrap text-[15px] font-semibold sm:text-base ${on ? "text-white" : "text-[#b4c3d8] hover:text-white"}`;
const Underline = () => <span className="absolute inset-x-0 bottom-0 h-[3px] rounded-full bg-[#ff5910]" />;

/** The same tab row on every section: main pages as tabs, the rest behind More. */
export function AdminHubTabs() {
  const { pathname } = useLocation();
  const hub = findActiveHub(pathname);
  const waiting = useDraftsWaiting(pathname);

  // Members draws its own tabs. A put-away page belongs to no section.
  if (!hub || pathname === "/admin/user-management" || hub.tabs.length + hub.more.length <= 1) return null;

  const onTab = activeItem([...hub.tabs, ...hub.more], pathname);
  const onMore = hub.more.find((i) => i.url === onTab?.url);

  return (
    <nav aria-label={`${hub.title} pages`} className="-mx-4 mb-5 border-b border-[#283858] px-4 sm:mx-0 sm:px-0">
      <h1 className="hidden !text-3xl sm:block">{hub.title}</h1>
      <div className="flex justify-between gap-3 sm:justify-start sm:gap-8">
        {hub.tabs.map((item) => {
          const on = item.url === onTab?.url;
          return (
            <NavLink key={item.url} to={item.url} end className={tab(on)} aria-current={on ? "page" : undefined}>
              {item.title}
              {item.url === "/admin/drafts" && waiting ? <span className="ml-1.5 inline-block min-w-5 rounded-full bg-[#ff5910] px-1.5 text-center text-xs font-bold leading-5 text-[#0b1220]">{waiting}<span className="sr-only"> waiting for approval</span></span> : null}
              {on && <Underline />}
            </NavLink>
          );
        })}
        {hub.more.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button type="button" className={tab(!!onMore)}>{onMore ? onMore.title : "More"}<ChevronDown className="ml-1 h-4 w-4" aria-hidden="true" />{onMore && <Underline />}</button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-60 bg-popover">
              {hub.more.map((item) => (
                <DropdownMenuItem key={item.url} asChild className="min-h-11 text-[15px]">
                  <Link to={item.url} className={item.url === onMore?.url ? "font-bold text-[#ffb08a]" : ""}><item.icon className="mr-3 h-[18px] w-[18px]" />{item.title}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      </div>
    </nav>
  );
}
