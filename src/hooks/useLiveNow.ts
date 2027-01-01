import { useAuth } from "@/hooks/useAuth";
import { useOnAir } from "@/lib/onAir";
import { useRadioStatus } from "@/lib/podcastRadio";
import { usePodcastLive } from "@/components/podcast/PodcastLivePlayer";

/** What is on air right now, for the menus. Streams can only be checked for real when signed in, so visitors see the podcast mark only. */
export function useLiveNow() {
  const { user } = useAuth();
  const { any } = useOnAir();
  const { isLive } = usePodcastLive();
  const radio = useRadioStatus();
  return { watch: !!user && any, podcast: isLive || radio.live };
}
