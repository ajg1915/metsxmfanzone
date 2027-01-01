import ReportButton from "@/components/community/ReportButton";
import { FitImage } from "@/components/FitImage";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { getStoryBgStyle } from "@/lib/storyBackgrounds";
import SEOHead from "@/components/SEOHead";
import { useAuth } from "@/hooks/useAuth";
import { useSubscription } from "@/hooks/useSubscription";
import { supabase } from "@/integrations/supabase/client";
import { uploadToR2 } from "@/lib/r2Upload";
import Navigation from "@/components/Navigation";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { Image as ImageIcon, Send, Trash2, Heart, Lock, Megaphone, FileText, Pencil, X, Check, Pin, PinOff, Film } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import SocialShareButtons from "@/components/SocialShareButtons";
import StoriesSection from "@/components/StoriesSection";
import PostComments from "@/components/community/PostComments";
import MemberSearch from "@/components/community/MemberSearch";
import GifPicker from "@/components/community/GifPicker";
import BusinessAdsSection from "@/components/BusinessAdsSection";
import Events from "./Events";
import { z } from "zod";

import { listPublishedArticles, withAuthors, type Article } from "@/lib/articlesApi";
interface Post {
  id: string;
  user_id: string;
  content: string;
  image_url: string | null;
  created_at: string;
  is_pinned: boolean | null;
  pinned_at: string | null;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
  isAdmin?: boolean;
}

interface BlogPost {
  id: string;
  user_id: string;
  title: string;
  excerpt: string | null;
  content: string;
  slug: string;
  featured_image_url: string | null;
  category: string;
  published_at: string | null;
  created_at: string;
  profiles: {
    full_name: string | null;
    email: string | null;
  } | null;
  isAdmin?: boolean;
}

type ColorCard = {
  id: string;
  title: string | null;
  text_content: string | null;
  text_bg_style: string | null;
  created_at: string;
};

type FeedItem = 
  | (Post & { type: 'post' })
  | (BlogPost & { type: 'blog' })
  | (ColorCard & { type: 'card' });

const postSchema = z.object({
  content: z.string().min(1, "Post content is required").max(5000, "Post must be less than 5000 characters").trim(),
});

const validateImage = (file: File) => {
  const maxSize = 10 * 1024 * 1024; // 10MB
  const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];
  
  if (file.size > maxSize) {
    throw new Error('File must be less than 10MB');
  }
  if (!allowedTypes.includes(file.type.toLowerCase())) {
    throw new Error('Only JPG, PNG, WebP, and GIF files are allowed');
  }
};

const Community = () => {
  const { user, loading } = useAuth();
  const { tier, isAdmin: isSiteAdmin, loading: subLoading } = useSubscription();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [feedItems, setFeedItems] = useState<FeedItem[]>([]);
  const [newPost, setNewPost] = useState("");
  const [uploading, setUploading] = useState(false);
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [selectedPostGif, setSelectedPostGif] = useState<string | null>(null);
  const [selectedPostVideo, setSelectedPostVideo] = useState<File | null>(null);
  const [showPostGifPicker, setShowPostGifPicker] = useState(false);
  const [editingPostId, setEditingPostId] = useState<string | null>(null);
  const [editContent, setEditContent] = useState("");
  const [isCurrentUserAdmin, setIsCurrentUserAdmin] = useState(false);

  useEffect(() => {
    if (user) {
      supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("role", "admin")
        .then(({ data }) => {
          setIsCurrentUserAdmin((data || []).length > 0);
        });
    }
  }, [user]);

  useEffect(() => {
    if (!loading && !user) {
      navigate("/auth");
      return;
    }

    if (user) {
      fetchFeed();
      // Pick up other people's new posts without a reload
      const timer = window.setInterval(fetchFeed, 20000);
      return () => window.clearInterval(timer);
    }
  }, [user, loading, navigate]);

  // Coming from the home wall: scroll to the post that was tapped (/community#post-<id>)
  useEffect(() => {
    if (feedItems.length === 0) return;
    const hash = window.location.hash;
    if (!hash.startsWith("#post-")) return;
    const el = document.getElementById(hash.slice(1));
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [feedItems]);

  const fetchFeed = async () => {
    // Fetch admin user IDs first
    const { data: adminRoles } = await supabase
      .from("user_roles")
      .select("user_id")
      .eq("role", "admin");
    
    const adminUserIds = new Set((adminRoles || []).map(r => r.user_id));

    // Fetch community posts
    const { data: postsData, error: postsError } = await supabase
      .from("posts")
      .select(`
        *,
        profiles (
          full_name,
          email
        )
      `)
      .order("created_at", { ascending: false });

    if (postsError) {
      console.error("Error fetching posts:", postsError);
    }

    // Fetch published blog posts
    let blogData: Awaited<ReturnType<typeof withAuthors<Article>>> = [];
    try {
      blogData = await withAuthors(await listPublishedArticles({ limit: 500, fields: "full" }));
    } catch (blogError) {
      console.error("Error fetching blog posts:", blogError);
    }

    // Generate signed URLs for community post images and add admin flag
    const postsWithSignedUrls = await Promise.all(
      (postsData || []).map(async (post) => {
        let imageUrl = post.image_url;
        // Re-sign only legacy Supabase storage references; R2 and external URLs are used as-is.
        if (post.image_url && (!post.image_url.startsWith('http') || post.image_url.includes('/storage/v1/object/'))) {
          const fileName = (post.image_url.split('/community_images/')[1] || post.image_url).split('?')[0];
          if (fileName) {
            const { data: signedUrlData } = await supabase.storage
              .from('community_images')
              .createSignedUrl(fileName, 3600);
            imageUrl = signedUrlData?.signedUrl || post.image_url;
          }
        }
        return {
          ...post,
          image_url: imageUrl,
          type: 'post' as const,
          isAdmin: adminUserIds.has(post.user_id)
        };
      })
    );

    // Mark blog posts with type and admin flag
    const blogPostsWithType = ((blogData || []) as any[]).map(blog => ({
      ...blog,
      type: 'blog' as const,
      isAdmin: adminUserIds.has(blog.user_id)
    }));

    // Color text cards made in Admin > Stories
    const { data: cardData } = await supabase
      .from("stories")
      .select("id, title, text_content, text_bg_style, created_at")
      .eq("published", true)
      .eq("media_type", "text")
      .order("created_at", { ascending: false })
      .limit(30);
    const cardsWithType = (cardData || []).map((c) => ({ ...c, type: 'card' as const }));

    // Combine and sort: newest first
    const combinedFeed: FeedItem[] = [
      ...postsWithSignedUrls,
      ...blogPostsWithType,
      ...cardsWithType
    ].sort((a, b) => {
      // Newest first, so a fresh post is always on top
      const dateA = a.type === 'blog' ? (a.published_at || a.created_at) : a.created_at;
      const dateB = b.type === 'blog' ? (b.published_at || b.created_at) : b.created_at;
      return new Date(dateB).getTime() - new Date(dateA).getTime();
    });

    setFeedItems(combinedFeed);
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      try {
        validateImage(file);
        setSelectedImage(file);
        setSelectedPostGif(null);
        setSelectedPostVideo(null);
      } catch (error: any) {
        toast({
          title: "Invalid Image",
          description: error.message,
          variant: "destructive",
        });
        e.target.value = '';
      }
    }
  };

  const handlePostGifSelect = (gifUrl: string) => {
    setSelectedPostGif(gifUrl);
    setSelectedImage(null);
    setSelectedPostVideo(null);
    setShowPostGifPicker(false);
  };

  const handlePostVideoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const maxSize = 25 * 1024 * 1024;
      const allowedTypes = ["video/mp4", "video/webm", "video/quicktime"];

      if (file.size > maxSize) {
        toast({ title: "Error", description: "Video must be less than 25MB", variant: "destructive" });
        return;
      }
      if (!allowedTypes.includes(file.type)) {
        toast({ title: "Error", description: "Only MP4, WebM, and MOV videos are allowed", variant: "destructive" });
        return;
      }

      setSelectedPostVideo(file);
      setSelectedImage(null);
      setSelectedPostGif(null);
    }
  };

  const handleSubmitPost = async () => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please log in to post in the community",
        variant: "destructive",
      });
      navigate("/auth?mode=login");
      return;
    }

    // Validate content if provided
    if (newPost.trim()) {
      try {
        postSchema.parse({ content: newPost });
      } catch (error) {
        if (error instanceof z.ZodError) {
          toast({
            title: "Validation Error",
            description: error.errors[0].message,
            variant: "destructive",
          });
          return;
        }
      }
    } else if (!selectedImage && !selectedPostGif && !selectedPostVideo) {
      toast({
        title: "Validation Error",
        description: "Please add some content, an image, GIF, or video",
        variant: "destructive",
      });
      return;
    }

    setUploading(true);

    try {
      let imageUrl = null;

      if (selectedImage) {
        const { publicUrl } = await uploadToR2(selectedImage, `community/${user.id}`);
        imageUrl = publicUrl;
      } else if (selectedPostGif) {
        // Store GIF URL directly as image_url (external URL)
        imageUrl = selectedPostGif;
      } else if (selectedPostVideo) {
        const { publicUrl } = await uploadToR2(selectedPostVideo, `community/${user.id}`);
        imageUrl = publicUrl;
      }

      const { error } = await supabase.from("posts").insert({
        user_id: user.id,
        content: newPost,
        image_url: imageUrl,
      });

      if (error) throw error;

      setNewPost("");
      setSelectedImage(null);
      setSelectedPostGif(null);
      setSelectedPostVideo(null);
      fetchFeed();

      toast({
        title: "Success",
        description: "Post created successfully",
      });
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please log in to delete posts",
        variant: "destructive",
      });
      return;
    }
    
    try {
      const { error } = await supabase.from("posts").delete().eq("id", postId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Post deleted successfully",
      });

      fetchFeed();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleEditPost = (post: Post & { type: 'post' }) => {
    setEditingPostId(post.id);
    setEditContent(post.content);
  };

  const handleCancelEdit = () => {
    setEditingPostId(null);
    setEditContent("");
  };

  const handleSaveEdit = async (postId: string) => {
    if (!user) {
      toast({
        title: "Authentication Required",
        description: "Please log in to edit posts",
        variant: "destructive",
      });
      return;
    }

    if (!editContent.trim()) {
      toast({
        title: "Validation Error",
        description: "Post content cannot be empty",
        variant: "destructive",
      });
      return;
    }

    try {
      postSchema.parse({ content: editContent });
    } catch (error) {
      if (error instanceof z.ZodError) {
        toast({
          title: "Validation Error",
          description: error.errors[0].message,
          variant: "destructive",
        });
        return;
      }
    }

    try {
      const { error } = await supabase
        .from("posts")
        .update({ content: editContent, updated_at: new Date().toISOString() })
        .eq("id", postId);

      if (error) throw error;

      toast({
        title: "Success",
        description: "Post updated successfully",
      });

      setEditingPostId(null);
      setEditContent("");
      fetchFeed();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  const handleTogglePin = async (postId: string, currentlyPinned: boolean) => {
    try {
      const { error } = await supabase
        .from("posts")
        .update({ 
          is_pinned: !currentlyPinned, 
          pinned_at: !currentlyPinned ? new Date().toISOString() : null 
        })
        .eq("id", postId);

      if (error) throw error;

      toast({
        title: "Success",
        description: currentlyPinned ? "Post unpinned" : "Post pinned to top",
      });
      fetchFeed();
    } catch (error: any) {
      toast({
        title: "Error",
        description: error.message,
        variant: "destructive",
      });
    }
  };

  if (loading || (user && subLoading)) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-muted-foreground">Loading...</p>
      </div>
    );
  }

  // The Free membership is Spring Training streams only, so the community is for paid and trial members
  if (user && !isSiteAdmin && tier === "free") {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <SEOHead title="MetsXMFanZone Community" description="The MetsXMFanZone community is for members." canonical="https://www.metsxmfanzone.com/community" />
        <Navigation />
        <main className="flex flex-1 items-center justify-center px-4 pt-24 pb-12">
          <div className="w-full max-w-md rounded-2xl border border-primary/30 bg-card/90 p-8 text-center">
            <Lock className="mx-auto mb-3 h-8 w-8 text-primary" />
            <h1 className="mb-2 text-2xl font-bold">Community is for members</h1>
            <p className="mb-6 text-sm text-muted-foreground">
              Choose a Weekly, Monthly or Yearly plan to join the community and see the MetsXMFanZone Feed.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button variant="outline" onClick={() => navigate("/")}>Back to home</Button>
              <Button onClick={() => navigate("/pricing")}>See plans</Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <SEOHead
        title="MetsXMFanZone Community"
        description="Join the MetsXMFanZone community. Share posts, photos, and connect with members. Discuss games, players, and team news."
        keywords="Mets fan community, Mets fans, New York Mets forum, Mets discussion, baseball community, Mets social"
        canonical="https://www.metsxmfanzone.com/community"
      />
      <Navigation />
      
      <div className="pt-12">
        <StoriesSection />
      </div>
      
      <main className="flex-1 container mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-8">
        <div className="max-w-6xl mx-auto w-full">
          <div className="mb-4 sm:mb-6">
            <p className="text-[11px] sm:text-xs font-bold uppercase tracking-[0.16em] text-primary">MetsXMFanZone Wall</p>
            <h1 className="font-display text-3xl sm:text-5xl leading-none tracking-wide text-foreground mt-0.5">
              MetsXMFanZone <span className="text-primary">Community</span>
            </h1>
          </div>

          {user && <MemberSearch />}

          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,640px)_minmax(0,1fr)] gap-6 items-start">
            {/* ---------- Feed column ---------- */}
            <div className="min-w-0 space-y-4">
              {/* Composer */}
              <div className="rounded-2xl border border-border/30 bg-card/80 p-3 sm:p-4">
                {!user ? (
                  <div className="text-center p-4">
                    <Lock className="w-10 h-10 text-muted-foreground mx-auto mb-3" />
                    <p className="text-muted-foreground mb-4">
                      Join the conversation! Log in or sign up to post in the community.
                    </p>
                    <Button onClick={() => navigate("/auth?mode=login")} className="h-11 px-6 rounded-full">
                      Log In to Post
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Avatar className="w-10 h-10 shrink-0">
                        <AvatarFallback className="bg-secondary text-secondary-foreground font-bold">
                          {(user.email?.[0] || "U").toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <Textarea
                        placeholder="What's on your mind?"
                        aria-label="Write a post"
                        value={newPost}
                        onChange={(e) => setNewPost(e.target.value)}
                        className="min-h-[72px] rounded-2xl bg-background/60"
                      />
                    </div>

                    {/* Media previews */}
                    {selectedImage && (
                      <div className="relative inline-block">
                        <div className="bg-muted rounded-md px-3 py-2 flex items-center gap-2 text-sm">
                          <ImageIcon className="w-4 h-4 text-primary" />
                          <span className="truncate max-w-[200px]">{selectedImage.name}</span>
                        </div>
                        <button
                          onClick={() => setSelectedImage(null)}
                          aria-label="Remove photo"
                          className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {selectedPostGif && (
                      <div className="relative inline-block">
                        <img
                          src={selectedPostGif}
                          alt="Selected GIF"
                          className="rounded-md max-w-[200px] max-h-[120px] object-contain"
                        />
                        <button
                          onClick={() => setSelectedPostGif(null)}
                          aria-label="Remove GIF"
                          className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                    {selectedPostVideo && (
                      <div className="relative inline-block">
                        <div className="bg-muted rounded-md px-3 py-2 flex items-center gap-2 text-sm">
                          <Film className="w-4 h-4 text-primary" />
                          <span className="truncate max-w-[200px]">{selectedPostVideo.name}</span>
                        </div>
                        <button
                          onClick={() => setSelectedPostVideo(null)}
                          aria-label="Remove video"
                          className="absolute -top-1 -right-1 bg-destructive text-destructive-foreground rounded-full p-0.5"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )}

                    <div className="flex items-center justify-between flex-wrap gap-2 border-t border-border/30 pt-3">
                      <div className="flex items-center gap-2">
                        {/* Photo upload */}
                        <Input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,image/gif"
                          onChange={handleImageSelect}
                          className="hidden"
                          id="image-upload"
                        />
                        <label htmlFor="image-upload">
                          <Button variant="secondary" size="sm" asChild className="h-11 px-4 rounded-xl">
                            <span className="cursor-pointer">
                              <ImageIcon className="w-4 h-4 mr-1.5 text-primary" />
                              Photo
                            </span>
                          </Button>
                        </label>

                        {/* GIF button - available to all logged-in users */}
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-11 px-4 rounded-xl"
                          onClick={() => setShowPostGifPicker(!showPostGifPicker)}
                        >
                          <span className="text-sm font-bold text-primary">GIF</span>
                        </Button>

                        {/* Video button - admin only */}
                        {isCurrentUserAdmin && (
                          <>
                            <Input
                              type="file"
                              accept="video/mp4,video/webm,video/quicktime"
                              onChange={handlePostVideoSelect}
                              className="hidden"
                              id="post-video-upload"
                            />
                            <label htmlFor="post-video-upload">
                              <Button variant="secondary" size="sm" asChild className="h-11 px-4 rounded-xl">
                                <span className="cursor-pointer">
                                  <Film className="w-4 h-4 mr-1.5 text-primary" />
                                  Video
                                </span>
                              </Button>
                            </label>
                          </>
                        )}
                      </div>

                      <Button
                        onClick={handleSubmitPost}
                        disabled={(!newPost.trim() && !selectedImage && !selectedPostGif && !selectedPostVideo) || uploading}
                        className="h-11 px-6 rounded-full"
                      >
                        <Send className="w-4 h-4 mr-2" />
                        {uploading ? "Posting..." : "Post"}
                      </Button>
                    </div>

                    {showPostGifPicker && (
                      <GifPicker onSelect={handlePostGifSelect} onClose={() => setShowPostGifPicker(false)} />
                    )}
                  </div>
                )}
              </div>

              {/* Feed */}
              {feedItems.map((item) => {
                if (item.type === 'card') {
                  const bg = getStoryBgStyle(item.text_bg_style);
                  return (
                    <article
                      key={`card-${item.id}`}
                      id={`post-${item.id}`}
                      className="scroll-mt-24 rounded-2xl overflow-hidden border border-border/30 bg-card/80"
                    >
                      <div className={`flex min-h-[220px] items-center justify-center px-6 py-10 ${bg.className}`}>
                        <p className={`text-center text-2xl font-bold leading-snug whitespace-pre-wrap ${bg.textClassName || "text-foreground"}`}>
                          {item.text_content || item.title}
                        </p>
                      </div>
                      <p className="px-4 py-2 text-xs text-muted-foreground">
                        MetsXMFanZone · {new Date(item.created_at).toLocaleDateString("en-US", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                      </p>
                    </article>
                  );
                }
                const isBlog = item.type === 'blog';
                const when = isBlog ? (item.published_at || item.created_at) : item.created_at;
                const isNewItem = Date.now() - new Date(when).getTime() < 48 * 60 * 60 * 1000;
                return (
                  <article
                    key={`${item.type}-${item.id}`}
                    id={`post-${item.id}`}
                    className={`scroll-mt-24 rounded-2xl overflow-hidden border bg-card/80 ${
                      item.type === 'post' && item.is_pinned ? 'border-primary border-2' : 'border-border/30'
                    }`}
                  >
                    {/* Post header */}
                    <div className="flex items-start gap-3 px-3 sm:px-4 pt-3 sm:pt-4 pb-2">
                      <Avatar className="w-11 h-11 shrink-0">
                        <AvatarFallback className={item.isAdmin ? "bg-primary text-primary-foreground font-bold" : "bg-secondary text-secondary-foreground font-bold"}>
                          {item.isAdmin ? "M" : (item.profiles?.full_name?.[0] || item.profiles?.email?.[0] || "U").toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="font-bold text-[15px] leading-tight">
                            {item.isAdmin ? "MetsXMFanZone" : (item.profiles?.full_name?.split(' ')[0] || item.profiles?.email || "Anonymous")}
                          </p>
                          {item.type === 'post' && item.is_pinned && (
                            <Badge className="bg-[#c93b00] text-white text-[10px] px-2 py-0.5 flex items-center gap-1 border-0">
                              <Pin className="w-3 h-3" />
                              Featured
                            </Badge>
                          )}
                          {isBlog && (
                            <Badge variant="secondary" className="text-[10px] px-2 py-0.5">
                              <FileText className="w-3 h-3 mr-1" />
                              Blog
                            </Badge>
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {new Date(when).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        {/* Admin pin/unpin button */}
                        {item.type === 'post' && isCurrentUserAdmin && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => handleTogglePin(item.id, !!item.is_pinned)}
                            className={`h-11 w-11 ${item.is_pinned ? "text-primary hover:text-primary/80" : "text-muted-foreground hover:text-primary"}`}
                            title={item.is_pinned ? "Unpin post" : "Pin post"}
                            aria-label={item.is_pinned ? "Unpin post" : "Pin post"}
                          >
                            {item.is_pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                          </Button>
                        )}
                        {item.type === 'post' && user && item.user_id !== user.id && !item.isAdmin && (
                          <ReportButton kind="post" id={item.id} authorId={item.user_id} authorName={item.profiles?.full_name?.split(' ')[0] || "Member"} content={item.content || item.image_url || ""} />
                        )}
                        {/* Owner edit/delete buttons */}
                        {item.type === 'post' && item.user_id === user?.id && (
                          <>
                            {editingPostId !== item.id && (
                              <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => handleEditPost(item as Post & { type: 'post' })}
                                className="h-11 w-11 text-muted-foreground hover:text-primary"
                                title="Edit post"
                                aria-label="Edit post"
                              >
                                <Pencil className="w-4 h-4" />
                              </Button>
                            )}
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeletePost(item.id)}
                              className="h-11 w-11 text-muted-foreground hover:text-destructive"
                              title="Delete post"
                              aria-label="Delete post"
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Body */}
                    {item.type === 'blog' ? (
                      <div>
                        {item.featured_image_url && (
                          <Link to={`/blog/${item.slug}`} className="relative block aspect-[4/3] w-full overflow-hidden">
                            <FitImage src={item.featured_image_url} alt={item.title} lazy />
                            {isNewItem && (
                              <span className="absolute bottom-3 left-3 rounded-full bg-[#c93b00] text-white text-[11px] font-bold uppercase tracking-wider px-2.5 py-1">
                                New article
                              </span>
                            )}
                          </Link>
                        )}
                        <div className="px-3 sm:px-4 py-3 space-y-2">
                          {!item.featured_image_url && isNewItem && (
                            <span className="inline-block rounded-full bg-[#c93b00] text-white text-[11px] font-bold uppercase tracking-wider px-2.5 py-1">
                              New article
                            </span>
                          )}
                          <Link to={`/blog/${item.slug}`} className="block group">
                            <h3 className="text-lg font-bold leading-snug group-hover:text-primary transition-colors">
                              {item.title}
                            </h3>
                          </Link>
                          <p className="text-sm text-muted-foreground line-clamp-3">
                            {(item.excerpt || (item.content || "").substring(0, 200)).trim()}
                          </p>
                          <Button size="sm" asChild className="h-11 px-5 rounded-full">
                            <Link to={`/blog/${item.slug}`}>Read article</Link>
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <div className="px-3 sm:px-4 pb-3">
                          {editingPostId === item.id ? (
                            <div className="space-y-2">
                              <Textarea
                                value={editContent}
                                onChange={(e) => setEditContent(e.target.value)}
                                className="min-h-[60px] text-sm"
                              />
                              <div className="flex items-center gap-2">
                                <Button size="sm" className="h-11" onClick={() => handleSaveEdit(item.id)}>
                                  <Check className="w-3 h-3 mr-1" />
                                  Save
                                </Button>
                                <Button size="sm" className="h-11" variant="outline" onClick={handleCancelEdit}>
                                  <X className="w-3 h-3 mr-1" />
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            item.content && (
                              <p className="text-[15px] text-foreground leading-relaxed whitespace-pre-wrap">{item.content}</p>
                            )
                          )}
                        </div>
                        {/* Full-width media (image/gif/video) */}
                        {item.image_url && (
                          <div className="relative w-full bg-muted">
                            {item.image_url.includes('.mp4') || item.image_url.includes('.webm') || item.image_url.includes('.mov') ? (
                              <video
                                src={item.image_url}
                                controls
                                className="w-full h-auto max-h-[480px]"
                                preload="metadata"
                              />
                            ) : (
                              <img
                                src={item.image_url}
                                alt="Post"
                                className="w-full h-auto object-contain"
                              />
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-2 px-2 sm:px-3 py-1.5 mt-1 border-t border-border/30">
                      <Button variant="ghost" size="sm" className="h-11 px-4">
                        <Heart className="w-4 h-4 mr-2" />
                        Like
                      </Button>
                      {item.type === 'post' && (
                        <PostComments postId={item.id} isCurrentUserAdmin={isCurrentUserAdmin} />
                      )}
                    </div>
                  </article>
                );
              })}

              {feedItems.length === 0 && (
                <div className="rounded-2xl border border-border/30 bg-card/80 p-8 text-center">
                  <p className="text-muted-foreground">
                    No posts yet. Be the first to share something!
                  </p>
                </div>
              )}
            </div>

            {/* ---------- Side column (below the feed on phones) ---------- */}
            <aside className="min-w-0 space-y-4 lg:sticky lg:top-24">
              <Card className="rounded-2xl">
                <CardContent className="py-5">
                  <SocialShareButtons title="MetsXMFanZone Community" />
                </CardContent>
              </Card>

              <Card className="rounded-2xl bg-primary/5 border-primary">
                <CardHeader className="pb-3">
                  <CardTitle className="text-base sm:text-lg flex items-center gap-2">
                    <Megaphone className="w-5 h-5 text-primary" />
                    Community Podcast
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Join the MetsXMFanZone podcast with discussions, stories, and Mets coverage
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    onClick={() => navigate("/community-podcast")}
                    className="w-full h-11 rounded-full"
                  >
                    Listen Now
                  </Button>
                </CardContent>
              </Card>

              {/* Featured Business Ads Section */}
              <BusinessAdsSection />

              {user && (
                <Card className="rounded-2xl">
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base sm:text-lg">Business Advertisement</CardTitle>
                    <CardDescription className="text-xs">
                      Promote your business to the MetsXMFanZone community (requires admin approval)
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button
                      onClick={() => navigate("/business-partner")}
                      variant="outline"
                      className="w-full h-11 rounded-full"
                    >
                      <Megaphone className="w-4 h-4 mr-2" />
                      Submit Business Ad
                    </Button>
                  </CardContent>
                </Card>
              )}
            </aside>
          </div>

          {/* Events Section */}
          <div className="mt-16">
            <Events />
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default Community;
