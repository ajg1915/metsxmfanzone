import LiveBadge from "@/components/LiveBadge";
import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { isAutoStartMetsGame } from "@/lib/metsGameCheck";
import { isNYTeamStream, isNYSportsPackageStream, NY_TEAM_PAGES } from "@/lib/nyTeamStreamCheck";
import { useFreeTrialConfig } from "@/hooks/useFreeTrial";
import { useFreeStreams } from "@/hooks/useFreeStreams";
import { useSubscription } from "@/hooks/useSubscription";
import { UpgradePrompt } from "@/components/UpgradePrompt";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Radio, Users, Play, ChevronRight, ChevronLeft, ShieldCheck, GripVertical, Settings2 } from "lucide-react";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import PremiumBadge from "@/components/PremiumBadge";
import fanartGeneral from "@/assets/fanart-mets-general.jpg";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  useSortable,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import NewBadge from "@/components/NewBadge";
import { startsSoon } from "@/lib/newItem";
import { useOnAir } from "@/lib/onAir";

interface LiveStream {
  id: string;
  title: string;
  description: string | null;
  stream_url: string;
  thumbnail_url: string;
  status: 'live' | 'scheduled' | 'ended';
  scheduled_start: string;
  viewers_count: number;
  assigned_pages: string[];
  display_order: number;
}

const SortableStreamCard = ({
  stream,
  isAdmin,
  adminMode,
  tier,
  onStreamClick,
  onToggleLive,
  isSpringTraining,
  isProStream,
  guestPreview = false,
}: {
  stream: LiveStream;
  isAdmin: boolean;
  adminMode: boolean;
  tier: string;
  onStreamClick: (s: LiveStream) => void;
  onToggleLive: (id: string, currentStatus: string) => void;
  isSpringTraining: boolean;
  isProStream: boolean;
  guestPreview?: boolean;
}) => {
  const { isOnAir, restLabel } = useOnAir();
  const onAir = isOnAir(stream.id);
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: stream.id, disabled: !adminMode });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 50 : undefined,
    opacity: isDragging ? 0.7 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className="flex-shrink-0 w-[calc(100vw-4.5rem)] max-w-[340px] md:w-[320px] md:max-w-none lg:w-[380px] snap-start group relative"
    >
      {adminMode && (
        <div
          {...attributes}
          {...listeners}
          style={{ touchAction: "none" }}
          className="absolute -top-2 left-1/2 -translate-x-1/2 z-30 bg-primary text-primary-foreground rounded-full p-2 shadow-lg cursor-grab active:cursor-grabbing select-none"
        >
          <GripVertical className="w-5 h-5" />
        </div>
      )}

      <div
        onClick={() => !adminMode && onStreamClick(stream)}
        className={cn(
          "relative aspect-video rounded-lg overflow-hidden border border-border/50 group-hover:border-primary/50 transition-all duration-300",
          isDragging && "ring-2 ring-primary"
        )}
      >
        <img
          src={stream.thumbnail_url || fanartGeneral}
          alt={stream.title}
          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          onError={(e) => { if (e.currentTarget.src !== fanartGeneral) e.currentTarget.src = fanartGeneral; }}
        />

        <div className="absolute inset-0 bg-gradient-to-t from-background via-transparent to-transparent opacity-60" />

        {!adminMode && (
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); onStreamClick(stream); }}
            className="absolute inset-0 m-auto h-12 w-12 rounded-full opacity-100 md:opacity-0 transition-all md:group-hover:opacity-100 group-focus-within:opacity-100 flex items-center justify-center bg-primary text-primary-foreground"
            aria-label={`Watch ${stream.title}`}
          >
            <Play className="w-5 h-5 ml-0.5" fill="currentColor" />
          </button>
        )}

        {stream.status === 'scheduled' && startsSoon(stream.scheduled_start) && (
          <NewBadge kind="gametime" className="absolute top-2 left-2" />
        )}

        <div className="absolute top-2 right-2 flex items-center gap-1.5">
          {guestPreview ? (
            <Badge className="text-[10px] px-1.5 py-0.5 font-semibold backdrop-blur-sm bg-green-600/90 text-white">
              FREE PREVIEW
            </Badge>
          ) : (
            isProStream && !isAdmin && tier !== "weekly" && tier !== "premium" && tier !== "annual" && (
              <PremiumBadge size="sm" />
            )
          )}
          {isSpringTraining && !isAdmin && tier !== "weekly" && tier !== "premium" && tier !== "annual" && (
            <Badge className="text-[10px] px-1.5 py-0.5 font-semibold backdrop-blur-sm bg-green-600/90 text-white">
              FREE
            </Badge>
          )}
          {onAir ? <LiveBadge className="px-2 py-1 text-xs" /> : <Badge variant={onAir ? "destructive" : "secondary"} className={cn("text-xs px-1.5 py-0.5 font-semibold backdrop-blur-sm", onAir && "animate-pulse")}>
            {onAir && <Radio className="w-2.5 h-2.5 mr-1" />}
            {onAir ? 'LIVE' : stream.status === 'live' ? restLabel(stream.id).toUpperCase() : stream.status === 'scheduled' ? 'UPCOMING' : 'ENDED'}</Badge>}
        </div>

        <div className="absolute bottom-2 right-2 flex items-center gap-1 px-1.5 py-0.5 rounded bg-accent/80 backdrop-blur-sm">
          <ShieldCheck className="w-2.5 h-2.5 text-accent-foreground" />
          <span className="text-[8px] font-semibold text-accent-foreground uppercase tracking-wide">VPN Secured</span>
        </div>

        {stream.viewers_count > 0 && !adminMode && (
          <div className="absolute bottom-2 left-2 px-1.5 py-0.5 rounded bg-background/90 backdrop-blur-sm text-[10px] sm:text-xs font-medium text-foreground flex items-center gap-1">
            <Users className="w-3 h-3 text-primary" />
            {stream.viewers_count}
          </div>
        )}
      </div>

      <div className="mt-2">
        <h3 className="text-sm font-semibold line-clamp-1 text-foreground group-hover:text-primary transition-colors">
          {stream.title}
        </h3>
        <p className="text-xs text-muted-foreground line-clamp-1">
          {stream.description || 'Live game coverage'}
        </p>
      </div>

      {/* Admin: Set Live toggle below card */}
      {adminMode && (
        <div className="mt-2 flex items-center justify-between bg-card/80 backdrop-blur-sm rounded-md px-3 py-2 border border-border">
          <span className="text-xs font-medium text-muted-foreground">
            {stream.status === 'live' ? '🔴 Live' : '⏸ Not Live'}
          </span>
          <Switch
            checked={stream.status === 'live'}
            onCheckedChange={() => onToggleLive(stream.id, stream.status)}
            className="scale-90"
          />
        </div>
      )}
    </div>
  );
};

const LiveStreamsSection = () => {
  const { any: anyOnAir } = useOnAir();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { tier, isAdmin, hasNYSports, loading: subscriptionLoading } = useSubscription();
  const { config: trialConfig } = useFreeTrialConfig();
  const { isFree } = useFreeStreams();
  const guestPreviewOn = !user && trialConfig.guestPreviewEnabled !== false;
  const isGuestPreviewStream = (s: LiveStream) =>
    guestPreviewOn && !isFree(s.id) && !s.assigned_pages?.includes("metsxmfanzone");
  const [streams, setStreams] = useState<LiveStream[]>([]);
  const [loading, setLoading] = useState(true);
  const [showUpgradePrompt, setShowUpgradePrompt] = useState(false);
  const [scrollPosition, setScrollPosition] = useState(0);
  const [activeCard, setActiveCard] = useState(0);
  const [adminMode, setAdminMode] = useState(false);

  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } })
  );

  // Auto-check stream statuses based on scheduled times
  const runAutoStatusCheck = useCallback(async () => {
    try {
      const now = new Date().toISOString();
      let changed = false;

      const { data: toGoLive } = await supabase
        .from("live_streams")
        .select("id, title, assigned_pages")
        .eq("status", "scheduled")
        .eq("published", true)
        .lte("scheduled_start", now)
        // Never auto-start old games: only ones whose start time was in the last 12 hours.
        .gte("scheduled_start", new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString())
        .not("scheduled_start", "is", null);

      if (toGoLive && toGoLive.filter(isAutoStartMetsGame).length > 0) {
        for (const stream of toGoLive.filter(isAutoStartMetsGame)) {
          await supabase
            .from("live_streams")
            .update({ status: "live", actual_start: now })
            .eq("id", stream.id);
        }
        changed = true;
      }

      const { data: toEndRaw } = await supabase
        .from("live_streams")
        .select("id, actual_start, scheduled_end")
        .eq("status", "live")
        .lte("scheduled_end", now)
        .not("scheduled_end", "is", null);
      // Skip streams started manually after their scheduled end (admin pressed Go Live late).
      const toEnd = (toEndRaw || []).filter(
        (s: any) => !s.actual_start || new Date(s.actual_start) <= new Date(s.scheduled_end)
      );

      if (toEnd && toEnd.length > 0) {
        for (const stream of toEnd) {
          await supabase
            .from("live_streams")
            .update({ status: "ended", actual_end: now })
            .eq("id", stream.id);
        }
        changed = true;
      }

      if (changed) fetchStreams();
    } catch (err) {
      console.error("Auto status check error:", err);
    }
  }, []);

  useEffect(() => {
    fetchStreams();
    runAutoStatusCheck();

    // Check every 60 seconds, but only while the tab is visible (hidden tabs made constant requests).
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") runAutoStatusCheck();
    }, 60000);

    const channel = supabase.channel('live-streams-changes').on('postgres_changes', {
      event: '*',
      schema: 'public',
      table: 'live_streams'
    }, () => {
      if (!adminMode) fetchStreams();
    }).subscribe();

    return () => { 
      clearInterval(interval);
      supabase.removeChannel(channel); 
    };
  }, [adminMode, user, isAdmin]);

  const fetchStreams = async () => {
    try {
      // The homepage only needs public display metadata. Always use the safe
      // view so signed-in members and guests see the exact same Live Now row;
      // playback URLs remain available only on the protected player pages.
      let query = (supabase as any)
        .from("live_streams_public")
        .select("*")
        .eq("published", true)
        .order("scheduled_start", { ascending: true, nullsFirst: false })
        .limit(100);

      // The public homepage always loads the live-only feed. Admins fetch the
      // full catalog only after explicitly opening edit mode; otherwise the
      // first 100 historical games can overwrite today's live cards.
      if (!(isAdmin && adminMode)) {
        query = query.eq("status", "live");
      }

      const { data, error } = await query;
      if (error) throw error;

      const sorted = (data || []).sort((a, b) => {
        // Live streams always come first
        const aLive = a.status === 'live' ? 0 : 1;
        const bLive = b.status === 'live' ? 0 : 1;
        if (aLive !== bLive) return aLive - bLive;
        // Then by scheduled_start date ascending
        const aDate = a.scheduled_start ? new Date(a.scheduled_start).getTime() : Infinity;
        const bDate = b.scheduled_start ? new Date(b.scheduled_start).getTime() : Infinity;
        if (aDate !== bDate) return aDate - bDate;
        // Finally by created_at descending
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      });


      // Live Streams shows only games you add, plus MetsXMFanZone live and
      // event broadcasts. Always-on 24/7 network channel feeds never appear
      // here — exclusions are checked BEFORE the game/event title match so a
      // 24/7 feed can never slip back in through its title wording.
      const networkChannelPages = ['mlb-network', 'sny-tv', 'sny.tv', 'msg-network', 'msg', 'espn-network', 'espn', 'pix11-network', 'pix11'];
      const looksLike247 = (s: { title: string; description?: string | null }) => {
        const text = `${s.title} ${s.description || ''}`.toLowerCase();
        return text.includes('24/7') || text.includes('24-7') || text.includes('24x7');
      };
      const isGameBroadcast = (title: string) =>
        /\b(vs\.?|@|at)\b/i.test(title) || /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(title);

      const filtered = sorted.filter(s => {
        // 1. Always-on 24/7 channel feeds never belong in Live Streams.
        if (looksLike247(s)) return false;

        const pages = (s.assigned_pages || [])
          .map(p => p.toLowerCase())
          .filter(p => p !== 'live' && p !== 'guide');

        // NY team games (Rangers, Jets, Giants, Knicks, Islanders, Nets) belong
        // here too once they are live, alongside the Mets cards.
        if (pages.some(p => NY_TEAM_PAGES.includes(p as (typeof NY_TEAM_PAGES)[number])) || isNYTeamStream(s)) return true;

        // 2. Entries that only feed a network channel page stay in Sports
        //    Network Streams.
        //    A MetsXMFanZone-titled broadcast is the exception: it is ours even if it
        //    was also pointed at a network page.
        if (pages.length > 0 && pages.every(p => networkChannelPages.includes(p)) && !s.title.toLowerCase().includes('metsxmfanzone')) return false;

        // 3. Games and dated events always belong here.
        if (isGameBroadcast(s.title)) return true;

        // 4. A bare network channel name (SNY.TV, MLB Network, MSG, ESPN,
        //    PIX11) is a channel feed, not a game or event — even if it was
        //    also tagged to a MetsXMFanZone page.
        const titleLower = s.title.toLowerCase();
        if (['sny', 'mlb network', 'msg', 'espn', 'apple tv', 'prime video', 'peacock', 'pix11', 'pix 11', 'game events'].some(n => titleLower.includes(n))) return false;

        // 5. MetsXMFanZone live and event broadcasts belong here.
        if (pages.includes('metsxmfanzone') || pages.includes('metsxmfanzone-2')) return true;

        // 5b. Anything titled MetsXMFanZone is our own broadcast (Stream 2, Stream 3,
        //     special shows) no matter which page tag it carries, e.g. a feed that was
        //     also tagged to a network page. 24/7 feeds were already excluded above.
        if (titleLower.includes('metsxmfanzone')) return true;

        // 6. Untagged entries only belong if they are MetsXMFanZone
        //    broadcasts — anything else unclassified stays out.
        //    An entry explicitly tagged for the Live section (the admin form always adds
        //    "live") and not tied to any network page is a broadcast the admin added on
        //    purpose (press conference, special event), so it belongs here too.
        if (pages.length === 0) return titleLower.includes('metsxmfanzone') || (s.assigned_pages || []).some(p => p.toLowerCase() === 'live');

        return false;
      });
      setStreams(filtered as LiveStream[]);

    } catch (error) {
      console.error("Error fetching streams:", error);
    } finally {
      setLoading(false);
    }
  };

  const isSpringTrainingStream = (_stream: LiveStream) => false;

  const isProStream = (_stream: LiveStream) => true;

  const getStreamPageUrl = (stream: LiveStream) => {
    // Games marked free for everyone always use their own watch page,
    // which is not gated behind sign in.
    if (isFree(stream.id)) return `/live/${stream.id}`;
    const networkPages = (stream.assigned_pages || []).filter(page => page !== 'live' && page !== 'guide');
    if (networkPages.includes('metsxmfanzone')) return '/metsxmfanzone';
    if (networkPages.includes('metsxmfanzone-2')) return '/live/metsxmfanzone-2';
    if (networkPages.includes('pix11-network')) return '/game-events';
    if (networkPages.includes('mlb-network')) return '/apple-tv';
    if (networkPages.includes('espn-network')) return '/prime-video';
    return `/live/${stream.id}`;
  };



  const handleStreamClick = (stream: LiveStream) => {
    if (subscriptionLoading) {
      navigate(getStreamPageUrl(stream));
      return;
    }

    if (isFree(stream.id)) {
      navigate(getStreamPageUrl(stream));
      return;
    }

    if (stream.assigned_pages?.includes('metsxmfanzone')) {
      if (!user) navigate("/auth");
      else navigate(getStreamPageUrl(stream));
      return;
    }
    if (isAdmin || tier === "weekly" || tier === "premium" || tier === "annual" || isGuestPreviewStream(stream) || (hasNYSports && isNYSportsPackageStream(stream))) {
      navigate(getStreamPageUrl(stream));
    } else {
      navigate("/pricing");
    }
  };

  const handleToggleLive = async (streamId: string, currentStatus: string) => {
    const newStatus = currentStatus === 'live' ? 'scheduled' : 'live';
    const now = new Date().toISOString();

    const updateData: Record<string, unknown> = { status: newStatus };
    if (newStatus === 'live') {
      updateData.actual_start = now;
      updateData.actual_end = null;
    } else {
      updateData.actual_end = now;
    }

    const { error } = await supabase
      .from('live_streams')
      .update(updateData)
      .eq('id', streamId);

    if (error) {
      toast.error("Failed to update stream status");
      return;
    }

    setStreams(prev => prev.map(s =>
      s.id === streamId ? { ...s, status: newStatus as LiveStream['status'] } : s
    ));
    toast.success(`Stream ${newStatus === 'live' ? 'set to LIVE' : 'taken off air'}`);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = streams.findIndex(s => s.id === active.id);
    const newIndex = streams.findIndex(s => s.id === over.id);
    const reordered = arrayMove(streams, oldIndex, newIndex);

    setStreams(reordered);

    let hasError = false;
    for (let i = 0; i < reordered.length; i++) {
      const { error } = await supabase
        .from('live_streams')
        .update({ display_order: i })
        .eq('id', reordered[i].id);
      if (error) {
        console.error(`Failed to update order for ${reordered[i].id}:`, error);
        hasError = true;
      }
    }

    if (hasError) {
      toast.error("Some order changes failed to save — refreshing");
      await fetchStreams();
    } else {
      toast.success("Stream order saved & published");
    }
  };

  const scroll = (direction: 'left' | 'right') => {
    const container = document.getElementById('streams-scroll');
    if (container) {
      const scrollAmount = container.clientWidth * 0.8;
      const newPosition = direction === 'left'
        ? Math.max(0, scrollPosition - scrollAmount)
        : Math.min(container.scrollWidth - container.clientWidth, scrollPosition + scrollAmount);
      container.scrollTo({ left: newPosition, behavior: 'smooth' });
      setScrollPosition(newPosition);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    setScrollPosition(el.scrollLeft);
    const first = el.firstElementChild as HTMLElement | null;
    if (first) {
      const step = first.offsetWidth + 12; // card width + mobile gap
      setActiveCard(Math.max(0, Math.round(el.scrollLeft / step)));
    }
  };

  if (loading) {
    return (
      <section className="py-6 sm:py-8">
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 max-w-7xl">
          <div className="text-center text-muted-foreground">Loading live streams...</div>
        </div>
      </section>
    );
  }

  // Non-admins: hide if no streams
  const visibleStreams = isAdmin && adminMode
    ? streams
    : streams.filter(s => s.status === 'live');
  if (visibleStreams.length === 0 && !isAdmin) return null;

  return (
    <>
      <UpgradePrompt open={showUpgradePrompt} onOpenChange={setShowUpgradePrompt} />
      <section className="py-6 relative bg-background/50">
        <div className="container mx-auto px-3 sm:px-6 lg:px-8 max-w-7xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-1.5 sm:gap-2">
              <Radio className={cn("w-4 h-4 sm:w-6 sm:h-6", anyOnAir ? "text-red-500 animate-pulse" : "text-muted-foreground")} />
              <h2 className="text-sm sm:text-xl md:text-2xl font-bold text-foreground">
                Live Streams
              </h2>
              {isAdmin && (
                <button
                  onClick={() => setAdminMode(!adminMode)}
                  className={cn(
                    "ml-2 p-1.5 rounded-md transition-colors",
                    adminMode
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted text-muted-foreground hover:bg-muted/80"
                  )}
                  title={adminMode ? "Exit edit mode" : "Rearrange & manage streams"}
                >
                  <Settings2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <a
                href="/community"
                className="flex items-center gap-1 text-xs sm:text-sm font-medium text-primary hover:text-primary/80 transition-colors"
              >
                In Game Post
                <ChevronRight className="w-4 h-4" />
              </a>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => scroll('left')}
                className="hidden md:inline-flex h-8 w-8 rounded-full bg-secondary/50"
                aria-label="Scroll live streams left"
              >
                <ChevronLeft className="w-5 h-5" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => scroll('right')}
                className="hidden md:inline-flex h-8 w-8 rounded-full bg-secondary/50"
                aria-label="Scroll live streams right"
              >
                <ChevronRight className="w-5 h-5" />
              </Button>
            </div>
          </div>
          {adminMode && (
            <p className="text-xs text-muted-foreground mb-3">
              Drag to reorder • Toggle switch to set live/offline • Changes save automatically
            </p>
          )}
        </div>

        <div>
          <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
            <SortableContext items={visibleStreams.map(s => s.id)} strategy={horizontalListSortingStrategy}>
              <div
                id="streams-scroll"
                onScroll={handleScroll}
                className="flex gap-3 md:gap-4 overflow-x-auto scrollbar-hide snap-x max-md:snap-mandatory scroll-px-4 pb-4 px-4 sm:px-6 sm:scroll-px-6 lg:px-8 lg:scroll-px-8"
                style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
              >
                {visibleStreams.map((stream) => (
                  <SortableStreamCard
                    key={stream.id}
                    stream={stream}
                    isAdmin={isAdmin}
                    adminMode={adminMode}
                    tier={tier}
                    onStreamClick={handleStreamClick}
                    onToggleLive={handleToggleLive}
                    isSpringTraining={isSpringTrainingStream(stream)}
                    isProStream={isProStream(stream)}
                    guestPreview={isGuestPreviewStream(stream)}
                  />
                ))}
              </div>
            </SortableContext>
          </DndContext>

          {/* Page dots (phones only) */}
          {visibleStreams.length > 1 && (
            <div className="md:hidden flex items-center justify-center gap-1.5 pt-1" aria-hidden="true">
              {visibleStreams.map((s, i) => (
                <span
                  key={s.id}
                  className={cn(
                    "h-[5px] rounded-full transition-all",
                    i === Math.min(activeCard, visibleStreams.length - 1)
                      ? "w-5 bg-primary"
                      : "w-[5px] bg-muted-foreground/45"
                  )}
                />
              ))}
            </div>
          )}

          {visibleStreams.length === 0 && isAdmin && adminMode && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No published streams found. Add streams in the Live Stream Management page.
            </div>
          )}
        </div>

      </section>
    </>
  );
};

export default LiveStreamsSection;
